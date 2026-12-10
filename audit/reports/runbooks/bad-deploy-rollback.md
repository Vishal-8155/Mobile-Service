# Runbook: Bad Deploy Rollback

**Severity:** P0/P1 · **Owner:** On-call Founder / Deployer · **Target:** < 3 min

## 1. Symptoms
- Errors spike immediately after a merge to `main` / Vercel production deploy.
- Broken login, checkout, or 500s on core routes.

## 2. Immediate Rollback (Vercel)
1. Open **Vercel Dashboard → Project → Deployments**.
2. Find the last known-good **Production** deployment before the failing one.
3. Click **`...` → Instant Rollback** (promotes previous build without rebuilding).
4. **Do NOT** run `git revert` + push as the first step if `scripts/ensure-db.mjs` ran schema changes — instant rollback is faster.

## 3. Check Schema Compatibility (`ensure-db.mjs`)
- Because `npm run build` runs `scripts/ensure-db.mjs` (`prisma db push`), check if the bad deploy altered or dropped any columns/tables:
  - Additive columns (`ADD COLUMN IF NOT EXISTS`) are usually backward-compatible with the rolled-back code.
  - Dropped/renamed columns or enums require restoring from backup (`restore-from-backup.md`) or applying a forward-fix SQL statement in Supabase SQL Editor.

## 4. Cloudflare Worker Rollback (if Worker changed)
- In **Cloudflare Dashboard → Workers & Pages → `vericell-keepalive` → Deployments**, roll back to the previous version.

## 5. Verify Recovery
- `GET /api/health` returns `200`.
- Test affected user flow (display, dealer login, order placement, delivery OTP).
- Post-mortem: add a CI gate/test for the regression before re-deploying.
