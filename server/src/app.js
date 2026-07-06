/**
 * The Express application (without `listen`).
 *
 * Kept separate from index.js so the exact same app can be used in two ways:
 *   - locally      -> index.js calls app.listen(...)  (normal Node server)
 *   - on Vercel    -> api/index.mjs exports this app as a serverless function
 *
 * All heavy lifting lives in ./services and ./utils — this file only wires up
 * middleware, routes and error handling.
 */

import express from "express";
import cors from "cors";

import verifyRouter from "./routes/verify.js";

const app = express();

// ---- Global middleware ------------------------------------------------------

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Simple request logger (shows in the terminal locally, in Vercel logs in prod).
app.use((req, _res, next) => {
  const stamp = new Date().toISOString();
  console.log(`${stamp}  ${req.method} ${req.url}`);
  next();
});

// ---- Routes -----------------------------------------------------------------

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "mailsentry", time: new Date().toISOString() });
});

app.use("/api", verifyRouter);

// 404 handler for unknown API routes.
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// ---- Central error handler --------------------------------------------------

// Any error thrown/`next(err)`-ed inside a route lands here and is returned as a
// clean JSON payload instead of an HTML stack trace.
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    error: "Internal server error",
    message: err?.message ?? "Unexpected error",
  });
});

export default app;
