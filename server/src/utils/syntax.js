/**
 * Email syntax analysis.
 *
 * Regex is used here as ONE signal only (per the project requirements). It is a
 * pragmatic, RFC-5322-inspired pattern combined with a set of explicit
 * structural checks that catch the mistakes a single regex tends to miss
 * (leading/trailing dots, consecutive dots, over-long parts, etc.).
 */

// A practical, widely-used email pattern. Not a full RFC-5322 grammar (that is
// famously enormous), but strong enough to be a reliable first gate.
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Analyse the syntax of an email address.
 *
 * @param {string} email
 * @returns {{
 *   valid: boolean,
 *   localPart: string|null,
 *   domain: string|null,
 *   reason: string
 * }}
 */
export function analyzeSyntax(email) {
  const result = { valid: false, localPart: null, domain: null, reason: "" };

  if (typeof email !== "string" || email.length === 0) {
    result.reason = "Email is empty.";
    return result;
  }

  // Exactly one @ separator is required.
  const atCount = (email.match(/@/g) || []).length;
  if (atCount !== 1) {
    result.reason =
      atCount === 0 ? "Missing '@' symbol." : "An email must contain exactly one '@'.";
    return result;
  }

  const [localPart, domain] = email.split("@");
  result.localPart = localPart;
  result.domain = domain;

  // Length limits from the relevant RFCs.
  if (localPart.length === 0 || localPart.length > 64) {
    result.reason = "The local part (before '@') must be 1–64 characters.";
    return result;
  }
  if (domain.length === 0 || domain.length > 255) {
    result.reason = "The domain (after '@') must be 1–255 characters.";
    return result;
  }

  // Structural checks the regex is deliberately lenient about.
  if (localPart.startsWith(".") || localPart.endsWith(".")) {
    result.reason = "The local part cannot start or end with a dot.";
    return result;
  }
  if (localPart.includes("..") || domain.includes("..")) {
    result.reason = "Consecutive dots ('..') are not allowed.";
    return result;
  }
  if (!domain.includes(".")) {
    result.reason = "The domain must contain at least one dot (e.g. example.com).";
    return result;
  }
  if (domain.startsWith("-") || domain.endsWith("-")) {
    result.reason = "The domain cannot start or end with a hyphen.";
    return result;
  }

  // Final pattern gate.
  if (!EMAIL_REGEX.test(email)) {
    result.reason = "The address does not match a valid email pattern.";
    return result;
  }

  result.valid = true;
  result.reason = "Syntax looks valid.";
  return result;
}
