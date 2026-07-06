# 🚀 Deploying MailSentry to Vercel

MailSentry deploys to Vercel as **one project**: the React app is served as a
static site, and the Express backend runs as a **serverless function** under
`/api`. This repo is already configured for it (`vercel.json`, `api/index.mjs`).

---

## ⚠️ Read this first — how verification works on Vercel

Vercel's serverless network **blocks outbound port 25**, exactly like most home
ISPs. That means the *direct SMTP socket probe* cannot run in production.

MailSentry handles this by using the **AbstractAPI HTTPS provider** for the
mailbox check instead (port 443, always allowed). So:

- ✅ With `ABSTRACT_API_KEY` set on Vercel → **real** Valid / Invalid results.
- ⚠️ Without it → addresses come back **Unverified** (domain OK, mailbox unproven).

**👉 Setting the `ABSTRACT_API_KEY` environment variable is the single most
important step.** Don't skip it.

---

## Prerequisites

1. A **GitHub** (or GitLab/Bitbucket) account with this project pushed to a repo.
2. A free **Vercel** account: <https://vercel.com/signup>.
3. Your **AbstractAPI key** (the one in your local `server/.env`).
   Get/rotate one at:
   <https://www.abstractapi.com/api/email-verification-validation-api>

> 🔐 Your `server/.env` is git-ignored and will **not** be pushed. That's correct —
> secrets belong in Vercel's dashboard, not in the repo. You'll add the key there.

---

## Method A — Vercel Dashboard (recommended)

### 1. Push the project to GitHub

From the `MailSentry` folder:

```bash
git init
git add .
git commit -m "MailSentry: email verification tool"
git branch -M main
git remote add origin https://github.com/<your-username>/mailsentry.git
git push -u origin main
```

### 2. Import the repo into Vercel

1. Go to <https://vercel.com/new>.
2. Select your `mailsentry` repository → **Import**.
3. **Root Directory:** leave as the repo root (where `vercel.json` lives).
   Do **not** point it at `client` or `server`.
4. **Framework Preset:** "Other" (Vercel reads `vercel.json` automatically — you
   don't need to set build/output manually).

### 3. Add the environment variable (critical)

Before clicking Deploy, open **Environment Variables** and add:

| Name | Value | Environments |
| --- | --- | --- |
| `ABSTRACT_API_KEY` | *your AbstractAPI key* | Production, Preview, Development |

### 4. Deploy

Click **Deploy**. In ~1–2 minutes you'll get a live URL like
`https://mailsentry-xxxx.vercel.app`.

Open it, verify an email — real mailboxes show **Valid**, fake ones **Invalid**.

---

## Method B — Vercel CLI

```bash
# One-time
npm i -g vercel
vercel login

# From the MailSentry folder
vercel                       # follow prompts (accept defaults; root directory = ./)

# Add the API key (choose all environments when prompted)
vercel env add ABSTRACT_API_KEY

# Ship to production
vercel --prod
```

---

## Verifying the deployment

- **Health check:** open `https://<your-app>.vercel.app/api/health`
  → should return `{"status":"ok", ...}`.
- **Frontend:** open the root URL and run a verification.
- **Logs:** Vercel dashboard → your project → **Deployments** → **Functions** /
  **Logs** to watch requests and debug.

---

## How the config maps together

```
vercel.json
├── buildCommand:  "npm run vercel-build"   → builds the React app (Vite)
├── outputDirectory: "client/dist"          → static site Vercel serves
├── functions: api/index.mjs (maxDuration 30s)
└── rewrites: /api/(.*) → /api/index        → all API calls hit the function

api/index.mjs      → exports the Express app (server/src/app.js) as the handler
server/src/app.js  → the same app you run locally (routes, services, scoring)
client/            → React app; calls "/api/..." (same origin, no CORS needed)
```

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Every email shows **Unverified** | `ABSTRACT_API_KEY` isn't set (or is on the wrong environment). Add it under Settings → Environment Variables, then **redeploy**. |
| `401` in function logs | The API key is wrong/rotated. Update the env var and redeploy. |
| `429` / rate-limit messages | AbstractAPI free tier is ~1 req/sec & ~100/mo. The app auto-retries; upgrade the plan for heavy use. |
| Build fails on `maxDuration` | Your plan caps function duration lower. Lower `maxDuration` in `vercel.json` (e.g. to `10`) and redeploy. |
| API 404s | Confirm the **Root Directory** is the repo root (so Vercel sees `vercel.json` and `api/`). |
| Changed the API key | Update the Vercel env var **and redeploy** — env changes need a new deployment to take effect. |

---

## Updating the app later

Every `git push` to `main` triggers an automatic redeploy. That's it.
