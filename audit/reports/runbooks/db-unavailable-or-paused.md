# Runbook: Database Unavailable or Paused

**Severity:** P0 · **Owner:** On-call Founder / SRE · **Target Triage:** < 5 min

## 1. Symptoms
- `GET /api/health` returns `503 {"ok":false,"db":"error"}`.
- Vercel logs show `PrismaClientInitializationError`, `P1001` (can't reach DB), or `MaxClientsInSessionMode` / pool exhaustion.

## 2. Immediate Triage
1. Open **Supabase Dashboard** → select production project (`ap-south-1` Mumbai).
2. Check project status banner:
   - **"Project Paused"** (Free tier): Click **Restore project** (takes 2–5 min). **Action item:** Upgrade to Supabase Pro immediately after recovery.
   - **High CPU / Connections maxed:** Check **Database → Reports / Pooler**.
3. Check `status.supabase.com` for `ap-south-1` regional incidents.

## 3. Mitigation & Fix
- **Connection pool exhaustion:**
  - Verify Vercel `DATABASE_URL` uses Transaction Pooler port `6543` with `?pgbouncer=true&connection_limit=5` (not `5432`).
  - Restart/recycle Vercel deployment or pause heavy admin/seed endpoints.
- **Disk full (500 MB on Free / 8 GB on Pro):**
  - Check **Database → Usage**. Delete old `Notification` / `OtpVerification` rows via SQL Editor if urgent, then upgrade compute/storage.
- **Corrupted/failed migration during deploy:**
  - Roll back Vercel deployment (`bad-deploy-rollback.md`) and inspect schema in Supabase SQL Editor.

## 4. Verify Recovery
- `GET /api/health` returns `200 {"ok":true,"db":"ok"}`.
- Test one login + one catalog query.
