/**
 * Lightweight classifiers that don't need the network:
 *   - disposable / temporary email detection (by domain)
 *   - role-based address detection (by local part)
 *
 * The word lists live in ../data as plain JS modules (so they bundle reliably in
 * serverless environments) and are easy to extend without touching code.
 */

import disposableList from "../data/disposable-domains.js";
import roleList from "../data/role-based.js";

// Built once at startup. Stored in Sets for O(1) lookups.
const disposableDomains = new Set(disposableList.map((d) => d.toLowerCase()));
const roleLocalParts = new Set(roleList.map((p) => p.toLowerCase()));

/**
 * Is the domain a known disposable/temporary email provider?
 * @param {string} domain
 */
export function isDisposable(domain) {
  if (!domain) return false;
  return disposableDomains.has(domain.toLowerCase());
}

/**
 * Is the local part a generic role account (info@, support@, admin@, ...)?
 * These reach a team/function rather than a specific person.
 * @param {string} localPart
 */
export function isRoleBased(localPart) {
  if (!localPart) return false;
  return roleLocalParts.has(localPart.toLowerCase());
}
