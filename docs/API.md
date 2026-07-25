# MailSentry API

The backend is a small Express server (default `http://localhost:4300`). All
endpoints accept and return JSON.

## `GET /api/health`

Health probe.

**Response**

```json
{ "status": "ok", "service": "mailsentry", "time": "2026-07-06T10:00:00.000Z" }
```

---

## `POST /api/verify`

Verify a single email address.

**Request body**

```json
{ "email": "support@google.com" }
```

**Response** `200 OK`

```json
{
  "email": "support@google.com",
  "verdict": "valid",            // "valid" | "risky" | "invalid"
  "isValid": true,
  "score": 88,                    // confidence 0–100
  "explanation": "This address is very likely able to receive email (88/100). ...",
  "checkedAt": "2026-07-06T10:00:00.000Z",
  "durationMs": 812,
  "checks": {
    "syntax":    { "valid": true, "reason": "Syntax looks valid.", "localPart": "support", "domain": "google.com" },
    "domain":    { "exists": true, "reason": "Found 5 MX record(s)." },
    "mx":        { "found": true, "usedFallback": false, "records": [{ "exchange": "smtp.google.com", "priority": 10 }], "reason": "Found 5 MX record(s)." },
    "smtp":      { "status": "deliverable", "code": 250, "host": "smtp.google.com", "catchAll": false, "message": "..." },
    "disposable":{ "isDisposable": false, "reason": "Not a known disposable provider." },
    "roleBased": { "isRoleBased": true,  "reason": "The local part is a generic role account (e.g. info@, support@)." }
  }
}
```

### SMTP `status` values

| Status          | Meaning                                                             |
| --------------- | ------------------------------------------------------------------- |
| `deliverable`   | Mail server accepted the recipient (code 250/251).                  |
| `undeliverable` | Mail server rejected the recipient (code 550/551/553/554).          |
| `catch_all`     | Server accepts every address — deliverability is inconclusive.      |
| `unknown`       | Temporary/greylisting/ambiguous reply (4xx).                        |
| `unreachable`   | Could not connect (often port 25 is blocked by the ISP/network).    |
| `skipped`       | Not attempted (invalid syntax or no mail server).                   |

### Errors

| Status | Body                                              |
| ------ | ------------------------------------------------- |
| `400`  | `{ "error": "A non-empty 'email' string is required in the request body." }` |
| `500`  | `{ "error": "Internal server error", "message": "..." }` |

---

## `POST /api/verify/batch`

Verify many addresses at once (used by the CSV upload feature).

**Request body**

```json
{ "emails": ["a@x.com", "b@y.com"] }
```

**Response** `200 OK`

```json
{ "count": 2, "results": [ /* array of the report objects above */ ] }
```

Limits: max **100** emails per request (configurable via `MAILSENTRY_MAX_BATCH`),
processed with bounded concurrency.

---

## Configuration (environment variables)

| Variable                        | Default                  | Description                         |
| ------------------------------- | ------------------------ | ----------------------------------- |
| `PORT`                          | `4300`                   | Backend HTTP port.                  |
| `MAILSENTRY_FROM`               | `verify@mailsentry.local`| MAIL FROM address for the SMTP probe. |
| `MAILSENTRY_HELO`               | `mailsentry.local`       | HELO/EHLO hostname.                 |
| `MAILSENTRY_SMTP_TIMEOUT`       | `8000`                   | SMTP timeout (ms).                  |
| `MAILSENTRY_DNS_TIMEOUT`        | `5000`                   | DNS timeout (ms).                   |
| `MAILSENTRY_MAX_BATCH`          | `100`                    | Max emails per batch request.       |
| `MAILSENTRY_BATCH_CONCURRENCY`  | `5`                      | Parallel workers for batch jobs.    |

## Example (curl)

```bash
curl -X POST http://localhost:4300/api/verify \
  -H "Content-Type: application/json" \
  -d '{"email":"support@google.com"}'
```
