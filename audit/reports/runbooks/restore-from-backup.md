# Runbook: Restoring Database from Backup

**Severity:** P0 · **Owner:** Founder + Database Lead · **Target RTO:** < 1 hour (Pro)

## 1. When to Use
- Accidental `POST /api/admin/clean-inventory` on production.
- Destructive schema change via `prisma db push` / `ensure-db.mjs`.
- Data corruption or malicious deletion.

## 2. Pre-Restore Steps
1. **Put app in maintenance / stop writes:** Temporarily block traffic or pause Vercel deployments so new orders aren't lost during restore.
2. **Note the exact timestamp (UTC & IST)** of the incident.

## 3. Restore on Supabase (Pro / PITR)
1. Open **Supabase Dashboard → Database → Backups**.
2. Choose **Point-in-Time Recovery (PITR)** (if enabled) to 1 minute *before* the incident, OR select the latest **Daily Backup** (note: daily backups lose changes since the last snapshot).
3. Restore to a **new/clone project** first if possible to verify data integrity, or restore in-place if downtime is already total.

## 4. Restore from Off-Platform `pg_dump` (If Used)
```powershell
# Using DIRECT_URL (port 5432, never pooler 6543)
pg_restore --clean --if-exists --no-owner -d "$env:DIRECT_URL" backup_YYYYMMDD.dump
```

## 5. Verify & Resume
- Run `SELECT count(*) FROM "User"; SELECT count(*) FROM "Order"; SELECT count(*) FROM "LedgerEntry";` in SQL Editor.
- Verify `GET /api/health` returns `200`.
- Reconcile any COD orders/cash collected between backup timestamp and incident time manually with riders/dealers.
