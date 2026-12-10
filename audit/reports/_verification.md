# Phase 2 — Orchestrator Verification Log

Verified: 2026-12-10

## 1. Report Completeness Check
All 11 specialist reports exist under `audit/reports/` and are non-trivial (`17.7 KB` – `38.8 KB`):
- `appsec.md`, `database.md`, `order-money.md`, `trust-safety.md`
- `infra.md` (+ 10 runbooks in `audit/reports/runbooks/`), `performance.md` (+ 4 k6 scripts in `audit/reports/perf/`), `delivery-ops.md`, `frontend-ux.md`
- `regulatory.md`, `privacy.md`, `economics.md` (+ `unit_economics.csv`)

## 2. Spot-Check of 5 High-Severity (P0) Claims

| # | Claim / Finding ID | Cited Location | Verified Result |
|---|---|---|---|
| 1 | `F-APPSEC-001` / `F-PRIV-002`: Reversible encrypted passwords (`passwordEnc`) & Portal PINs (`portalPinEnc`) decrypted in Admin APIs/pages | `src/app/api/admin/users/route.ts:6`, `src/app/api/auth/portal-pin/route.ts:47`, `src/app/admin/super-admins/page.tsx:59`, `src/app/admin/delivery/[id]/page.tsx:49` | **CONFIRMED** — `encryptOtp` stores reversible ciphertexts and `safeDecryptOtp` decrypts them in Admin surfaces. |
| 2 | `F-APPSEC-002` / `F-UX-001`: Portal PIN `setup` overwrites existing PIN without checking old PIN; `/api/catalog/search` leaks `price` without checking `trade_dealer_unlocked` | `src/app/api/auth/portal-pin/route.ts:45-60`, `src/app/api/catalog/search/route.ts:5-45` | **CONFIRMED** — `action === "setup"` unconditionally overwrites `portalPinHash`/`portalPinEnc`; `/api/catalog/search` only calls `requireActiveUserApi()` and returns `price`. |
| 3 | `F-OM-001` / `F-TS-002` / `F-ECON-001`: Monthly Offer promo causes `-₹526`/order cash loss (`buyerTotal - sellerPayout = -526`) | `src/backend/lib/promo.ts:3-5,28-32`, `src/backend/lib/format.ts:12-31` | **CONFIRMED** — On phones `>= ₹1,000` during 1st–2nd Sunday IST, `buyerTotal = price - 776` while `sellerPayout = price - 250`, leaving `-₹526`/order before rider/return costs. |
| 4 | `F-OPS-001`: Handover OTP completion never marks `paymentStatus = "COLLECTED"` | `src/app/api/delivery/orders/[id]/verify/route.ts:283-298` | **CONFIRMED** — `tx.order.update` sets `status: "COMPLETED"`, `handoverOtpAttempts: 0`, `handoverVerifiedAt`, `handoverVerifiedBy` with no `paymentStatus` update. |
| 5 | `F-DB-002` / `F-INFRA-003`: `npm run build` runs `scripts/ensure-db.mjs` (`prisma db push`) on Vercel builds with no `prisma/migrations/` | `package.json:7`, `scripts/ensure-db.mjs` | **CONFIRMED** — Build script runs `prisma generate && node scripts/ensure-db.mjs && next build` and pushes schema on `VERCEL` without versioned migrations. |

## 3. Cross-Agent Conflicts & Reconciliations (for Synthesizer)
1. **EXIF Stripping (`appsec`/`privacy` vs `trust-safety`):** Privacy/AppSec require stripping EXIF/GPS on public listing images to prevent shop/location leaks, whereas Trust & Safety needs tamper-evident timestamps/metadata for pickup/handover/return dispute evidence. **Resolution:** Strip EXIF on public catalog photos; for operational dispute evidence, store in a **private bucket** with server-side capture timestamp, `riderId`, SHA-256 content hash in `order_events`, and consented rider GPS only with purpose limitation.
2. **Subscription Period (`PRE_AUDIT_BRIEF.md` vs `order-money`/`economics`):** The brief assumed `₹1,999/yr`, whereas code (`src/backend/lib/subscription.ts`) sets `SUBSCRIPTION_DAYS = 30` (`₹1,999 / 30 days`). **Resolution:** Code wins for current state; flag pricing cadence (`₹1,999/month` vs `₹1,999/year`) in `DECISIONS_NEEDED.md`.
3. **Upload Size & Compression (`appsec`/`infra` vs `performance`):** `/api/upload` caps at 5 MB while Vercel Functions cap request bodies at 4.5 MB, and server-side processing blocks requests. **Resolution:** Client-side resize/compress (`<= 1.5 MB`) + direct signed upload URLs to private Supabase Storage.
