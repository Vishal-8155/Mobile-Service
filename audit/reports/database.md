# Database Engineering Audit Report — TRADe (`vericell-platform`)

**Auditor:** Staff Database Engineer  
**Date:** 2026-12-10  
**Scope:** `prisma/schema.prisma`, `scripts/ensure-db.mjs`, `scripts/local-pg.ts`, `scripts/clean-for-production.ts`, `src/backend/lib/prisma.ts`, `src/backend/lib/integrations.ts`, `src/backend/lib/time.ts`, `src/backend/lib/format.ts`, `src/backend/lib/subscription.ts`, `src/backend/lib/catalog.ts`, and API routes under `src/app/api/`.  
**Safety:** Read-only inspection. No production Supabase/Vercel resources were touched and no `.env` values were read or printed.

---

## 1. Executive Summary & Hypothesis Disposition

| Severity | Count | Pilot-OK: N | Pilot-OK: Y |
|---|---|---|---|
| **P0** | 3 | 3 | 0 |
| **P1** | 6 | 3 | 3 |
| **P2** | 4 | 0 | 4 |
| **P3** | 1 | 0 | 1 |
| **Total** | **14** | **6** | **8** |

### Owned Hypothesis Verification
- **H-15 → CONFIRMED (P0):** `/api/admin/clean-inventory` (`src/app/api/admin/clean-inventory/route.ts`) ships in production and wipes all orders, products, ledger entries, subscriptions, and non-OWNER users in one transaction. `scripts/clean-for-production.ts` executes the same wipe with zero environment or interactive confirmation guard.
- **H-20 → CONFIRMED (P1):** No RLS policies or SQL migrations exist in the repo. `prisma db push` creates all 12 tables in Supabase's `public` schema with RLS disabled by default. `src/backend/lib/integrations.ts` uses `SUPABASE_SERVICE_ROLE_KEY` server-side only (no anon key in `src/`), which limits immediate browser exposure, but PostgREST on `public` remains wide open if an anon key is ever leaked or added.
- **H-30 → PARTIAL (P1):** Double-booking of the same `Product` is **correctly prevented** inside `prisma.$transaction` via `tx.product.updateMany({ where: { id, status: "PUBLISHED" }, data: { status: "RESERVED" } })` (`src/app/api/orders/route.ts:126-133`). However, three concurrency races remain: (1) concurrent requests with the same `Idempotency-Key` race past the pre-transaction `findFirst` and crash with `P2002` (HTTP 500); (2) buyer/admin `cancel` and rider `verify` (`PICKUP`) do not use conditional `status` in `WHERE`, allowing `CANCELLED` to overwrite `COLLECTED` and re-publish a collected phone; (3) OTP attempt counters (`pickupOtpAttempts`, `handoverOtpAttempts`) are read-then-written non-atomically, allowing parallel brute-force attempts past 5.
- **H-40 → CONFIRMED (P0):** `/api/cron/subscriptions` + `/api/health` keepalive pattern + absence of backup/PITR tooling aligns with Supabase Free tier (auto-pauses after ~7 days inactivity, no automated backups, no PITR, 500 MB cap).
- **H-41 → CONFIRMED (P0):** `package.json:7` runs `node scripts/ensure-db.mjs` on every Vercel build (`prisma db push --skip-generate` with a stale raw-SQL fallback). No `prisma/migrations/` directory exists. Any preview/branch deploy pointing at prod `DATABASE_URL`/`DIRECT_URL` can mutate prod schema, and changes are unversioned and irreversible.
- **H-43 → PARTIAL (P2):** `vercel.json:4` pins `"regions": ["bom1"]` (Mumbai), which **matches** Supabase Mumbai (GOOD). `prisma/schema.prisma:7-8` separates `DATABASE_URL` and `DIRECT_URL`, but `src/backend/lib/prisma.ts` has no pool-size guard and nothing enforces `?pgbouncer=true&connection_limit=1` on serverless `DATABASE_URL`.

---

## 2. Schema Inventory & ERD

### Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o| Subscription : has
    User ||--o{ Product : sells
    User ||--o{ Order : buys
    User ||--o{ Order : sells
    User ||--o{ Order : delivers
    User ||--o{ Order : returns_delivery
    User ||--o{ OtpVerification : verifies
    User ||--o{ Notification : receives
    User ||--o{ LedgerEntry : owns

    Subscription ||--o{ SubscriptionRenewal : logs
    Brand ||--o{ Product : categorizes
    Product ||--o{ ProductImage : has
    Product ||--o{ Order : ordered_in

    Order ||--o{ OrderEvent : logs
    Order ||--o{ OtpVerification : audits
    Order ||--o{ LedgerEntry : records

    User {
        string id PK
        string username UK
        string email UK
        string phone UK
        enum accountType
        boolean isActive
        int tokenVersion
        float latitude
        float longitude
    }
    Subscription {
        string id PK
        string userId FK
        int amount
        datetime startDate
        datetime expiryDate
        enum status
    }
    SubscriptionRenewal {
        string id PK
        string subscriptionId FK
        int amount
        datetime startDate
        datetime expiryDate
    }
    Brand {
        string id PK
        string name UK
        string slug UK
        int sortOrder
    }
    Product {
        string id PK
        string slug UK
        string sellerId FK
        string brandId FK
        string modelName
        int price
        enum condition
        enum status
    }
    ProductImage {
        string id PK
        string productId FK
        string url
        int sortOrder
    }
    Order {
        string id PK
        string orderNumber UK
        string idempotencyKey UK
        string buyerId FK
        string sellerId FK
        string productId FK
        int price
        int buyerTotal
        int sellerPayout
        enum status
        enum returnStatus
    }
    OrderEvent {
        string id PK
        string orderId FK
        string type
        string message
        string actorName
    }
    OtpVerification {
        string id PK
        string orderId FK
        enum type
        boolean success
        string verifierId FK
    }
    MobileSpec {
        string id PK
        string brandSlug
        string modelName
    }
    Notification {
        string id PK
        string userId FK
        boolean isRead
    }
    LedgerEntry {
        string id PK
        string orderId FK
        string userId FK
        string entryType
        string direction
        int amountPaise
        string currency
    }
```

### Schema Gaps (PKs, FKs, NOT NULL, CHECKs, Enums)

| Table | Gap Category | Specific Issue |
|---|---|---|
| **All 12 tables** | Timestamp type | Prisma `DateTime` maps to `TIMESTAMP(3)` (without time zone) instead of `TIMESTAMPTZ(3)`. |
| `User` | Bounds CHECK | `latitude`/`longitude` (`Float?`) have no `CHECK` for valid ranges (`-90..90`, `-180..180`). |
| `User` | Reversible secrets | `passwordEnc` and `portalPinEnc` columns exist on `User` alongside `passwordHash`/`portalPinHash`. |
| `Subscription` | CHECK constraints | Missing `CHECK (amount >= 0)` and `CHECK ("expiryDate" > "startDate")`. |
| `SubscriptionRenewal` | CHECK constraints | Missing `CHECK (amount >= 0)` and `CHECK ("expiryDate" > "startDate")`. |
| `Product` | Missing column/UK | No `imei` column or unique constraint for active devices (H-01). |
| `Product` | CHECK / Enum | `price` (`Int`, rupees) has no `CHECK (price > 0)`. `networkType` is `String` instead of enum (`4G`/`5G`). |
| `Order` | Idempotency scope | `idempotencyKey` is `@unique` globally instead of `@@unique([buyerId, idempotencyKey])`. |
| `Order` | Missing Enums | `paymentMethod`, `paymentStatus`, `condition` are `String` instead of Postgres enums. |
| `Order` | Missing FKs | `pickupVerifiedBy`, `handoverVerifiedBy`, `returnReviewedBy`, `returnPickedUpBy` store name strings instead of `User.id` FKs. |
| `Order` | CHECK constraints | `price`, `deliveryFee`, `platformFee`, `promoDiscount`, `buyerTotal`, `sellerPayout` have no `CHECK (>= 0)`; OTP attempt counters have no `CHECK (attempts >= 0 AND attempts <= 5)`. |
| `Order` | Partial UK | Missing partial unique index on `"Order"("productId") WHERE status <> 'CANCELLED' AND "productId" IS NOT NULL`. |
| `OrderEvent` | Missing FK / Enum | `actorName` is `String?` (no `actorId` FK); `type` is unconstrained `String`. |
| `MobileSpec` | Missing FK | `brandSlug` is `String` with no FK to `Brand(slug)` or `Brand(id)`. |
| `LedgerEntry` | FK `ON DELETE` | `orderId` and `userId` use `onDelete: SetNull` — violates financial auditability (must be `RESTRICT`). |
| `LedgerEntry` | Missing Enums / CHECK | `entryType` and `direction` are `String` (need enums); `amountPaise` has no `CHECK ("amountPaise" > 0)`. |
| **Missing table** | Audit trail | No `AdminAuditLog` table for admin mutations (user suspension, password/PIN reset, subscription edits, listing approvals). |

---

## 3. Invariant Checklist

| Invariant | Status | Notes |
|---|---|---|
| One active order per phone (`Product`) | **PARTIAL** | Enforced via `Product.status = 'RESERVED'` atomic `updateMany`; **missing** DB partial unique index on `Order(productId) WHERE status <> 'CANCELLED'`. |
| `Idempotency-Key` uniqueness & scoping | **BROKEN** | Global `@unique` on `Order.idempotencyKey` (not scoped to `buyerId`); pre-tx `findFirst` races and throws `P2002` → HTTP 500. |
| IMEI uniqueness | **MISSING** | No `imei` column on `Product` or `Order`. |
| Order status transitions | **PARTIAL** | Checked in app code only; `cancel`, `accept`, `verify`, `admin/orders/[id]` do not include current `status` in `WHERE`, allowing race overwrites. |
| Immutable financial ledger | **MISSING** | `LedgerEntry` has no DB trigger/permission blocking `UPDATE`/`DELETE`; `clean-inventory` deletes all rows; `cancel`/returns never post reversing entries; never read in reports. |
| Subscription date validity | **MISSING** | No `CHECK ("expiryDate" > "startDate")`. Note: `src/backend/lib/subscription.ts:5` sets `SUBSCRIPTION_DAYS = 30` (monthly), contradicting `PRE_AUDIT_BRIEF.md` §1 ("Rs 1,999/yr"). |
| Money unit consistency | **BROKEN** | `Product`/`Order`/`Subscription` store `Int` **rupees**; `LedgerEntry.amountPaise` stores `Int` **paise**. |
| RLS on Supabase `public` schema | **MISSING** | No RLS enabled on any of the 12 tables. |
| Versioned, reversible migrations | **MISSING** | Uses `prisma db push` on every Vercel build (`scripts/ensure-db.mjs`). |

---

## 4. Findings

### F-DB-001 — Production destructive wipe endpoint and unguarded cleanup script
Severity: P0 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-15 → CONFIRMED  
Evidence: `src/app/api/admin/clean-inventory/route.ts:10-61`; `scripts/clean-for-production.ts:5-37`  
Impact: A single `POST /api/admin/clean-inventory` call with `{"confirm":"CLEAN_INVENTORY"}` (or running `scripts/clean-for-production.ts` with prod `DATABASE_URL`) permanently deletes all `OtpVerification`, `OrderEvent`, `Order`, `ProductImage`, `Product`, `Notification`, `LedgerEntry`, `SubscriptionRenewal`, `Subscription`, and non-`OWNER` `User` rows in one transaction, with zero audit trail.  
Failure/exploit path:
1. An `OWNER` session is compromised or an operator mistakenly triggers `/api/admin/clean-inventory` (or runs `scripts/clean-for-production.ts` against prod).
2. `prisma.$transaction` executes `deleteMany({})` across all 10 business/financial tables.
3. With no PITR/backups (F-DB-003), all marketplace orders, KYC records, and financial ledger history are unrecoverable.  
Fix (concept): Delete `/api/admin/clean-inventory` from the production app (or hard-block when `NODE_ENV === "production"` / `VERCEL_ENV === "production"`). Add an explicit `ALLOW_DESTRUCTIVE_LOCAL_CLEAN=1` + non-prod hostname check + interactive confirmation to `scripts/clean-for-production.ts`.  
Verify by: `POST /api/admin/clean-inventory` returns 404/403 in production build; `npx tsx scripts/clean-for-production.ts` exits non-zero when pointed at a non-local host without override.

### F-DB-002 — Unversioned `prisma db push` runs on every Vercel deploy
Severity: P0 · Type: Ops gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-41 → CONFIRMED  
Evidence: `package.json:7`; `scripts/ensure-db.mjs:4-65`; `prisma/migrations` does not exist (`Test-Path` → `False`)  
Impact: Every Vercel build (including Preview/PR deploys if they share `DATABASE_URL`/`DIRECT_URL`) runs `prisma db push --skip-generate`. Schema changes are unversioned, non-reversible, cannot express partial indexes/CHECKs/RLS/triggers, and fall back to a stale hardcoded `ALTER TABLE` list on failure.  
Failure/exploit path:
1. A developer opens a PR with a schema change; Vercel builds a Preview deployment.
2. `npm run build` executes `node scripts/ensure-db.mjs`.
3. `prisma db push` mutates the shared/production database before code review or prod release, or fails mid-deploy leaving schema and code out of sync.  
Fix (concept): Remove `node scripts/ensure-db.mjs` from `package.json` `build` script. Baseline `prisma/migrations/` with `prisma migrate diff`, adopt `prisma migrate deploy` in a gated CI/CD release step (targeting `DIRECT_URL` on prod only after approval), and isolate Preview DBs.  
Verify by: `package.json` `build` script contains no DB sync; `prisma/migrations/` contains initial baseline + subsequent SQL migrations; `npx prisma migrate status` passes in CI.

### F-DB-003 — Supabase Free tier & zero backup/PITR/restore capability
Severity: P0 · Type: Ops gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-40 → CONFIRMED  
Evidence: `src/app/api/cron/subscriptions/route.ts:1-65`; `src/app/api/health/route.ts:1-20`; `audit/PRE_AUDIT_BRIEF.md` §2 & §6 (F3); zero backup/restore scripts in `scripts/` or `package.json`  
Impact: Supabase Free projects auto-pause after ~7 days of low activity, have no automated daily backups, no PITR, and a 500 MB storage cap. Any accidental `DELETE`, bad deploy, or corruption causes permanent data loss.  
Failure/exploit path:
1. Keepalive worker fails or hits an outage, or DB exceeds 500 MB / experiences human error.
2. Database pauses (total outage) or data is corrupted/deleted.
3. No PITR or tested `pg_dump` restore exists to recover RPO/RTO.  
Fix (concept): Upgrade to Supabase Pro (automated daily backups + PITR, no auto-pause) before launch; add encrypted off-site `pg_dump` cron + quarterly restore drill runbook (§7).  
Verify by: Supabase Pro + PITR enabled; documented restore drill executed against a throwaway DB with verified row counts.

### F-DB-004 — Order cancellation vs. pickup verification race & OTP attempt race
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-30 → PARTIAL  
Evidence: `src/app/api/orders/[id]/cancel/route.ts:64-99`; `src/app/api/delivery/orders/[id]/verify/route.ts:69-177`; `src/app/api/admin/orders/[id]/route.ts:84-552`  
Impact: Concurrent requests can (a) cancel an order after a rider has already verified pickup and collected the phone (re-publishing the `Product` as `PUBLISHED` for another buyer to order), and (b) bypass the 5-attempt OTP brute-force limit.  
Failure/exploit path:
1. Rider submits `POST /api/delivery/orders/[id]/verify` (`PICKUP`) while buyer submits `POST /api/orders/[id]/cancel`.
2. Both pass their pre-transaction `order.status` checks.
3. Rider's transaction sets `Order.status = 'COLLECTED'`; buyer's transaction runs `tx.order.update({ where: { id } })` (no `status` predicate) and overwrites `Order.status = 'CANCELLED'` and `Product.status = 'PUBLISHED'`.
4. Separately, two parallel `verify` calls read `pickupOtpAttempts = 4` and both write `5`, bypassing `MAX_OTP_ATTEMPTS = 5`.  
Fix (concept): Use atomic conditional `tx.order.updateMany({ where: { id, status: { in: [...] } }, data: ... })` checking `count === 1` on every state transition, plus a DB partial unique index on `Order(productId) WHERE status <> 'CANCELLED'`. For OTP attempts, use `{ pickupOtpAttempts: { increment: 1 } }` with `where: { id, pickupOtpAttempts: { lt: 5 } }`.  
Verify by: Integration test firing concurrent `cancel` + `verify` and 10 parallel wrong-OTP requests; assert exactly one transition wins and attempts stop at 5.

### F-DB-005 — `Idempotency-Key` is globally unique and races to HTTP 500
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-30 → PARTIAL  
Evidence: `prisma/schema.prisma:204`; `src/app/api/orders/route.ts:79-90, 239-260`  
Impact: (1) If two different buyers ever send the same `Idempotency-Key`, the second buyer gets a `P2002` unique violation (500). (2) If the same buyer double-clicks checkout before the first transaction commits, the second request passes `findFirst`, hits `P2002` inside `$transaction`, and receives HTTP 500 instead of the idempotent `200` order response.  
Failure/exploit path:
1. Buyer double-clicks "Place Order" on slow 4G; two `POST /api/orders` requests arrive 20ms apart with the same `Idempotency-Key`.
2. Both execute `findFirst` (line 80) and see `null`.
3. Request 1 commits; Request 2 fails on `Order_idempotencyKey_key` and returns 500 `"Failed to place order"`.  
Fix (concept): Change `Order` constraint to `@@unique([buyerId, idempotencyKey])`. In `POST /api/orders`, catch Prisma `P2002` on `idempotencyKey` and re-query `{ buyerId, idempotencyKey }` to return `200` with the existing order.  
Verify by: Concurrency test sending two simultaneous `POST /api/orders` with identical `Idempotency-Key` for the same buyer; both return `200/201` with the same `orderNumber`.

### F-DB-006 — Financial `LedgerEntry` is mutable, deletable, and never settled/reversed
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: N  
Evidence: `prisma/schema.prisma:329-345`; `src/app/api/orders/route.ts:184-213`; `src/app/api/orders/[id]/cancel/route.ts:77-99`; `src/app/api/admin/clean-inventory/route.ts:37`  
Impact: Orders post 4 `LedgerEntry` rows at creation, but cancellations and returns never post reversing entries, `LedgerEntry.orderId`/`userId` use `onDelete: SetNull` (orphaning financial records), `entryType`/`direction` are unconstrained strings, and no DB trigger prevents `UPDATE`/`DELETE`.  
Fix (concept): Convert `direction`/`entryType` to Postgres enums, add `CHECK ("amountPaise" > 0)`, change FKs to `onDelete: Restrict`, add a `BEFORE UPDATE OR DELETE` immutability trigger on `LedgerEntry`, and post reversing entries on cancel/return.  
Verify by: SQL test attempting `UPDATE`/`DELETE` on `LedgerEntry` raises exception; cancelling an order creates matching offsetting ledger rows whose net sum is zero.

### F-DB-007 — No Row-Level Security (RLS) on Supabase `public` schema
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-20 → CONFIRMED  
Evidence: `prisma/schema.prisma:1-345`; `src/backend/lib/integrations.ts:1-52`  
Impact: All 12 tables live in `public` with RLS disabled. While `src/` currently uses `SUPABASE_SERVICE_ROLE_KEY` only on the server for Storage, Supabase enables PostgREST on `public` by default; any accidental `NEXT_PUBLIC_SUPABASE_ANON_KEY` exposure grants direct read/write to `User` (`passwordHash`, `passwordEnc`, `portalPinEnc`), `Order` (OTPs), and `LedgerEntry`.  
Fix (concept): Enable `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` on all 12 tables in a migration with no `anon`/`authenticated` policies (default-deny for PostgREST while Prisma's `postgres`/`service_role` connection continues working).  
Verify by: Querying Supabase PostgREST with the `anon` key returns `[]` / `401`/`403` for every table.

### F-DB-008 — Mixed money units: Rupees (`Int`) vs. Paise (`Int`)
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Evidence: `prisma/schema.prisma:120, 136, 173, 217-222, 337`; `src/app/api/orders/route.ts:162-211`  
Impact: `Product.price`, `Order.*`, and `Subscription.amount` store whole rupees as `Int`, while `LedgerEntry.amountPaise` multiplies by `100`. Any fractional-rupee calculation (e.g., 0.5% GST TCS under F6, payment gateway fees, or 18% GST) cannot be represented in `Order`/`Subscription` `Int` rupee columns without rounding errors or unit-confusion bugs.  
Fix (concept): Standardize all monetary columns to `Int` (or `BigInt`) **paise** (`*Paise`) via expand-migrate-contract, or explicitly suffix existing rupee columns until migrated.  
Verify by: Schema review + unit tests asserting all persisted money columns are integer paise.

### F-DB-009 — No `imei` column or uniqueness constraint on `Product` / `Order`
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: Y  
Evidence: `prisma/schema.prisma:155-271`; `src/app/api/seller/listings/route.ts:44-58` (deduplicates on `modelName` instead of IMEI!)  
Impact: Listings deduplicate on `modelName` (blocking two sellers from listing two different "iPhone 13" units!) while having no `imei` field or unique constraint to prevent listing/reselling the same physical device or a blacklisted IMEI (Brief §6 F5).  
Fix (concept): Add `imei String?` (15-digit `CHECK (imei ~ '^\d{15}$')`) on `Product` and `Order`, with a partial unique index on `Product(imei) WHERE status IN ('PENDING_VERIFICATION','PUBLISHED','RESERVED')`.  
Verify by: Attempting to insert two active `Product` rows with the same IMEI fails with `23505`.

### F-DB-010 — `TIMESTAMP(3)` without time zone instead of `TIMESTAMPTZ(3)`
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Evidence: `prisma/schema.prisma:86-101, 121-125, 232-258`; `scripts/ensure-db.mjs:37-38`  
Impact: All `DateTime` columns map to `TIMESTAMP WITHOUT TIME ZONE`. External SQL queries, Supabase dashboard views, or SQL `NOW()` comparisons can misinterpret IST vs. UTC if session timezone is not `UTC`.  
Fix (concept): Annotate `DateTime` fields with `@db.Timestamptz(3)` in `schema.prisma` and migrate columns `USING col AT TIME ZONE 'UTC'`.  
Verify by: `\d+ "Order"` in `psql` shows `timestamp(3) with time zone` for all timestamp columns.

### F-DB-011 — Missing `CHECK` constraints and Postgres enums on `Order`, `Product`, `Subscription`, `User`
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Evidence: `prisma/schema.prisma:76-77, 120-123, 173, 216-224, 233-253`  
Impact: Database allows negative prices/fees/amounts, `expiryDate <= startDate`, invalid `paymentStatus`/`direction`/`networkType` strings, and out-of-range lat/lng coordinates.  
Fix (concept): Add `CHECK` constraints and Postgres enums via SQL migration (see §5 DDL drafts).  
Verify by: Negative/invalid `INSERT` statements fail with `23514` / `22P02`.

### F-DB-012 — Missing indexes & full-table in-memory scan in catalog
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Evidence: `src/backend/lib/catalog.ts:12-23, 110-116`; `src/app/api/orders/route.ts:21-25`; `prisma/schema.prisma:155-271`  
Impact: `getCachedStockSummary` loads every `PUBLISHED` product into memory every 30s; `ILIKE '%q%'` across 5–6 columns cannot use B-tree indexes; `Order` lacks `[buyerId, createdAt]` and `[sellerId, createdAt]` composite indexes.  
Fix (concept): Replace `getCachedStockSummary` with SQL `COUNT(*)` / `GROUP BY` aggregation; add `pg_trgm` GIN indexes for search and composite indexes on `Order(buyerId, createdAt DESC)` and `Order(sellerId, createdAt DESC)`.  
Verify by: `EXPLAIN ANALYZE` on catalog search and `/api/orders` `GET` shows index scans rather than sequential scans.

### F-DB-013 — Serverless connection pooling not enforced on `DATABASE_URL`
Severity: P2 · Type: Ops gap · Confidence: Med · Pilot-OK: Y  
Hypothesis: H-43 → PARTIAL  
Evidence: `src/backend/lib/prisma.ts:7-15`; `prisma/schema.prisma:7-8`; `vercel.json:4` (`bom1` matches Mumbai — GOOD)  
Impact: Each Vercel lambda instance creates its own Prisma pool; without `?pgbouncer=true&connection_limit=1` on `DATABASE_URL`, traffic spikes can exhaust Supabase Postgres `max_connections`.  
Fix (concept): Document and validate `pgbouncer=true` + `connection_limit=1` in prod `DATABASE_URL` (transaction pooler port `6543`) and reserve `DIRECT_URL` (port `5432`) for `prisma migrate deploy`.  
Verify by: Startup/health check or deployment checklist verifies `pgbouncer=true` on `DATABASE_URL` in Vercel prod env.

### F-DB-014 — No `AdminAuditLog` table or DPDP retention/erasure hooks
Severity: P3 · Type: Missing capability · Confidence: High · Pilot-OK: Y  
Evidence: `prisma/schema.prisma:1-345`  
Impact: Admin actions (user deactivation, password/PIN resets, subscription overrides) leave no persistent audit log; KYC photos, blood group, and IP logs have no retention/erasure workflow (Brief §6 F4).  
Fix (concept): Add an append-only `AdminAuditLog` table and scheduled anonymization/erasure job for expired KYC/IP records.  
Verify by: Admin mutations write `AdminAuditLog` rows; retention job anonymizes records past retention window.

---

## 5. Proposed DDL Drafts (NOT Applied)

> Apply only via versioned `prisma/migrations/` after staging verification.

```sql
-- 1. Enable RLS on all public tables (default-deny PostgREST anon/authenticated)
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionRenewal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Brand" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductImage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OtpVerification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MobileSpec" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LedgerEntry" ENABLE ROW LEVEL SECURITY;

-- 2. Partial unique index: at most one non-cancelled order per product
CREATE UNIQUE INDEX "Order_active_product_uk"
  ON "Order" ("productId")
  WHERE "status" <> 'CANCELLED' AND "productId" IS NOT NULL;

-- 3. Scope Idempotency-Key to buyerId (drop global unique index first)
DROP INDEX IF EXISTS "Order_idempotencyKey_key";
CREATE UNIQUE INDEX "Order_buyer_idempotency_uk"
  ON "Order" ("buyerId", "idempotencyKey")
  WHERE "idempotencyKey" IS NOT NULL;

-- 4. Money, date, geo, and OTP attempt CHECK constraints
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_price_positive_chk" CHECK ("price" > 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_amounts_nonneg_chk" CHECK (
    "price" >= 0 AND "deliveryFee" >= 0 AND "platformFee" >= 0
    AND "promoDiscount" >= 0 AND "buyerTotal" >= 0 AND "sellerPayout" >= 0
  ),
  ADD CONSTRAINT "Order_otp_attempts_chk" CHECK (
    "pickupOtpAttempts" BETWEEN 0 AND 5
    AND "handoverOtpAttempts" BETWEEN 0 AND 5
    AND "returnPickupOtpAttempts" BETWEEN 0 AND 5
  );

ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_amount_nonneg_chk" CHECK ("amount" >= 0),
  ADD CONSTRAINT "Subscription_dates_chk" CHECK ("expiryDate" > "startDate");

ALTER TABLE "SubscriptionRenewal"
  ADD CONSTRAINT "SubscriptionRenewal_amount_nonneg_chk" CHECK ("amount" >= 0),
  ADD CONSTRAINT "SubscriptionRenewal_dates_chk" CHECK ("expiryDate" > "startDate");

ALTER TABLE "User"
  ADD CONSTRAINT "User_lat_lng_chk" CHECK (
    ("latitude" IS NULL OR ("latitude" BETWEEN -90 AND 90))
    AND ("longitude" IS NULL OR ("longitude" BETWEEN -180 AND 180))
  );

-- 5. Immutable LedgerEntry (trigger + positive amount + RESTRICT FKs)
ALTER TABLE "LedgerEntry"
  ADD CONSTRAINT "LedgerEntry_amount_positive_chk" CHECK ("amountPaise" > 0),
  ADD CONSTRAINT "LedgerEntry_direction_chk" CHECK ("direction" IN ('DEBIT', 'CREDIT'));

CREATE OR REPLACE FUNCTION prevent_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'LedgerEntry is append-only; % is forbidden', TG_OP;
END;
$$;

CREATE TRIGGER "LedgerEntry_immutable_trg"
  BEFORE UPDATE OR DELETE ON "LedgerEntry"
  FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

-- 6. Composite indexes for hot queries
CREATE INDEX "Order_buyer_created_idx" ON "Order" ("buyerId", "createdAt" DESC);
CREATE INDEX "Order_seller_created_idx" ON "Order" ("sellerId", "createdAt" DESC);
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "Product_title_trgm_idx" ON "Product" USING gin ("title" gin_trgm_ops);
CREATE INDEX "Product_model_trgm_idx" ON "Product" USING gin ("modelName" gin_trgm_ops);
```

---

## 6. Migration Strategy Recommendation

1. **Stop auto-syncing on build:** Remove `node scripts/ensure-db.mjs` from `package.json` `"build"`. Never run `prisma db push` against staging or production.
2. **Baseline `prisma/migrations/`:**
   - Generate `0001_init` from `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` and mark applied on existing DBs via `prisma migrate resolve --applied 0001_init`.
3. **Expand → Migrate → Contract for breaking changes:**
   - **Expand:** Add nullable columns (e.g., `imei`, `*Paise`), new indexes (`CONCURRENTLY` in manual SQL if table is large), and triggers.
   - **Migrate:** Backfill in bounded batches; dual-write in app code if needed.
   - **Contract:** Add `NOT NULL` / drop legacy columns in a subsequent release after code no longer reads them.
4. **CI/CD gating:**
   - Preview deploys use an isolated branch/staging Supabase project (never prod `DATABASE_URL`).
   - Production deploys run `npx prisma migrate deploy` (using `DIRECT_URL`) in a dedicated, manual-approval or protected main-branch step *before* Vercel promotes the new build.

---

## 7. Backup & DR Runbook Draft

1. **Tier & Targets:** Upgrade Supabase to **Pro** with **Daily Backups + PITR** enabled. Target **RPO ≤ 5 min** (PITR), **RTO ≤ 30 min**.
2. **Off-site Logical Backup (belt-and-suspenders):** Daily encrypted `pg_dump --format=custom --no-owner` via `DIRECT_URL` stored in an isolated bucket/object store with 30-day retention.
3. **Storage (`trade-uploads`):** Enable bucket versioning or daily sync to secondary region/bucket; DB restore without matching Storage objects leaves broken KYC/listing photos.
4. **Incident / Restore Procedure:**
   1. Freeze writes (enable maintenance mode / pause Vercel cron & checkout).
   2. Identify last known-good timestamp `T0` (before bad deploy/wipe).
   3. In Supabase Dashboard → Database → Backups → PITR, restore to `T0` into a **new/forked project** (or in-place only after exporting post-incident forensics).
   4. Verify integrity: row counts on `User`, `Order`, `Product`, `LedgerEntry`, and `SELECT sum(CASE WHEN direction='CREDIT' THEN "amountPaise" ELSE -"amountPaise" END)` per `orderId`.
   5. Update `DATABASE_URL` / `DIRECT_URL` in Vercel (if new project), run `/api/health`, smoke-test login + catalog + order read, and re-enable writes.
5. **Drill Cadence:** Execute a full restore to a throwaway project once per quarter and log actual RTO/RPO.
