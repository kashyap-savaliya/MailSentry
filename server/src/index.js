/**
 * MailSentry backend entry point (local development).
 *
 * Imports the configured Express app and starts an HTTP server. On Vercel this
 * file is NOT used — api/index.mjs exports the same app as a serverless function
 * instead (see DEPLOY.md).
 */

import app from "./app.js";
import { config } from "./config.js";

app.listen(config.port, () => {
  console.log(`\n  MailSentry API listening on http://localhost:${config.port}`);
  console.log(`  Health check:            http://localhost:${config.port}/api/health\n`);
});
