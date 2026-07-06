/**
 * Tiny CSV helpers for the batch feature — no external dependency.
 *
 *  - extractEmails: pull email-looking tokens out of an uploaded CSV/text file.
 *  - reportsToCsv:  serialise verification reports back to a CSV string.
 *  - downloadCsv:   trigger a browser download of a CSV string.
 */

// Loose email matcher used only to FIND candidates in a file — the real
// validation happens on the server.
const EMAIL_TOKEN = /[^\s,;"']+@[^\s,;"']+\.[^\s,;"']+/g;

/**
 * Extract a de-duplicated list of email candidates from raw file text.
 * Works with CSVs (any column), newline lists, or comma/semicolon separated.
 */
export function extractEmails(text) {
  const matches = text.match(EMAIL_TOKEN) || [];
  const cleaned = matches
    .map((m) => m.trim().replace(/^[<("']+|[>)"']+$/g, ""))
    .filter(Boolean);
  return [...new Set(cleaned)];
}

/** Escape a single CSV cell (wrap in quotes if it contains a comma/quote/newline). */
function escapeCell(value) {
  const str = value == null ? "" : String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Convert an array of verification reports into a CSV string with a stable,
 * human-friendly column layout.
 */
export function reportsToCsv(reports) {
  const headers = [
    "email",
    "verdict",
    "score",
    "syntax_valid",
    "domain_exists",
    "mx_found",
    "smtp_status",
    "disposable",
    "role_based",
    "explanation",
    "checked_at",
  ];

  const rows = reports.map((r) =>
    [
      r.email,
      r.verdict,
      r.score,
      r.checks?.syntax?.valid,
      r.checks?.domain?.exists,
      r.checks?.mx?.found,
      r.checks?.smtp?.status,
      r.checks?.disposable?.isDisposable,
      r.checks?.roleBased?.isRoleBased,
      r.explanation,
      r.checkedAt,
    ]
      .map(escapeCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

/** Trigger a client-side download of a CSV string. */
export function downloadCsv(csvString, filename = "mailsentry-results.csv") {
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
