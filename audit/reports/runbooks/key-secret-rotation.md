# Runbook: Key & Secret Rotation

**Severity:** P1 (P0 if leaked) · **Owner:** Founder / Owner · **Target:** < 30 min

## 1. When to Rotate
- Suspected leak in git history, logs, screenshots, or `.env` sharing.
- Team member / contractor offboarding.
- Scheduled quarterly rotation.

## 2. Rotation Procedure by Secret
1. **`AUTH_SECRET`** (invalidates all active user/admin/delivery sessions — users must re-login):
   - Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - Update in **Vercel → Settings → Environment Variables** (Production & Preview separately).
   - Redeploy Production.
2. **`CRON_SECRET`**:
   - Generate new 64-char hex secret.
   - Update in **Vercel** (Production) AND **Cloudflare Worker** (`npx wrangler secret put CRON_SECRET` or CF Dashboard) at the same time, then redeploy Vercel.
3. **`SUPABASE_SERVICE_ROLE_KEY`** & **`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`**:
   - Rotate in **Supabase Dashboard → Project Settings → API**.
   - Update in **Vercel** env vars and redeploy immediately (uploads will fail until redeployed).
4. **`DATABASE_URL` / `DIRECT_URL` (DB password)**:
   - Reset DB password in **Supabase → Project Settings → Database**.
   - Update both `DATABASE_URL` (`:6543`) and `DIRECT_URL` (`:5432`) in **Vercel** and redeploy.
5. **`TURNSTILE_SECRET_KEY`** / **`RAZORPAY_*`** / **`SMTP_PASS`**:
   - Rotate in vendor dashboard, update Vercel env vars, redeploy.

## 3. Verify
- `GET /api/health` returns `200`.
- Test login, image upload (`/api/upload`), and manual cron trigger (`POST /api/cron/subscriptions` with new `CRON_SECRET`).
