/**
 * SMTP recipient verification (a.k.a. "RCPT TO probe").
 *
 * We open a raw TCP connection to the domain's mail exchanger and walk through
 * the beginning of an SMTP conversation:
 *
 *     -> EHLO mailsentry.local
 *     -> MAIL FROM:<verify@mailsentry.local>
 *     -> RCPT TO:<user@example.com>
 *     -> QUIT
 *
 * The server's reply to `RCPT TO` tells us whether the mailbox is likely to
 * exist (250 = accepted). We deliberately STOP before `DATA`, so **no email is
 * ever sent**.
 *
 * Important real-world caveats (surfaced honestly to the user):
 *   - Many residential/ISP networks block outbound port 25, so the probe may be
 *     unreachable even for perfectly valid mailboxes.
 *   - Some providers (notably Yahoo, and "catch-all" domains) accept every
 *     recipient, so a 250 does not guarantee deliverability.
 *   - Greylisting can produce a temporary 4xx even for valid mailboxes.
 *
 * Because of this the SMTP result is reported as one signal, never as absolute
 * truth, and the confidence score weighs it accordingly.
 */

import net from "node:net";

import { config } from "../config.js";

// Possible high-level outcomes of the probe.
export const SmtpStatus = {
  DELIVERABLE: "deliverable", // server explicitly accepted the recipient
  UNDELIVERABLE: "undeliverable", // server explicitly rejected the recipient
  CATCH_ALL: "catch_all", // server accepts everything (result inconclusive)
  UNKNOWN: "unknown", // temporary error / greylisting / ambiguous
  UNREACHABLE: "unreachable", // could not connect (port 25 blocked, host down)
  SKIPPED: "skipped", // not attempted (e.g. no MX records)
};

/**
 * Run a single SMTP conversation against one mail host.
 * Resolves with { code, message } for the RCPT TO command, or rejects on a
 * connection-level failure.
 */
function probeHost(host, email) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port: 25 });
    socket.setEncoding("utf8");
    socket.setTimeout(config.smtpTimeoutMs);

    // The ordered list of commands we send. `null` marks the initial banner,
    // which the server sends unprompted before we say anything.
    const steps = [
      null, // read greeting banner (220)
      `EHLO ${config.smtpHeloHost}`,
      `MAIL FROM:<${config.smtpFromAddress}>`,
      `RCPT TO:<${email}>`,
    ];
    let step = 0;
    let buffer = "";
    let rcptReply = null;

    const cleanup = () => {
      socket.removeAllListeners();
      socket.destroy();
    };

    const finish = (result) => {
      cleanup();
      resolve(result);
    };

    const fail = (err) => {
      cleanup();
      reject(err);
    };

    // Advance the conversation: send the next command, or finish after RCPT.
    const sendNext = () => {
      step += 1;
      if (step < steps.length) {
        socket.write(steps[step] + "\r\n");
      } else {
        // We've sent RCPT TO and captured its reply — politely quit.
        socket.write("QUIT\r\n");
        finish(rcptReply);
      }
    };

    socket.on("data", (chunk) => {
      buffer += chunk;
      // SMTP replies end with a line like "250 <text>\r\n". Multi-line replies
      // use "250-<text>"; wait until we see the final space-delimited line.
      if (!/\r?\n$/.test(buffer)) return;

      const lines = buffer.trim().split(/\r?\n/);
      const lastLine = lines[lines.length - 1];
      const match = lastLine.match(/^(\d{3})([ -])/);
      if (!match) return; // incomplete/continuation — keep buffering
      if (match[2] === "-") return; // more continuation lines coming

      const code = Number(match[1]);
      const message = lines.join(" ");
      buffer = "";

      // If the greeting or any early command fails hard, abort.
      if (code >= 500 && step < 3) {
        return finish({ code, message });
      }

      // We just received the reply to the command at `steps[step]`.
      if (step === 3) {
        // This is the reply to RCPT TO — the answer we care about.
        rcptReply = { code, message };
      }
      sendNext();
    });

    socket.on("timeout", () => fail(new Error("SMTP connection timed out")));
    socket.on("error", (err) => fail(err));
    socket.on("connect", () => {
      /* wait for the 220 banner via the 'data' handler */
    });
  });
}

/**
 * Interpret an SMTP reply code for the RCPT TO command.
 */
function classifyReply(reply) {
  if (!reply) return { status: SmtpStatus.UNKNOWN, message: "No reply from server." };
  const { code, message } = reply;

  if (code === 250 || code === 251) {
    return { status: SmtpStatus.DELIVERABLE, code, message };
  }
  // 550/551/553 = mailbox unavailable / does not exist.
  if (code === 550 || code === 551 || code === 553 || code === 554) {
    return { status: SmtpStatus.UNDELIVERABLE, code, message };
  }
  // 450/451/452 = temporary failure / greylisting.
  if (code >= 400 && code < 500) {
    return { status: SmtpStatus.UNKNOWN, code, message };
  }
  return { status: SmtpStatus.UNKNOWN, code, message };
}

/**
 * Verify a recipient against a list of mail exchangers.
 *
 * Tries each MX host in priority order until one gives a usable answer.
 * Also performs a light "catch-all" test: if a random, almost-certainly-invalid
 * address is also accepted, the domain accepts everything and the positive
 * result for the real address is downgraded to inconclusive.
 *
 * @param {string} email
 * @param {Array<{exchange: string}>} mxRecords
 * @returns {Promise<{status: string, code: number|null, message: string, host: string|null, catchAll: boolean}>}
 */
export async function checkSmtp(email, mxRecords) {
  if (!mxRecords || mxRecords.length === 0) {
    return {
      status: SmtpStatus.SKIPPED,
      code: null,
      message: "No mail servers to probe.",
      host: null,
      catchAll: false,
    };
  }

  const domain = email.split("@")[1];
  let lastError = null;

  for (const { exchange } of mxRecords) {
    try {
      const reply = await probeHost(exchange, email);
      const classified = classifyReply(reply);

      // Only bother with a catch-all test if the real address was accepted.
      let catchAll = false;
      if (classified.status === SmtpStatus.DELIVERABLE) {
        try {
          const probe = `no-such-user-${Date.now()}@${domain}`;
          const probeReply = await probeHost(exchange, probe);
          const probeClass = classifyReply(probeReply);
          if (probeClass.status === SmtpStatus.DELIVERABLE) {
            catchAll = true;
          }
        } catch {
          // If the catch-all test fails to connect, ignore it — we still have
          // the primary result.
        }
      }

      return {
        status: catchAll ? SmtpStatus.CATCH_ALL : classified.status,
        code: classified.code ?? null,
        message: catchAll
          ? "Server accepts all recipients (catch-all); deliverability is inconclusive."
          : classified.message,
        host: exchange,
        catchAll,
      };
    } catch (err) {
      lastError = err;
      // Try the next MX host.
    }
  }

  // Every host failed to connect.
  const blocked =
    lastError && /ECONNREFUSED|ETIMEDOUT|timed out|EHOSTUNREACH|ENETUNREACH/i.test(
      lastError.message
    );
  return {
    status: SmtpStatus.UNREACHABLE,
    code: null,
    message: blocked
      ? "Could not reach the mail server on port 25 (it may be blocked by your network/ISP)."
      : `SMTP probe failed: ${lastError?.message ?? "unknown error"}.`,
    host: null,
    catchAll: false,
  };
}
