# Clerk errors (e.g. `_fetch` / `clerk.browser.js`)

## 1. Content-Security-Policy (most common on production)

Clerk needs browser **fetch** access to:

- Your Clerk Frontend API (e.g. `https://clerk.debatepolitix.com`)
- **`https://*.clerk.com`** (Clerk APIs)
- **`https://clerk-telemetry.com`** (telemetry)

If `connect-src` in `vercel.json` is too tight, the Clerk SDK fails during `load` with a generic runtime error.

**Fix:** Keep `frontend/vercel.json` in sync with [Clerk’s CSP docs](https://clerk.com/docs/security/clerk-csp) or use the expanded allowlist in this repo.

## 2. Keys must match the same Clerk application

- **`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`** and **`CLERK_SECRET_KEY`** must come from **one** Clerk instance (same app in the [Clerk Dashboard](https://dashboard.clerk.com)).
- If you use a **custom Clerk domain** (`clerk.debatepolitix.com`), that domain must be configured on **that same** application.
- **Production** should use **`pk_live_...`** / **`sk_live_...`** on your real domain; **`pk_test_...`** is for development.

Mismatch → loads from `clerk.debatepolitix.com` can fail or return errors.

## 3. Vercel environment variables

For each environment (Preview + Production):

| Variable | Notes |
|----------|--------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Required; must start with `pk_` |
| `CLERK_SECRET_KEY` | Server-only; `sk_` |
| `NEXT_PUBLIC_CLERK_DOMAIN` | Only if you use **satellite** domains; leave unset for a normal single-domain app |
| `NEXT_PUBLIC_CLERK_IS_SATELLITE` | Should be **`false`** or unset unless you intentionally use satellite auth |

Redeploy after changing env vars.

## 4. Allowed origins in Clerk Dashboard

**Configure → Domains:** add your Vercel preview URL pattern and production domain (`debatepolitix.com`, etc.).

## 5. Local development

Copy env from Vercel or use `.env.local` in `frontend/`:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

Run: `cd frontend && npm run dev`

---

If the error persists, open DevTools → **Network**, filter **Fetch/XHR**, reload, and look for blocked or failed requests to `clerk.com` / `clerk.debatepolitix.com` / `clerk-telemetry.com`.
