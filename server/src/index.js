/**
 * MailSentry backend entry point (local development).
 *
 * Imports the configured Express app and starts an HTTP server. On Vercel this
 * file is NOT used — api/index.mjs exports the same app as a serverless function
 * instead (see DEPLOY.md).
 */

import app from "./app.js";
import { config } from "./config.js";

// Bind explicitly to localhost. Binding the wildcard address instead would let
// the server start "successfully" even when another process already owns
// 127.0.0.1:PORT — the other process keeps receiving localhost traffic and every
// API call comes back as a confusing 404. This way a clash fails loudly here.
const server = app.listen(config.port, "127.0.0.1", () => {
  console.log(`\n  MailSentry API listening on http://localhost:${config.port}`);
  console.log(`  Health check:            http://localhost:${config.port}/api/health\n`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(
      `\n  Port ${config.port} is already in use by another program.` +
        `\n  Close it, or start MailSentry on a free port:  PORT=4301 npm run dev\n`
    );
    process.exit(1);
  }
  throw err;
});
