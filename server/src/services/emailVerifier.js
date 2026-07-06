/**
 * The verification orchestrator.
 *
 * Runs every check in a sensible order (cheap/local checks first, expensive
 * network checks last) and assembles a single, well-structured report that the
 * frontend can render directly.
 *
 * Order of operations:
 *   1. Syntax analysis        (instant, local)
 *   2. Disposable / role      (instant, local)
 *   3. DNS / MX lookup        (network)
 *   4. SMTP recipient probe   (network — only if a mail server exists)
 *   5. Confidence scoring     (aggregates everything above)
 *
 * The function never throws for "normal" verification outcomes — network issues
 * and unreachable servers are captured as data in the report so the UI can show
 * them gracefully.
 */

import { config, hasExternalProvider } from "../config.js";
import { analyzeSyntax } from "../utils/syntax.js";
import { computeScore } from "../utils/score.js";
import { checkDns } from "./dnsCheck.js";
import { checkSmtp, SmtpStatus } from "./smtpCheck.js";
import { externalVerify } from "./externalVerify.js";
import { isDisposable, isRoleBased } from "./classifiers.js";

/**
 * Verify a single email address and return a structured report.
 *
 * @param {string} email
 * @returns {Promise<object>} report
 */
export async function verifyEmail(email) {
  const startedAt = Date.now();

  // --- 1. Syntax -------------------------------------------------------------
  const syntax = analyzeSyntax(email);

  // If syntax is invalid there's nothing to look up — short-circuit.
  if (!syntax.valid) {
    const { score, verdict, explanation } = computeScore({
      syntaxValid: false,
      domainExists: false,
      hasMx: false,
      smtpStatus: SmtpStatus.SKIPPED,
      disposable: false,
      roleBased: false,
    });

    return buildReport({
      email,
      syntax,
      classification: { disposable: false, roleBased: false },
      dns: { hasMx: false, domainExists: false, mxRecords: [], reason: "Skipped — invalid syntax." },
      smtp: { status: SmtpStatus.SKIPPED, message: "Skipped — invalid syntax.", host: null, code: null, catchAll: false },
      score,
      verdict,
      explanation,
      startedAt,
    });
  }

  const domain = syntax.domain;
  const localPart = syntax.localPart;

  // --- 2. Local classifiers --------------------------------------------------
  const classification = {
    disposable: isDisposable(domain),
    roleBased: isRoleBased(localPart),
  };

  // --- 3. DNS / MX -----------------------------------------------------------
  const dns = await checkDns(domain);

  // --- 4. Mailbox check ------------------------------------------------------
  // Preferred path: an external HTTPS provider (works even when port 25 is
  // blocked locally) — this is what actually distinguishes a real mailbox from a
  // fake one. Fallback: a direct SMTP socket probe.
  let smtp;
  let provider = "local-smtp";

  if (hasExternalProvider() && dns.domainExists) {
    const ext = await externalVerify(email);
    smtp = ext.smtp;
    provider = ext.provider;

    // The provider also reports disposable/role — take the union with our local
    // lists so neither source misses a flag the other caught.
    if (ext.disposable === true) classification.disposable = true;
    if (ext.roleBased === true) classification.roleBased = true;
  } else if (dns.domainExists && dns.mxRecords.length > 0) {
    smtp = await checkSmtp(email, dns.mxRecords);
  } else {
    smtp = {
      status: SmtpStatus.SKIPPED,
      code: null,
      message: "Skipped — no mail server available for this domain.",
      host: null,
      catchAll: false,
    };
  }

  // --- 5. Score --------------------------------------------------------------
  const { score, verdict, explanation } = computeScore({
    syntaxValid: syntax.valid,
    domainExists: dns.domainExists,
    hasMx: dns.hasMx,
    smtpStatus: smtp.status,
    disposable: classification.disposable,
    roleBased: classification.roleBased,
  });

  return buildReport({
    email,
    syntax,
    classification,
    dns,
    smtp,
    score,
    verdict,
    explanation,
    provider,
    startedAt,
  });
}

/**
 * Shape the raw check results into the stable JSON contract consumed by the UI.
 * Keeping this in one place makes the API response predictable and documented.
 */
function buildReport({
  email,
  syntax,
  classification,
  dns,
  smtp,
  score,
  verdict,
  explanation,
  provider = "local-smtp",
  startedAt,
}) {
  return {
    email,
    verdict, // "valid" | "unverified" | "risky" | "invalid"
    isValid: verdict === "valid",
    score, // 0–100 confidence
    explanation,
    // How the mailbox was checked: "abstractapi" (real HTTPS provider) or
    // "local-smtp" (direct socket, needs port 25).
    provider: provider ?? "local-smtp",
    checkedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,

    checks: {
      syntax: {
        valid: syntax.valid,
        reason: syntax.reason,
        localPart: syntax.localPart,
        domain: syntax.domain,
      },
      domain: {
        exists: dns.domainExists,
        reason: dns.reason,
      },
      mx: {
        found: dns.hasMx,
        usedFallback: dns.usedFallback ?? false,
        records: dns.mxRecords.map((r) => ({ exchange: r.exchange, priority: r.priority })),
        reason: dns.reason,
      },
      smtp: {
        status: smtp.status, // see SmtpStatus
        code: smtp.code,
        host: smtp.host,
        catchAll: smtp.catchAll,
        message: smtp.message,
      },
      disposable: {
        isDisposable: classification.disposable,
        reason: classification.disposable
          ? "The domain is a known disposable/temporary email provider."
          : "Not a known disposable provider.",
      },
      roleBased: {
        isRoleBased: classification.roleBased,
        reason: classification.roleBased
          ? "The local part is a generic role account (e.g. info@, support@)."
          : "Appears to be a personal address.",
      },
    },
  };
}
