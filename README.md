# 📬 MailSentry

**A modern, local-first email verification tool.**
Check whether an email address is *real and likely to receive mail* — using
actual DNS/MX lookups and live SMTP probing, not just a regex. No emails are
ever sent.

![Node](https://img.shields.io/badge/backend-Node.js-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61DAFB?logo=react&logoColor=black)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## ✨ Features

| Category | What it does |
| --- | --- |
| **Syntax** | RFC-inspired structural validation (not regex-only). |
| **Domain** | Confirms the domain actually resolves. |
| **MX records** | Looks up real mail exchangers via DNS (falls back to A records). |
| **SMTP probe** | Connects to the mail server and asks `RCPT TO` — **stops before `DATA`, so nothing is sent**. Detects catch-all domains. |
| **Disposable** | Flags temporary/throwaway providers (Mailinator, 10MinuteMail, …). |
| **Role-based** | Flags generic accounts (`info@`, `support@`, `admin@`, …). |
| **Confidence score** | Aggregates every signal into a 0–100 score + plain-English explanation. |
| **Bulk / CSV** | Upload a CSV, verify many addresses, export results. |
| **History** | Recent verifications saved locally (localStorage). |
| **Export & Copy** | One-click CSV export and copy-to-clipboard. |
| **UI** | Premium, responsive design · light/dark mode · smooth animations · loading states. |

> ⚠️ **Honest note on SMTP:** many home/office networks and ISPs block outbound
> **port 25**. When that happens the direct SMTP probe returns `unreachable`, the
> mailbox can't be confirmed, and the address is marked **Unverified** (the domain
> is fine, but the specific mailbox is unproven). To get **real** deliverable /
> undeliverable results on such networks, enable an external provider (below) — it
> checks over HTTPS and bypasses the port-25 block.

---

## 🔓 Getting REAL results when port 25 is blocked

Without a live SMTP check, every address on the same domain looks identical
(`kashyap@acme.com` and `random123@acme.com` both come back **Unverified**) —
because the one check that separates them can't run locally.

**Fix:** add a free verification-provider API key. MailSentry will then check each
mailbox over HTTPS and return genuine `Valid` / `Invalid` results.

1. Get a free key (~100 checks/month, no credit card) from **AbstractAPI**:
   <https://www.abstractapi.com/api/email-verification-validation-api>
2. In the `server/` folder, copy `.env.example` to `.env` and set your key:

   ```env
   ABSTRACT_API_KEY=your_api_key_here
   ```
3. Restart: `npm run dev`.

Now real and fake mailboxes return **different** verdicts. Without a key,
MailSentry keeps working using its local checks (marking blocked SMTP as
*Unverified*).

---

## 🧱 Tech stack & why

- **Backend — Node.js + Express.** Node's built-in `dns` and `net` modules make
  MX lookups and raw SMTP conversations first-class with **zero heavy
  dependencies**, and it shares a language with the frontend for a simpler
  one-command setup.
- **Frontend — React + Vite + Framer Motion.** Fast dev server, tiny build,
  smooth animations, and a clean component structure.

---

## 📁 Project structure

```
MailSentry/
├── package.json              # root scripts — one-command setup & run
├── README.md
├── sample-emails.csv         # try the bulk/CSV feature
├── docs/
│   └── API.md                # full API reference
│
├── server/                   # ── Backend (Node.js + Express) ──
│   ├── package.json
│   └── src/
│       ├── index.js          # Express app: middleware, routes, error handling
│       ├── config.js         # env-configurable settings
│       ├── routes/
│       │   └── verify.js     # POST /api/verify, /api/verify/batch
│       ├── services/
│       │   ├── emailVerifier.js  # orchestrates all checks -> report
│       │   ├── dnsCheck.js       # MX / A record lookups
│       │   ├── smtpCheck.js      # RCPT TO probe + catch-all test
│       │   └── classifiers.js    # disposable & role-based detection
│       ├── utils/
│       │   ├── syntax.js         # structural email validation
│       │   ├── score.js          # confidence scoring
│       │   └── concurrency.js    # bounded-parallel batch runner
│       └── data/
│           ├── disposable-domains.json
│           └── role-based.json
│
└── client/                   # ── Frontend (React + Vite) ──
    ├── package.json
    ├── vite.config.js        # dev server + /api proxy to backend
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx           # layout, tabs, state
        ├── index.css         # design system (themes, components)
        ├── api.js            # fetch wrapper for the backend
        ├── hooks/            # useTheme, useHistory
        ├── utils/csv.js      # CSV parse/serialize/download
        └── components/       # EmailForm, ResultCard, BatchUpload, History, …
```

