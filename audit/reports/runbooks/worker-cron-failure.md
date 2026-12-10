# Runbook: Cloudflare Worker / Cron Failure

**Severity:** P2 (P1 if unmonitored > 24h) · **Owner:** On-call Founder

## 1. Symptoms
- Dead-man switch / heartbeat alert fires (cron missed > 13h), or Cloudflare Dashboard shows failed `scheduled()` invocations for `vericell-keepalive`.
- Overdue subscriptions stay `ACTIVE` in DB (note: read-time `isSubscriptionActive()` still blocks expired logins/actions, but expiry `Notification` is delayed).

## 2. Immediate Triage
1. Open **Cloudflare Dashboard → Workers & Pages → `vericell-keepalive` → Logs / Metrics**.
2. Check common causes:
   - `APP_BASE_URL` still set to placeholder `https://your-app.vercel.app` or wrong domain.
   - `CRON_SECRET` empty in Worker env (silently returns in `cloudflare/keepalive/src/index.ts:19`) or mismatched with Vercel `CRON_SECRET` (`401 Unauthorized`).
   - Vercel `/api/health` returned `503` (DB down) or `404`/`500`.

## 3. Manual Catch-Up (Safe & Idempotent)
Run the cron endpoint manually from a secure shell (never commit the secret):
```powershell
$headers = @{ Authorization = "Bearer <CRON_SECRET>" }
Invoke-RestMethod -Method POST -Uri "https://<prod-domain>/api/cron/subscriptions" -Headers $headers
```
Expected response: `{"ok":true,"expiredCount":<N>}`.

## 4. Fix & Verify
- Ensure `APP_BASE_URL` and `CRON_SECRET` match Production in both Cloudflare Worker and Vercel.
- Trigger a test run in Cloudflare Worker Quick Edit / `wrangler` and confirm `200 OK`.
