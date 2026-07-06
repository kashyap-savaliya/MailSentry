/**
 * API routes for email verification.
 *
 *   POST /api/verify        -> verify a single email address
 *   POST /api/verify/batch  -> verify a list of email addresses
 *
 * Routes are intentionally thin: they validate input, delegate to the
 * verification service, and shape the HTTP response. Business logic lives in
 * ../services/emailVerifier.js.
 */

import { Router } from "express";

import { config, hasExternalProvider } from "../config.js";
import { verifyEmail } from "../services/emailVerifier.js";
import { mapWithConcurrency } from "../utils/concurrency.js";

const router = Router();

/**
 * Verify a single email address.
 * Body: { "email": "user@example.com" }
 */
router.post("/verify", async (req, res, next) => {
  try {
    const { email } = req.body ?? {};

    if (typeof email !== "string" || email.trim() === "") {
      return res.status(400).json({
        error: "A non-empty 'email' string is required in the request body.",
      });
    }

    const report = await verifyEmail(email.trim());
    res.json(report);
  } catch (err) {
    next(err);
  }
});

/**
 * Verify a batch of email addresses (used by the CSV upload feature).
 * Body: { "emails": ["a@x.com", "b@y.com", ...] }
 */
router.post("/verify/batch", async (req, res, next) => {
  try {
    const { emails } = req.body ?? {};

    if (!Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({
        error: "A non-empty 'emails' array is required in the request body.",
      });
    }

    // De-duplicate, trim and drop empties before doing any work.
    const cleaned = [
      ...new Set(
        emails
          .filter((e) => typeof e === "string")
          .map((e) => e.trim())
          .filter(Boolean)
      ),
    ];

    if (cleaned.length > config.maxBatchSize) {
      return res.status(413).json({
        error: `Too many emails. The maximum batch size is ${config.maxBatchSize}.`,
      });
    }

    // Verify with bounded concurrency so we don't open hundreds of sockets.
    // When the external HTTPS provider is active, its free tier is rate-limited
    // to ~1 request/second, so we process serially to avoid HTTP 429s.
    const concurrency = hasExternalProvider() ? 1 : config.batchConcurrency;
    const results = await mapWithConcurrency(
      cleaned,
      (email) => verifyEmail(email),
      concurrency
    );

    res.json({ count: results.length, results });
  } catch (err) {
    next(err);
  }
});

export default router;