---

## 🚀 Getting started

**Prerequisites:** Node.js **18+** (includes npm).

### 1. Install everything (one command)

From the `MailSentry/` folder:

```bash
npm run install-all
```

This installs the root, backend, and frontend dependencies.

### 2. Run both apps (one command)

```bash
npm run dev
```

This starts the **backend** (http://localhost:4300) and the **frontend**
(http://localhost:5173) together, and opens the app in your browser.

That's it — enter an email and click **Verify Email**.

---

## 🕹️ Running the apps separately (optional)

If you prefer two terminals:

```bash
# Terminal 1 — backend API
npm run dev:server        # -> http://localhost:4300

# Terminal 2 — frontend
npm run dev:client        # -> http://localhost:5173
```

### Production build of the frontend

```bash
npm run build             # outputs client/dist
npm run preview --prefix client
```

---

## 🔌 How it works (flow)

```
        ┌──────────────┐   POST /api/verify   ┌────────────────────────────┐
 UI ───▶│  React app   │ ───────────────────▶ │  Express API               │
        │ (Vite :5173) │ ◀─────────────────── │  (:4300)                   │
        └──────────────┘     JSON report       └──────────────┬─────────────┘
                                                               │
                    1. Syntax  ─────────────────────────────── │ (local)
                    2. Disposable / role  ───────────────────── │ (local)
                    3. DNS / MX lookup  ─────────────────────── │ (network)
                    4. SMTP RCPT TO probe (no DATA sent)  ────── │ (network)
                    5. Confidence score + explanation  ──────── │
```

Each check contributes a weighted signal to the final **0–100 confidence
score**, which maps to a verdict:

- **70–100 → Valid** (very likely deliverable)
- **40–69 → Risky** (uncertain — catch-all, unreachable SMTP, disposable, …)
- **0–39 → Invalid** (bad syntax, no domain, or rejected by the server)

---

## 🛡️ Notes, limits & privacy

- **Nothing is sent.** The SMTP check ends at `RCPT TO` and issues `QUIT`.
- **Runs locally.** History and settings live in your browser's localStorage;
  no data leaves your machine except the DNS/SMTP lookups themselves.
- **Port 25** may be blocked by your ISP — SMTP results will show `unreachable`
  and the score falls back to syntax + MX signals.
- The disposable/role lists are a curated starter set — extend them anytime in
  `server/src/data/`.

---

## 🧪 Quick test

Try these in the **Single** tab:

| Email | Expected |
| --- | --- |
| `support@google.com` | Valid (role-based flagged) |
| `hello@mailinator.com` | Risky (disposable) |
| `not-an-email` | Invalid (syntax) |
| `admin@nonexistentdomain-xyz-9999.com` | Invalid (domain) |

Or upload **`sample-emails.csv`** in the **Bulk / CSV** tab.

---

## ☁️ Deploying to Vercel

MailSentry ships to Vercel as one project (React static site + Express serverless
function). Full step-by-step guide: **[DEPLOY.md](DEPLOY.md)**.

Quick version:
1. Push to GitHub → import at <https://vercel.com/new> (root directory = repo root).
2. Add env var **`ABSTRACT_API_KEY`** (this is what enables real verification —
   Vercel blocks port 25, so the HTTPS provider is required in production).
3. Deploy. Done.

## 👤 Author

A tool by **Kashyap Savaliya** — <https://www.kashyapsavaliya.com/>

## 📜 License

MIT — do whatever you like. See badge above.
