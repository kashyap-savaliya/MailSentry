/**
 * DNS / MX record checks.
 *
 * Uses Node's built-in `dns/promises` module — no third-party dependency needed.
 * We look up MX records (mail exchangers) for the domain and, as a fallback,
 * A/AAAA records: per RFC 5321 a domain with an address record but no MX can
 * still receive mail (the domain itself acts as the mail server).
 */

import dns from "node:dns/promises";

import { config } from "../config.js";

/**
 * Wrap a promise with a timeout so a slow/unresponsive DNS server can't hang
 * the whole request.
 */
function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Resolve mail servers for a domain.
 *
 * @param {string} domain
 * @returns {Promise<{
 *   hasMx: boolean,
 *   domainExists: boolean,
 *   mxRecords: Array<{exchange: string, priority: number}>,
 *   usedFallback: boolean,
 *   reason: string,
 *   error: string|null
 * }>}
 */
export async function checkDns(domain) {
  const result = {
    hasMx: false,
    domainExists: false,
    mxRecords: [],
    usedFallback: false,
    reason: "",
    error: null,
  };

  try {
    // Primary: MX records.
    const mx = await withTimeout(dns.resolveMx(domain), config.dnsTimeoutMs, "MX lookup");

    if (mx && mx.length > 0) {
      // Sort by priority (lower = preferred) so the SMTP probe hits the best host first.
      result.mxRecords = mx
        .filter((r) => r.exchange)
        .sort((a, b) => a.priority - b.priority);
      result.hasMx = result.mxRecords.length > 0;
      result.domainExists = true;
      result.reason = result.hasMx
        ? `Found ${result.mxRecords.length} MX record(s).`
        : "MX lookup returned no usable records.";
      if (result.hasMx) return result;
    }
  } catch (err) {
    // ENOTFOUND / ENODATA are expected "no records" conditions, not real errors.
    if (!["ENOTFOUND", "ENODATA"].includes(err.code)) {
      result.error = err.message;
    }
  }

  // Fallback: does the domain have an A/AAAA record? If so it can still accept mail.
  try {
    const addresses = await withTimeout(
      dns.lookup(domain, { all: true }),
      config.dnsTimeoutMs,
      "A/AAAA lookup"
    );
    if (addresses && addresses.length > 0) {
      result.domainExists = true;
      result.usedFallback = true;
      result.hasMx = false;
      // Treat the domain itself as the implicit mail exchanger.
      result.mxRecords = [{ exchange: domain, priority: 0 }];
      result.reason =
        "No MX records, but the domain has an address (A) record and may accept mail.";
      return result;
    }
  } catch (err) {
    if (!["ENOTFOUND", "ENODATA"].includes(err.code) && !result.error) {
      result.error = err.message;
    }
  }

  result.reason = result.error
    ? `DNS lookup failed: ${result.error}`
    : "The domain does not exist or has no mail servers.";
  return result;
}
