/**
 * Central configuration for the MailSentry backend.
 *
 * All values can be overridden with environment variables so the tool can be
 * tuned without touching code (e.g. behind a slow network you may want longer
 * SMTP timeouts).
 *
 * `dotenv/config` auto-loads a `.env` file from the server folder, so you can
 * keep your API key out of the code (see .env.example).
 */

import "dotenv/config";

export const config = {
  // HTTP server port. 4300 rather than the more common 4000, which clashes with
  // the Firebase emulator UI and similar dev tools.
  port: Number(process.env.PORT) || 4300,

  // The MAIL FROM address used during the SMTP probe. We never actually send an
  // email, but a well-formed, real-looking sender reduces the chance of being
  // rejected outright by the recipient mail server.
  smtpFromAddress: process.env.MAILSENTRY_FROM || "verify@mailsentry.local",

  // The hostname announced in the SMTP HELO/EHLO command.
  smtpHeloHost: process.env.MAILSENTRY_HELO || "mailsentry.local",

  // How long (ms) to wait for the SMTP conversation before giving up.
  smtpTimeoutMs: Number(process.env.MAILSENTRY_SMTP_TIMEOUT) || 8000,

  // How long (ms) to wait for DNS resolution.
  dnsTimeoutMs: Number(process.env.MAILSENTRY_DNS_TIMEOUT) || 5000,

  // Maximum number of emails accepted in a single batch request.
  maxBatchSize: Number(process.env.MAILSENTRY_MAX_BATCH) || 100,

  // Concurrency for batch verification (how many emails processed in parallel).
  batchConcurrency: Number(process.env.MAILSENTRY_BATCH_CONCURRENCY) || 5,

  // -------------------------------------------------------------------------
  // External verification provider (works even when local port 25 is blocked).
  //
  // When an API key is set, MailSentry performs the mailbox check via the
  // provider's HTTPS API instead of a direct SMTP socket — giving REAL
  // deliverable/undeliverable results on networks that block port 25.
  //
  // Provider currently supported: "abstract" (AbstractAPI Email Validation,
  // free tier ~100 checks/month, no credit card). Get a key at:
  //   https://www.abstractapi.com/api/email-verification-validation-api
  // -------------------------------------------------------------------------
  abstractApiKey: process.env.ABSTRACT_API_KEY || "",

  // Timeout (ms) for the external provider HTTPS call.
  externalTimeoutMs: Number(process.env.MAILSENTRY_EXTERNAL_TIMEOUT) || 12000,
};

/** True when an external verification provider is configured. */
export function hasExternalProvider() {
  return Boolean(config.abstractApiKey);
}
