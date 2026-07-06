/**
 * Thin API client for the MailSentry backend.
 *
 * All requests go through Vite's dev proxy (`/api` -> http://localhost:4000),
 * so there is no backend URL hard-coded here. Each function throws a friendly
 * Error on failure so the UI can render a clear message.
 */

async function postJson(url, body) {
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    // fetch only rejects on network-level failures (server down, offline, ...).
    throw new Error(
      "Could not reach the MailSentry server. Make sure the backend is running (npm run dev)."
    );
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response (shouldn't happen for our API).
  }

  if (!res.ok) {
    throw new Error(data?.error || data?.message || `Request failed (${res.status}).`);
  }
  return data;
}

/** Verify a single email address. */
export function verifyEmail(email) {
  return postJson("/api/verify", { email });
}

/** Verify a batch of email addresses. */
export function verifyBatch(emails) {
  return postJson("/api/verify/batch", { emails });
}
