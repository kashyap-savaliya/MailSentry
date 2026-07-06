/**
 * Confidence scoring.
 *
 * Combines every individual signal into a single 0–100 confidence score and a
 * plain-English explanation. The score answers the practical question:
 * "How likely is this address to actually receive email?"
 *
 * The weights below are heuristics tuned for real-world behaviour, where SMTP
 * results are informative but not authoritative (port 25 is often blocked,
 * catch-all domains accept everything, greylisting causes false negatives).
 */

import { SmtpStatus } from "../services/smtpCheck.js";

/**
 * @param {object} signals
 * @param {boolean} signals.syntaxValid
 * @param {boolean} signals.domainExists
 * @param {boolean} signals.hasMx
 * @param {string}  signals.smtpStatus   one of SmtpStatus.*
 * @param {boolean} signals.disposable
 * @param {boolean} signals.roleBased
 * @returns {{ score: number, verdict: string, explanation: string }}
 */
export function computeScore(signals) {
  const { syntaxValid, domainExists, hasMx, smtpStatus, disposable, roleBased } = signals;

  // Hard fail: bad syntax means the address can never be valid.
  if (!syntaxValid) {
    return {
      score: 0,
      verdict: "invalid",
      explanation: "The address is not syntactically valid, so it cannot receive email.",
    };
  }

  // Hard fail: no domain / no way to deliver mail.
  if (!domainExists) {
    return {
      score: 5,
      verdict: "invalid",
      explanation:
        "The domain does not exist, so mail sent to this address cannot be delivered.",
    };
  }

  let score = 0;
  const notes = [];

  // Syntax valid.
  score += 30;

  // Domain exists.
  score += 15;

  // MX records present (strong positive — the domain is set up to receive mail).
  if (hasMx) {
    score += 25;
    notes.push("the domain has valid mail servers (MX records)");
  } else {
    score += 5;
    notes.push("the domain has no MX records but may still accept mail via its A record");
  }

  // ---------------------------------------------------------------------------
  // The verdict is driven primarily by the SMTP result, because that is the ONLY
  // check that confirms the *specific mailbox* exists. Syntax/domain/MX only tell
  // us the domain can receive mail — NOT that "kp@" in particular is real.
  //
  //   deliverable    -> the mailbox was confirmed          -> VALID
  //   undeliverable  -> the mailbox was rejected           -> INVALID
  //   catch_all      -> server accepts everything          -> RISKY (can't tell)
  //   unreachable /  -> mailbox could not be checked        -> UNVERIFIED
  //   unknown /         (e.g. port 25 blocked, greylisting)
  //   skipped
  //
  // "unverified" is deliberately NOT "valid": we refuse to claim a mailbox is
  // good when the one check that would prove it never ran.
  // ---------------------------------------------------------------------------
  let verdict;

  switch (smtpStatus) {
    case SmtpStatus.DELIVERABLE:
      score += 30;
      verdict = "valid";
      notes.push("the mail server accepted the recipient during an SMTP check");
      break;
    case SmtpStatus.UNDELIVERABLE:
      score -= 60;
      verdict = "invalid";
      notes.push("the mail server rejected the recipient — the mailbox does not exist");
      break;
    case SmtpStatus.CATCH_ALL:
      score += 6;
      verdict = "risky";
      notes.push(
        "the domain is catch-all (accepts every address), so the mailbox cannot be confirmed"
      );
      break;
    case SmtpStatus.UNREACHABLE:
      verdict = "unverified";
      notes.push(
        "the mail server could not be reached to confirm the mailbox (often because port 25 is blocked on your network)"
      );
      break;
    case SmtpStatus.UNKNOWN:
      verdict = "unverified";
      notes.push(
        "the SMTP check was inconclusive (possible greylisting or temporary error), so the mailbox could not be confirmed"
      );
      break;
    case SmtpStatus.SKIPPED:
    default:
      verdict = "unverified";
      notes.push("the mailbox could not be checked over SMTP");
      break;
  }

  // Disposable addresses are technically deliverable but low-value/short-lived.
  if (disposable) {
    score -= 25;
    notes.push("it uses a disposable/temporary email provider");
    // Never present a disposable address as fully "valid" or merely "unverified".
    if (verdict !== "invalid") verdict = "risky";
  }

  // Role-based addresses are valid but not tied to an individual — mild penalty.
  if (roleBased) {
    score -= 5;
    notes.push("it is a role-based address (reaches a team, not a person)");
  }

  // Clamp the displayed confidence into 0–100. Cap "unverified" so it never reads
  // as a confident score — the mailbox genuinely wasn't confirmed.
  score = Math.max(0, Math.min(100, Math.round(score)));
  if (verdict === "unverified") score = Math.min(score, 70);

  const explanation = buildExplanation(verdict, score, notes);
  return { score, verdict, explanation };
}

function buildExplanation(verdict, score, notes) {
  const lead =
    verdict === "valid"
      ? "This address is confirmed able to receive email"
      : verdict === "unverified"
      ? "The domain can receive mail, but this specific mailbox could NOT be confirmed — treat it as unverified"
      : verdict === "risky"
      ? "This address is uncertain — treat it with caution"
      : "This address is unlikely to receive email";

  const detail = notes.length
    ? ` (${score}/100). Key signals: ${notes.join("; ")}.`
    : ` (${score}/100).`;

  return lead + detail;
}
