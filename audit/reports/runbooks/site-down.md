# Runbook: Site Down (5xx / Unreachable)

**Severity:** P0 · **Owner:** On-call Founder / SRE · **Target Triage:** < 5 min

## 1. Symptoms
- Uptime monitor alerts on `GET /api/health` (non-200 or timeout) or users report blank/error pages.

## 2. Immediate Triage (First 2 Minutes)
1. Check `https://<prod-domain>/api/health`:
   - `200 {"ok":true}` → App & DB are up; issue may be ISP/DNS/Cloudflare/specific route.
   - `503 {"ok":false,"db":"error"}` → App is up, **database is down/paused**. Switch to `db-unavailable-or-paused.md`.
   - `500` / `502` / `504` / timeout → Vercel function crash or platform outage.
2. Check vendor status pages:
   - Vercel: https://www.vercel-status.com/
   - Supabase: https://status.supabase.com/
   - Cloudflare: https://www.cloudflarestatus.com/
3. Check Vercel Dashboard → **Deployments**: was a deploy pushed in the last 30 minutes?

## 3. Mitigation & Fix
- **If a recent deploy caused it:** Execute `bad-deploy-rollback.md` immediately (instant rollback in Vercel).
- **If Vercel region `bom1` (Mumbai) is degraded:** Temporarily change `regions` in `vercel.json` (e.g. `sin1` Singapore) and redeploy, or wait for Vercel incident resolution.
- **If Supabase is down/paused:** Follow `db-unavailable-or-paused.md`.
- **If DNS/Cloudflare proxy issue:** Check Cloudflare DNS records & SSL mode (Full Strict); bypass proxy (DNS-only) only if Cloudflare edge is the cause.

## 4. Verify Recovery
- `curl -i https://<prod-domain>/api/health` returns `200 OK` with `db: "ok"`.
- Smoke-test `/login` and `/api/catalog/search` from mobile 4G.
