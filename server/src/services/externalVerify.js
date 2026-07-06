/**
 * External mailbox verification via an HTTPS API.
 *
 * WHY THIS EXISTS
 * ---------------
 * The direct SMTP probe in ./smtpCheck.js needs outbound TCP port 25, which most
 * home/office/ISP networks block. When that happens every address on the same
 * domain looks identical ("unverified"), because the one check that separates a
 * real mailbox from a fake one never runs.
 *
 * This module routes the mailbox check through AbstractAPI's HTTPS endpoint
 * (port 443, which is not blocked). AbstractAPI runs its own mail servers on
 * unblocked infrastructure and returns a genuine deliverable/undeliverable
 * answer — so `kashyap@domain` and `dsifhisdhbf@domain` finally get DIFFERENT
 * results.
 *
 * It is OPTIONAL: only used when an API key is configured (see config.js /
 * .env.example). Otherwise MailSentry falls back to the local SMTP probe.
 *
 * Endpoint: AbstractAPI "Email Reputation" — https://emailreputation.abstractapi.com/v1/
 * Response shape (fields we use):
 *   email_deliverability.status          "deliverable" | "undeliverable" | "unknown" | "risky"
 *   email_deliverability.status_detail   e.g. "valid_email", "invalid_mailbox"
 *   email_deliverability.is_smtp_valid   boolean
 *   email_deliverability.mx_records      string[]
 *   email_quality.is_catchall            boolean
 *   email_quality.is_disposable          boolean
 *   email_quality.is_role                boolean
 */

import { config } from "../config.js";
import { SmtpStatus } from "./smtpCheck.js";

const ENDPOINT = "https://emailreputation.abstractapi.com/v1/";

/**
 * Verify a mailbox through AbstractAPI's Email Reputation API.
 *
 * @param {string} email
 * @returns {Promise<{
 *   ok: boolean,
 *   provider: string,
 *   smtp: {status: string, code: number|null, host: string|null, catchAll: boolean, message: string},
 *   disposable: boolean|null,
 *   roleBased: boolean|null
 * }>}
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function externalVerify(email) {
  const url =
    `${ENDPOINT}?api_key=${encodeURIComponent(config.abstractApiKey)}` +
    `&email=${encodeURIComponent(email)}`;

  let data;
  // The free tier allows ~1 request/second, so a burst can return HTTP 429.
  // Retry a couple of times with a short backoff before giving up.
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Abort the request if the provider is too slow.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.externalTimeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });

      if (res.status === 429 && attempt < maxAttempts) {
        // Rate limited — wait and retry.
        await sleep(1300 * attempt);
        continue;
      }

      if (!res.ok) {
        // 401 = bad key, 422 = quota/param issue, 429 = rate limit, etc.
        return providerError(
          res.status === 401
            ? "The verification provider rejected the API key (HTTP 401). Check ABSTRACT_API_KEY."
            : res.status === 429
            ? "The verification provider rate limit was hit (HTTP 429). Please wait a moment and try again."
            : `The verification provider returned HTTP ${res.status}.`
        );
      }

      data = await res.json();
      break; // success
    } catch (err) {
      const isLast = attempt >= maxAttempts;
      if (!isLast) {
        await sleep(800 * attempt);
        continue;
      }
      return providerError(
        err.name === "AbortError"
          ? "The verification provider timed out."
          : `Could not reach the verification provider: ${err.message}`
      );
    } finally {
      clearTimeout(timer);
    }
  }

  if (!data) {
    return providerError("The verification provider did not return a result.");
  }

  // Some errors come back as 200 with an `error` object.
  if (data?.error) {
    return providerError(data.error?.message || "Verification provider error.");
  }

  const deliver = data.email_deliverability || {};
  const quality = data.email_quality || {};

  const status = String(deliver.status || "").toLowerCase();
  const detail = deliver.status_detail || "";
  const smtpValid = deliver.is_smtp_valid;
  const catchAll = Boolean(quality.is_catchall);
  const firstMx = Array.isArray(deliver.mx_records) ? deliver.mx_records[0] : null;

  let smtpStatus;
  let message;

  if (catchAll) {
    smtpStatus = SmtpStatus.CATCH_ALL;
    message = "Provider reports a catch-all domain (accepts every address), so the mailbox cannot be confirmed.";
  } else if (status === "deliverable" || smtpValid === true) {
    smtpStatus = SmtpStatus.DELIVERABLE;
    message = "The mailbox was confirmed as deliverable by the verification provider.";
  } else if (status === "undeliverable" || smtpValid === false) {
    smtpStatus = SmtpStatus.UNDELIVERABLE;
    message = detail
      ? `The verification provider reports this mailbox is undeliverable (${humanizeDetail(detail)}).`
      : "The verification provider reports this mailbox is undeliverable.";
  } else {
    smtpStatus = SmtpStatus.UNKNOWN;
    message = "The provider could not conclusively confirm the mailbox.";
  }

  return {
    ok: true,
    provider: "abstractapi",
    smtp: {
      status: smtpStatus,
      code: null,
      host: firstMx,
      catchAll,
      message,
    },
    disposable: typeof quality.is_disposable === "boolean" ? quality.is_disposable : null,
    roleBased: typeof quality.is_role === "boolean" ? quality.is_role : null,
  };
}

/** Turn AbstractAPI's status_detail codes into friendlier text. */
function humanizeDetail(detail) {
  return String(detail).replace(/_/g, " ");
}

/** Build a graceful error result that keeps the app working. */
function providerError(message) {
  return {
    ok: false,
    provider: "abstractapi",
    smtp: {
      status: SmtpStatus.UNKNOWN,
      code: null,
      host: null,
      catchAll: false,
      message,
    },
    disposable: null,
    roleBased: null,
  };
}
