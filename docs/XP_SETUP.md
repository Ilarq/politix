# XP system (production)

## Required env

### Backend (`backend/.env` or hosting env)

- `DATABASE_URL` — PostgreSQL
- `CLERK_SECRET_KEY` — Clerk secret
- `INTERNAL_XP_SECRET` — long random string (same value as frontend)

### Frontend (Vercel / `.env.local`)

- `NEXT_PUBLIC_BACKEND_URL` — public URL of the Express API
- `INTERNAL_XP_SECRET` — **server-only** (no `NEXT_PUBLIC_`); must match backend
- Clerk keys as usual

Generate a secret: `openssl rand -hex 32`

## How it works

- Next.js **Route Handlers** call `POST /api/xp/internal/*` on the backend with `X-Internal-Secret`. No Clerk session is required on that hop.
- **Debate** UI calls `/api/debate/*`; Next.js rewrites those to the backend (`next.config.js`).
- **Socket.IO** (optional): clients must connect with `auth: { token: <Clerk session JWT> }` from `getToken()`.

## Supabase

If `comments.user_id` is missing, run `frontend/add-comments-user-id-column.sql` in the Supabase SQL editor.
