# TRADe — Prioritized Fix Backlog

Dependency-ordered across **Wave 0** (stop bleeding), **Wave 1** (Pilot Gate / Gate A), **Wave 2** (Public Launch Gate / Gate B), and **Wave 3** (30–60d post-launch). Format follows `audit/PRE_AUDIT_BRIEF.md` §5 and cross-references `audit/FOUNDATION_TICKETS.md` (`FT-01`..`FT-15`).

---

## Wave 0 — Immediate Stop-Bleeding & Infra Foundations

### T-001 — Disable destructive admin endpoints in production (`FT-01`)   [P0] [security/db] [S]
Depends on: none  
Problem: `/api/admin/clean-inventory` and `/api/admin/seed-real` ship active in production (`F-APPSEC-013`, `F-DB-001`), and `scripts/clean-for-production.ts` has no non-prod guard.  
Goal: Zero possibility of wiping live production data via HTTP or unguarded CLI script.  
Inspect first: `src/app/api/admin/clean-inventory/route.ts`, `src/app/api/admin/seed-real/route.ts`, `scripts/clean-for-production.ts`, any admin UI buttons calling them.  
Do: 1. Gate `/api/admin/clean-inventory` and `/api/admin/seed-real` behind `ALLOW_DESTRUCTIVE_ADMIN === "true"` AND `VERCEL_ENV !== "production"` (return `404` otherwise). 2. Require `OWNER` role + typed confirmation + audit log row when enabled. 3. Add `ALLOW_DESTRUCTIVE_LOCAL_CLEAN=1` + non-prod hostname check to `scripts/clean-for-production.ts`.  
Don't: Change unrelated admin routes or log secrets.  
Acceptance criteria: - [ ] `POST /api/admin/clean-inventory` and `/api/admin/seed-real` return `404` in production builds. - [ ] `scripts/clean-for-production.ts` exits non-zero on non-local DB without explicit override.  
Tests to add: Security regression test in `tests/security/security-regressions.test.ts` asserting `404` when `NODE_ENV=production`.  
Rollout & rollback: Ship flag-off first; no data migration.  
Paste-to-agent prompt: "Implement T-001 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-002 — Environments, paid hosting, versioned Prisma migrations (`FT-10`)   [P0] [infra/db] [M]
Depends on: none  
Problem: `package.json:7` runs `scripts/ensure-db.mjs` (`prisma db push`) on every Vercel build with no `prisma/migrations/`, preview deploys can mutate prod DB, and Free-tier hosting violates Vercel ToS and risks 7-day Supabase pause + 0 backups (`F-DB-002`, `F-DB-003`, `F-INFRA-001`, `F-INFRA-002`, `F-INFRA-003`).  
Goal: Isolated `local` / `staging` / `prod` environments on Vercel Pro + Supabase Pro (daily backups + PITR) with versioned, CI-gated Prisma migrations.  
Inspect first: `package.json`, `scripts/ensure-db.mjs`, `prisma/schema.prisma`, `.env.example`, `vercel.json`.  
Do: 1. Upgrade Vercel to Pro and Supabase to Pro (human/ops step) and provision separate staging DB/bucket/secrets. 2. Baseline `prisma/migrations/0001_init/` via `prisma migrate diff` and mark applied. 3. Remove `node scripts/ensure-db.mjs` from `package.json` `build` script; run `prisma migrate deploy` in a gated CI step using `DIRECT_URL`. 4. Scrub personal Gmail and hardcoded Supabase project ref from `.env.example`.  
Don't: Run `prisma db push` in staging/prod builds; point Vercel Preview env vars at prod `DATABASE_URL`.  
Acceptance criteria: - [ ] `package.json` `build` runs `prisma generate && next build` only. - [ ] `prisma/migrations/` exists and `prisma migrate status` is clean. - [ ] Preview deploys cannot reach prod DB/bucket.  
Tests to add: CI step running `prisma migrate diff` / destructive-DDL lint; verify backup restore drill per `audit/reports/runbooks/restore-from-backup.md`.  
Rollout & rollback: Baseline migration with `--applied`; rollback via Supabase PITR + `git revert`.  
Paste-to-agent prompt: "Implement T-002 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-003 — Drop reversible `passwordEnc` / `portalPinEnc` & weak password generator (`FT-08` partial)   [P0] [security/privacy] [M]
Depends on: T-002  
Problem: `User.passwordEnc` and `User.portalPinEnc` are decrypted and returned in Admin APIs/pages (`F-APPSEC-001`, `F-PRIV-002`); `generatePersonalisedPassword` has only 90 combinations, and password resets don't invalidate sessions (`F-APPSEC-010`, `F-OPS-009`).  
Goal: Passwords and Portal PINs are one-way hashed only; admins can reset (shown once) but never view credentials.  
Inspect first: `prisma/schema.prisma`, `src/app/api/admin/users/route.ts`, `src/app/api/admin/delivery-partners/route.ts`, `src/app/api/admin/super-admins/route.ts`, `src/app/api/admin/users/[id]/password/route.ts`, `src/app/api/auth/portal-pin/route.ts`, `src/backend/lib/security.ts`, `src/frontend/components/admin/PasswordRevealCell.tsx`.  
Do: 1. Remove `password` / `pin` decryption from all Admin GET APIs and SSR pages (`/admin/users/[id]`, `/admin/delivery/[id]`, `/admin/super-admins`); remove `PasswordRevealCell`. 2. Stop writing `passwordEnc` / `portalPinEnc`; drop columns via expand->contract migration. 3. Replace `generatePersonalisedPassword` with `generateSecurePassword(12)`. 4. Increment `tokenVersion` on every password/PIN reset.  
Don't: Break existing `bcrypt` `passwordHash` / `portalPinHash` logins.  
Acceptance criteria: - [ ] `grep -rn "passwordEnc\|portalPinEnc" src/` returns 0 matches. - [ ] Admin GET endpoints omit `password` and `pin`. - [ ] Password reset increments `tokenVersion`.  
Tests to add: Update `tests/security/security-regressions.test.ts` (`F-APPSEC-001`) and `tests/unit/otp-security.test.ts` (`F-APPSEC-010`).  
Rollout & rollback: Stop reading/writing `*Enc` in code first, then drop columns in next migration.  
Paste-to-agent prompt: "Implement T-003 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-004 — Stop Monthly Offer -₹526/order cash loss & fix `SellForm` fee copy   [P0] [money/economics] [S]
Depends on: none  
Problem: Monthly Offer subtracts ₹1,000 from `buyerTotal` while keeping `sellerPayout = price - 250`, causing `-₹526`/order cash loss (`F-OM-001`, `F-TS-002`, `F-ECON-001`). `SellForm.tsx:445` also misleads sellers with `-₹199 Delivery` (`F-UX-002`).  
Goal: Zero negative-margin orders under any date or price; accurate seller payout preview.  
Inspect first: `src/backend/lib/promo.ts`, `src/backend/lib/format.ts`, `src/frontend/components/SellForm.tsx`, `src/frontend/components/HeaderPromoSlider.tsx`.  
Do: 1. Disable `PROMO_MOBILE_DISCOUNT` (set to `0` or gate behind explicit `ENABLE_PROMO_SUBSIDY` + `price >= 5000` & `discount <= 10%` per founder decision). 2. Ensure `calculateOrderFees` enforces `buyerTotal - sellerPayout >= minMargin`. 3. Update `SellForm.tsx:445-448` to use `calculateOrderFees(price).sellerPayout` and label `(-₹250 Platform Fee)`.  
Don't: Hardcode fee constants in multiple files.  
Acceptance criteria: - [ ] `calculateOrderFees(price)` has `buyerTotal >= sellerPayout` for all `price >= 500` on every calendar day. - [ ] `SellForm` displays `₹9,750` receivable for a `₹10,000` listing.  
Tests to add: `tests/unit/fees-promo.test.ts` (`F-OM-001`, `F-TS-002`).  
Rollout & rollback: Immediate config/code deploy; reversible via feature flag.  
Paste-to-agent prompt: "Implement T-004 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

---

## Wave 1 — Pilot Gate (Gate A: Security, Money, Ops, IMEI & Legal Plumbing)

### T-005 — Enforce Display-mode Portal PIN server-side & add PIN lockout (`FT-09` partial)   [P0] [security/ux] [M]
Depends on: T-003  
Problem: `trade_dealer_unlocked` is never checked server-side, `portal-pin` `action: "setup"` overwrites existing PINs without checking the old PIN, `/api/catalog/search` and `/display/[slug]` leak wholesale `price` (`F-APPSEC-002`, `F-UX-001`), and Portal PIN has no brute-force lockout (`F-APPSEC-004`).  
Goal: Walk-in customers in Display mode cannot view wholesale prices or access dealer routes/APIs; 5 wrong PINs lock the account.  
Inspect first: `src/app/api/auth/portal-pin/route.ts`, `src/app/api/catalog/search/route.ts`, `src/app/display/[slug]/page.tsx`, `src/app/mobiles/page.tsx`, `src/app/product/[slug]/page.tsx`, `src/app/sell/page.tsx`, `src/app/api/orders/route.ts`, `src/app/api/seller/listings/route.ts`, `src/proxy.ts`.  
Do: 1. Sign `trade_dealer_unlocked` as an HMAC/JWT bound to `userId`, `tokenVersion`, and short TTL; clear it when entering `/` or `/display/*`. 2. Enforce `requireDealerUnlockedPage()` / `requireDealerUnlockedApi()` on `/mobiles`, `/product/[slug]`, `/sell`, `/orders/*`, `/api/orders/*`, `/api/seller/*`. 3. Omit `price` from DB select & RSC/JSON payloads on `/`, `/display/[slug]`, and `/api/catalog/search` when locked. 4. Reject `action: "setup"` (`409`) if `portalPinHash` already exists. 5. Add atomic `portalPinAttempts` + `portalPinLockedUntil` (5 tries → 429 lockout).  
Don't: Rely on client-only hiding.  
Acceptance criteria: - [ ] Un-unlocked request to `/mobiles`, `/api/orders`, or `/api/catalog/search` omits `price` or returns `403`. - [ ] `action: "setup"` returns `409` when PIN exists. - [ ] 6th wrong PIN returns `429`.  
Tests to add: `tests/integration/auth-matrix.test.ts` (`F-APPSEC-002`), `tests/security/security-regressions.test.ts` (`F-APPSEC-004`).  
Rollout & rollback: Deploy with cookie migration; existing logged-in dealers re-enter PIN once.  
Paste-to-agent prompt: "Implement T-005 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-006 — Private KYC/evidence bucket, signed URLs & direct-to-storage uploads (`FT-07`)   [P0] [security/privacy/perf] [M]
Depends on: T-002  
Problem: `trade-uploads` is `public: true`, `/api/upload/[...path]` serves files unauthenticated, EXIF is stripped from dispute evidence, and 5 MB `/api/upload` hits Vercel's 4.5 MB cap (`F-APPSEC-003`, `F-APPSEC-009`, `F-PRIV-001`, `F-TS-005`, `F-INFRA-004`, `F-PERF-005`).  
Goal: KYC and dispute evidence are private with short-lived signed URLs + access logs; uploads bypass Vercel's 4.5 MB limit via client resize + signed upload URLs.  
Inspect first: `src/backend/lib/integrations.ts`, `src/app/api/upload/route.ts`, `src/app/api/upload/[...path]/route.ts`, `src/frontend/lib/image-compress.ts`.  
Do: 1. Split storage into `public-catalog` (EXIF-stripped) and `private-kyc-evidence` (`public: false`). 2. Add endpoint issuing short-lived `createSignedUploadUrl` after auth + type/size check. 3. Extract EXIF timestamp/GPS server-side (or record server capture timestamp + SHA-256) for `evidence`/`kyc` before any public copy. 4. Serve private objects only via authenticated route issuing `<= 60s` signed URLs (`Cache-Control: no-store`) + access-log row. 5. Fail closed (`503`) in prod if Supabase Storage is unconfigured; disable unauthenticated `/api/upload/[...path]` in prod. 6. Fix `image-compress.ts` OOM fallback so >4 MB raw files are not silently uploaded.  
Don't: Leave existing KYC objects in a public bucket.  
Acceptance criteria: - [ ] Unauthenticated GET to any KYC/evidence object returns `401/403`. - [ ] 8 MB Android photo uploads cleanly without Vercel `413`. - [ ] Production never writes to local disk.  
Tests to add: `tests/security/security-regressions.test.ts` (`F-APPSEC-003`, `F-PRIV-001`, `F-APPSEC-009`).  
Rollout & rollback: Create private bucket, migrate existing KYC/evidence objects, switch read paths, then lock down old path.  
Paste-to-agent prompt: "Implement T-006 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-007 — Atomic OTP caps, Redis rate limiting, fail-closed Turnstile, Maps XSS & cookie isolation (`FT-09`)   [P0] [security] [M]
Depends on: T-002  
Problem: OTP 5-try cap is non-atomic and `return-pickup` uses `!==` (`F-APPSEC-007`), rate limiter is an in-memory `Map` (`F-APPSEC-008`, `F-INFRA-008`), Turnstile fails open in prod (`F-APPSEC-008`), `googleMapsUrl` allows `javascript:` XSS (`F-APPSEC-005`), and portal cookies cross-authenticate (`F-APPSEC-006`).  
Goal: Concurrency-safe OTPs, global serverless rate limits, fail-closed Turnstile, safe Maps URLs, and strict per-portal cookies.  
Inspect first: `src/app/api/delivery/orders/[id]/verify/route.ts`, `src/app/api/delivery/orders/[id]/return-pickup/route.ts`, `src/app/api/admin/orders/[id]/route.ts`, `src/backend/lib/rate-limit.ts`, `src/backend/lib/turnstile.ts`, `src/backend/lib/maps.ts`, `src/backend/lib/auth.ts`, `src/proxy.ts`.  
Do: 1. Atomically increment OTP attempts (`updateMany` with `lt: 5`) before checking OTP; use `verifyOtpCode` and require non-null `returnPickupOtpExpiresAt` in `return-pickup`. 2. Back `checkRateLimit` with Upstash Redis (or Postgres fallback) for login, OTP, PIN, upload-URL. 3. Fail closed (`503`) in `verifyTurnstileToken` when `NODE_ENV === "production"` and secret is missing. 4. Restrict `googleMapsUrl` to `https:` + `google.com`/`maps.app.goo.gl`/`goo.gl` in Zod & `maps.ts`. 5. Remove cross-portal cookie fallback in `getVerifiedSession` & `proxy.ts`; bind `portal` claim in JWT.  
Don't: Break legitimate `maps.app.goo.gl` short links.  
Acceptance criteria: - [ ] 10 parallel wrong OTPs record max 5 attempts and return 5× `429`. - [ ] `javascript:alert(1)//maps/dir/` returns `400`. - [ ] `ms_admin_session` rejected on dealer APIs; `ms_session` rejected on `/api/admin/*`.  
Tests to add: `tests/concurrency/concurrency.test.ts` (`F-APPSEC-007`), `tests/unit/otp-security.test.ts` (`F-APPSEC-005`, `F-APPSEC-008`), `tests/integration/auth-matrix.test.ts` (`F-APPSEC-006`).  
Rollout & rollback: Provision Upstash Redis env vars before deploy.  
Paste-to-agent prompt: "Implement T-007 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-008 — Enforced order state machine, atomic transitions & scoped `Idempotency-Key` (`FT-03`)   [P0] [integrity/db] [M]
Depends on: T-002  
Problem: Non-atomic `order.update` allows cancel-vs-pickup race & double OTP/return (`F-OM-006`, `F-DB-004`), `Idempotency-Key` is globally unique & races to 500 (`F-OM-007`, `F-DB-005`), admin can cancel `COLLECTED` orders, and Handover OTP is revealed/overwritten prematurely (`F-OM-009`).  
Goal: Every order/return transition goes through one atomic, transaction-locked `transitionOrder()` and logs an `OrderEvent`.  
Inspect first: `prisma/schema.prisma`, `src/app/api/orders/route.ts`, `src/app/api/orders/[id]/cancel/route.ts`, `src/app/api/orders/[id]/return/route.ts`, `src/app/api/orders/[id]/otp/route.ts`, `src/app/orders/[id]/page.tsx`, `src/app/api/delivery/orders/[id]/{accept,verify,return-pickup}/route.ts`, `src/app/api/admin/orders/[id]/{route,return}.ts`.  
Do: 1. Create `transitionOrder()` using `tx.order.updateMany({ where: { id, status: { in: allowedFrom } } })` checking `count === 1`, writing `OrderEvent` with `actorId`, `actorRole`, `fromStatus`, `toStatus`, `reason`. 2. Change `Order.idempotencyKey` to `@@unique([buyerId, idempotencyKey])`, catch `P2002` in `POST /api/orders` to return existing order (`200`), and add partial unique index `Order(productId) WHERE status <> 'CANCELLED'`. 3. Block admin `cancel` on `COLLECTED`/`HANDOVER_PENDING` (add `RETURN_TO_SELLER` flow). 4. Restrict Handover OTP reveal to `COLLECTED`/`HANDOVER_PENDING`, stop overwriting valid `handoverOtpEnc` at pickup, and remove DB writes from `GET /orders/[id]`.  
Don't: Rename existing `OrderStatus` enum values without migration.  
Acceptance criteria: - [ ] Concurrent `cancel` + `verify(PICKUP)` never leaves `Order` `CANCELLED` with `Product` `PUBLISHED` after pickup. - [ ] Concurrent identical `Idempotency-Key` returns `201` + `200` with same order. - [ ] Admin cancel on `COLLECTED` returns `409`.  
Tests to add: `tests/unit/state-machine.test.ts` (`F-OM-009`), `tests/concurrency/concurrency.test.ts` (`F-OM-006`, `F-OM-007`).  
Rollout & rollback: Expand unique index migration, deploy code, drop old global index.  
Paste-to-agent prompt: "Implement T-008 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-009 — Fix `paymentStatus` on handover, Rider COD custody ledger, `BIGINT` paise ledger & Reports (`FT-04`, `FT-05`)   [P0] [money/ops] [L]
Depends on: T-008  
Problem: Rider handover leaves `paymentStatus = "PENDING"` (`F-OM-003`, `F-OPS-001`), zero rider COD custody/cap exists (`F-OM-003`), `LedgerEntry` is mutable/unbalanced and never reversed on cancel (`F-OM-008`, `F-DB-006`), money columns mix rupees & paise (`F-DB-008`), and `AdminReportsPage` math is wrong (`F-OM-002`, `F-ECON-002`).  
Goal: Balanced, immutable `BIGINT` paise double-entry ledger, accurate COD custody per rider with cap, and truthful `/admin/reports`.  
Inspect first: `prisma/schema.prisma`, `src/app/api/delivery/orders/[id]/verify/route.ts`, `src/app/api/orders/route.ts`, `src/app/api/orders/[id]/cancel/route.ts`, `src/app/api/admin/orders/[id]/route.ts`, `src/app/admin/reports/page.tsx`.  
Do: 1. Set `paymentStatus: "COLLECTED"` in `delivery/orders/[id]/verify` on `HANDOVER`. 2. Add `ledger_accounts`, `ledger_transactions`, `ledger_lines` (`BIGINT` paise, `BEFORE UPDATE OR DELETE` immutability trigger, `RESTRICT` FKs, deferred `SUM(DEBIT) = SUM(CREDIT)` check). 3. Post balanced entries on `COMPLETED` and reversing entries on `CANCELLED`. 4. Add `rider_cash_settlements` + rider cash-in-hand cap (`₹50,000` configurable) blocking `assign_pickup` when exceeded; add EOD deposit action in admin. 5. Rebuild `AdminReportsPage` from settled `COMPLETED` (`returnStatus = 'NONE'`) ledger lines, fixing `deliveryFee * 2` and `40/20/20/20` rounding.  
Don't: Use floats or `onDelete: SetNull` on ledger FKs.  
Acceptance criteria: - [ ] Rider handover sets `paymentStatus === "COLLECTED"` and increments rider cash-in-hand. - [ ] `SUM(DEBIT) === SUM(CREDIT)` holds on every order, cancel, and promo. - [ ] `UPDATE`/`DELETE` on ledger raises SQL error.  
Tests to add: `tests/unit/state-machine.test.ts` (`F-OM-003`, `F-OM-008`), ledger reconciliation & rider cap tests.  
Rollout & rollback: Expand `BIGINT` paise tables -> dual-write/backfill -> switch reports -> contract.  
Paste-to-agent prompt: "Implement T-009 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-010 — Seller payout 7-day hold/clawback, complete Return lifecycle & Rider Returns tab (`FT-06`)   [P0] [money/ops] [M]
Depends on: T-009  
Problem: Zero seller payout table/hold/clawback exists (`F-OM-004`), `ReturnStatus` strands at `PICKED_UP` (`F-OM-005`, `F-TS-004`), and rider dashboard hides assigned return pickups under `Delivered` (`F-OPS-002`).  
Goal: Seller payouts held 7 days post-handover, full return completion (`PICKED_UP -> COMPLETED`) with refund/clawback, and visible `Returns` tab for riders.  
Inspect first: `prisma/schema.prisma`, `src/app/api/admin/orders/[id]/return/route.ts`, `src/app/api/delivery/orders/[id]/return-pickup/route.ts`, `src/app/delivery/page.tsx`, `src/frontend/components/delivery/DeliveryDashboardClient.tsx`.  
Do: 1. Add `seller_payouts` table (`HELD -> READY -> PROCESSING -> PAID | CLAWED_BACK`, `hold_until = handoverVerifiedAt + 7d`). 2. Add `POST /api/admin/orders/[id]/return/complete` transitioning `PICKED_UP -> COMPLETED` (or `REJECTED`), posting buyer refund + seller clawback ledger lines, and updating `Product.status`. 3. Surface `returnStatus === "PICKUP_ASSIGNED"` in a dedicated `Returns` tab + badge in `DeliveryDashboardClient.tsx`. 4. Add seller statement view in `/account`.  
Don't: Auto-disburse payouts without admin batch approval in v1.  
Acceptance criteria: - [ ] `seller_payouts` cannot become `READY` before 7 days or while return is open. - [ ] Return reaches `COMPLETED` with balanced refund + clawback. - [ ] Assigned return pickup appears in Rider `Returns` tab.  
Tests to add: `tests/unit/state-machine.test.ts` (`F-OM-005`), E2E return lifecycle test.  
Rollout & rollback: Additive tables + route; reversible without dropping data.  
Paste-to-agent prompt: "Implement T-010 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-011 — IMEI capture, blacklist check & device-lock/inspection gate (`FT-02`)   [P0] [trust-safety/ops] [L]
Depends on: T-002, T-008  
Problem: Zero IMEI capture/uniqueness/blacklist check (mandatory under *Telecom Cyber Security Amendment Rules, 2025*, `F-TS-001`, `F-DB-009`), `modelName` deduplication blocks honest multi-unit listings (`F-TS-007`), and riders perform zero lock/condition checks at pickup (`F-TS-003`, `F-OPS-003`).  
Goal: Every phone has a validated, unique, blacklist-checked IMEI and passes lock/condition checks at pickup.  
Inspect first: `prisma/schema.prisma`, `src/backend/lib/listing-validation.ts`, `src/app/api/seller/listings/route.ts`, `src/app/api/delivery/orders/[id]/verify/route.ts`, `src/frontend/components/delivery/DeliveryOtpForm.tsx`.  
Do: 1. Add `imeiEncrypted`, `imeiHash` (partial unique index on active statuses), `imeiLast4`, `imeiCheckStatus`, `ImeiCheckLog`, and `ImeiChecker` adapter (manual CEIR receipt upload / mock for pilot; ICDR API for public). 2. Require 15-digit Luhn IMEI + `*#06#` photo + lock-free attestation in `/sell`; replace `modelName` uniqueness with `imeiHash`. 3. Require 4-point lock/condition checklist (iCloud/FRP/MDM/EMI off, power-on, screen match, IMEI last-4) + live pickup photo in `DeliveryOtpForm` before `PICKUP` OTP submits.  
Don't: Log raw 15-digit IMEIs in plaintext application logs.  
Acceptance criteria: - [ ] Invalid Luhn, duplicate active IMEI, or blacklisted IMEI cannot publish. - [ ] Two sellers can list `"iPhone 13"` with distinct IMEIs. - [ ] Pickup verification rejects requests missing checklist/photo/IMEI match.  
Tests to add: `tests/unit/fees-promo.test.ts` (`F-TS-001`), integration & E2E pickup-gate tests.  
Rollout & rollback: Pilot mode with manual CEIR check receipt + admin approval; swap adapter for public launch.  
Paste-to-agent prompt: "Implement T-011 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-012 — Legal pages, unbundled DPDP consent & `consent_logs` (`FT-12`)   [P0] [privacy/legal] [M]
Depends on: T-002 (plus Counsel document sign-off)  
Problem: `/privacy` and `/terms` 404 while `/login` cites them (`F-UX-009`), `/welcome` silently sets `acceptedTermsAt` with no notice (`F-PRIV-003`), and riders/admins have no consent or 18+ gate (`F-PRIV-008`).  
Goal: Counsel-reviewed legal pages and provable, versioned, unbundled consent for dealers and riders.  
Inspect first: `src/app/login/page.tsx`, `src/frontend/components/WelcomeGate.tsx`, `src/app/api/auth/accept-welcome/route.ts`, `prisma/schema.prisma`.  
Do: 1. Publish `/privacy`, `/terms`, `/policies/returns`, `/policies/imei` (using counsel-approved text) and link from `/login`, `/admin/login`, `/delivery/login`, and footer. 2. Add `consent_logs(user_id, doc_type, doc_version, doc_sha256, accepted_at, ip_address, user_agent)`. 3. Update `WelcomeGate` and rider onboarding with itemized DPDP s.5 notice, unbundled checkboxes (ToS vs Privacy), 18+ confirmation, and Grievance Officer contact.  
Don't: Publish unreviewed draft legal text as final without counsel sign-off.  
Acceptance criteria: - [ ] `/privacy` and `/terms` return `200` and are linked on all login screens. - [ ] `/welcome` blocks submission without explicit unchecked opt-in + 18+ box. - [ ] `consent_logs` row created per accepted document version.  
Tests to add: E2E consent gate test & `consent_logs` integration test.  
Rollout & rollback: Reset `acceptedTermsAt` if counsel requires re-consent for existing pilot users.  
Paste-to-agent prompt: "Implement T-012 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-013 — Enable default-deny Supabase Postgres RLS on all tables   [P0] [db/security] [S]
Depends on: T-002  
Problem: All 12 `public` tables have RLS disabled (`F-DB-007`), leaving PostgREST wide open if an `anon` key is ever exposed.  
Goal: Default-deny RLS enabled on every table in `public` while Prisma's server connection continues working.  
Inspect first: `prisma/schema.prisma`, `audit/reports/database.md` §5 DDL Draft #1.  
Do: 1. Create a SQL migration running `ALTER TABLE "..." ENABLE ROW LEVEL SECURITY;` on all tables (and any new tables from Wave 1). 2. Add zero `anon`/`authenticated` permissive policies (default-deny).  
Don't: Expose `NEXT_PUBLIC_SUPABASE_ANON_KEY` in client code.  
Acceptance criteria: - [ ] Every table in `public` has `relrowsecurity = true`. - [ ] PostgREST `anon` requests return empty/401/403 while app flows pass.  
Tests to add: Migration verification SQL check in CI.  
Rollout & rollback: Additive migration; rollback via `DISABLE ROW LEVEL SECURITY` if needed (not recommended).  
Paste-to-agent prompt: "Implement T-013 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-014 — Rewards anti-abuse & Rider KYC/agreement onboarding   [P0] [trust-safety/ops] [S]
Depends on: T-003, T-011  
Problem: `/rewards` counts returned/low-value/wash-traded orders toward the 100-buy Tablet (`F-TS-002`, `F-ECON-004`), and rider onboarding lacks DL/RC/police-check/emergency-contact/agreement while collecting `bloodGroup` (`F-OPS-009`).  
Goal: Wash-trading cannot unlock rewards; riders are vetted and contracted before activation.  
Inspect first: `src/app/rewards/page.tsx`, `src/frontend/components/admin/DeliveryPartnerManager.tsx`, `src/app/api/admin/delivery-partners/route.ts`.  
Do: 1. Filter `/rewards` query to `status = 'COMPLETED' AND returnStatus = 'NONE'`, `price >= 3000` (or founder threshold), distinct `imeiHash`, and max 3 orders per `sellerId`. 2. Replace `bloodGroup` in rider onboarding with `emergencyContactName` + `emergencyContactPhone`; add DL/ID/RC, police-verification status, and rider agreement acceptance before `isActive = true`.  
Don't: Break existing reward progress display for legitimate orders.  
Acceptance criteria: - [ ] Returned or `< ₹3,000` orders do not increment `/rewards` count. - [ ] Rider cannot be activated without KYC docs, emergency contact, and agreement.  
Tests to add: Unit/integration tests for `/rewards` eligibility query and rider activation validation.  
Rollout & rollback: Feature-flag or direct deploy with rider data backfill.  
Paste-to-agent prompt: "Implement T-014 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

---

## Wave 2 — Public Launch Gate (Gate B: Hardening, Observability, Ops, Perf & Compliance)

### T-015 — Admin MFA, granular roles, immutable `AdminAuditLog` & confirmation dialogs (`FT-08`)   [P1] [security/ux] [M]
Depends on: T-003, T-007  
Problem: Admins share 2 coarse tiers with zero MFA, zero audit log (`F-DB-014`, `F-PRIV-007`), and 1-click destructive actions (`F-UX-011`).  
Goal: Mandatory MFA for admins, least-privilege roles, immutable audit log, and explicit confirmation modals.  
Inspect first: `src/backend/lib/auth.ts`, `src/app/admin/**`, `src/frontend/components/admin/AdminOrderActions.tsx`, `src/frontend/components/admin/AdminReturnReviewCard.tsx`.  
Do: 1. Add TOTP MFA enrollment + verification gate for all `OWNER`/`SUPER_ADMIN` sessions + recovery codes. 2. Add granular roles (`owner`, `ops`, `support`, `finance`, `kyc-reviewer`) enforced server-side. 3. Add append-only `AdminAuditLog` for all admin mutations & KYC views. 4. Add confirmation modals + mandatory reason codes to `AdminOrderActions` and `AdminReturnReviewCard`.  
Don't: Allow `support` role to open `/admin/reports` or KYC endpoints.  
Acceptance criteria: - [ ] Admin without MFA cannot reach any `/admin` or `/api/admin` route. - [ ] Every admin mutation writes an `AdminAuditLog` row.  
Tests to add: Auth-matrix role tests + MFA enforcement test.  
Rollout & rollback: Roll out MFA enrollment banner first, then enforce.  
Paste-to-agent prompt: "Implement T-015 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-016 — Observability baseline & full CI/CD quality gates (`FT-11`)   [P1] [infra/qa] [S]
Depends on: T-002  
Problem: Zero error tracking, structured logging, uptime/cron alerting (`F-INFRA-005`, `F-INFRA-007`), and CI skips `tsc`, `next build`, tests, `gitleaks`, and `npm audit` (`F-INFRA-006`).  
Goal: Production errors, stuck orders, and cron failures alert founders within minutes; PRs cannot merge broken builds or failing tests.  
Inspect first: `.github/workflows/ci.yml`, `cloudflare/keepalive/src/index.ts`, `src/app/api/health/route.ts`, `package.json`.  
Do: 1. Integrate `@sentry/nextjs` (server + client) with release tags and PII/OTP/PIN scrubbing. 2. Add structured JSON logger with `requestId`. 3. Configure uptime monitor on `/api/health` + dead-man switch on `/api/cron/subscriptions` (throw in CF Worker if `CRON_SECRET` empty). 4. Ensure `.github/workflows/ci.yml` gates on `tsc --noEmit`, `next build`, unit/integration/security/concurrency tests, `gitleaks`, and `npm audit --audit-level=high`.  
Don't: Log raw OTPs, PINs, or `Authorization` headers to Sentry.  
Acceptance criteria: - [ ] Forced error appears in Sentry within 1 min with zero PII. - [ ] Missing `CRON_SECRET` throws in Worker; PR with TS error is blocked by CI.  
Tests to add: Smoke check + CI workflow verification.  
Rollout & rollback: Add Sentry DSN env vars, deploy.  
Paste-to-agent prompt: "Implement T-016 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-017 — Rider Web Push, WhatsApp/DLT-SMS alerts, reassign custody & `/admin/ops` SLA board (`FT-13`, `FT-14`)   [P1] [ops/perf] [L]
Depends on: T-008, T-010  
Problem: `DeliveryShell` lacks `<NotificationBell />`, 8s polling dies in background, `AudioContext` fails autoplay (`F-OPS-004`, `F-PERF-004`, `F-UX-004`), `reassign_delivery` sends no alerts or custody OTP (`F-OPS-006`), offline riders can be assigned, and `/admin/tracking` has no SLA queue (`F-OPS-007`).  
Goal: Riders never miss assignments or cancellations; ops sees every stuck order and dispute in one queue.  
Inspect first: `src/frontend/components/delivery/DeliveryShell.tsx`, `src/frontend/components/NotificationBell.tsx`, `src/frontend/lib/sound.ts`, `src/app/api/admin/orders/[id]/route.ts`, `src/app/admin/tracking/page.tsx`.  
Do: 1. Mount `NotificationBell` in `DeliveryShell`, add explicit "Enable Sound & Alerts" gesture unlock + `navigator.vibrate`, and replace 8s polling with Supabase Realtime + Web Push (VAPID Service Worker). 2. Wire WhatsApp Business / TRAI-DLT SMS OTP & assignment alerts. 3. Require `reason`, notify both riders, and require Custody Handover OTP on `reassign_delivery` for `COLLECTED`/`HANDOVER_PENDING`. 4. Block offline rider assignment by default (allow explicit override) and build `/admin/ops` SLA Kanban + Dispute queue (`FT-14`).  
Don't: Send unapproved SMS templates in India (TRAI DLT required).  
Acceptance criteria: - [ ] Android Chrome receives Web Push when `/delivery` is backgrounded. - [ ] Reassigning `COLLECTED` order notifies both riders and requires custody OTP. - [ ] Stuck orders > SLA highlight in `/admin/ops`.  
Tests to add: Integration tests for `reassign_delivery` and offline-rider guard; manual Android Chrome push test.  
Rollout & rollback: Ship `NotificationBell` + Web Push first; enable DLT SMS/WhatsApp once templates are approved.  
Paste-to-agent prompt: "Implement T-017 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-018 — GST/TCS invoicing, RBI PA split-settlement readiness, & DPDP rights/retention (`FT-04`, `FT-12`)   [P1] [compliance/money] [L]
Depends on: T-009, T-012 (plus CA/Counsel sign-offs)  
Problem: Missing GST/TCS/SAC invoice lines (`F-OM-010`, `F-ECON-003`), online payment PA split-settlement unreadiness (`F-OM-011`), optional/unverified dealer KYC with potential unmasked Aadhaar (`F-TS-006`, `F-PRIV-004`), and missing DPDP export/erasure/retention cron (`F-PRIV-005`, `F-PRIV-006`).  
Goal: Tax-compliant invoicing & GSTR-8 export, safe online payment architecture, verified dealer KYC, and automated DPDP compliance.  
Inspect first: `prisma/schema.prisma`, `src/app/api/admin/users/route.ts`, `src/frontend/components/admin/AdminCreateUserForm.tsx`, `src/app/api/cron/subscriptions/route.ts`.  
Do: 1. Add `tax_invoices` (`taxablePaise`, `cgstPaise`, `sgstPaise`, `igstPaise`, `tcsPaise`, `sacCode`, sequential FY number) + GSTR-8 CSV export; enforce intra-state-only orders for Notification 34/2023 Enrolment-Number sellers. 2. Add `PaymentTransaction` + Razorpay Route split-settlement adapter (keep disabled until PA KYC complete). 3. Require valid GSTIN/PAN/Enrolment + shop photos on dealer creation; reject 12-digit unmasked Aadhaar in `idProof`. 4. Add `GET /api/account/export`, erasure/anonymisation workflow (retaining tax ledger), and `/api/cron/retention` (90d IP purge).  
Don't: Pool online payments in TRADe's operating account; store unmasked Aadhaar.  
Acceptance criteria: - [ ] Unmasked 12-digit Aadhaar rejected in `idProof`. - [ ] Cross-state order blocked for Enrolment-Number-only sellers. - [ ] `/api/cron/retention` redacts `OtpVerification.ipAddress` > 90d.  
Tests to add: Unit/integration tests for GST/TCS invoice math, intra-state geo-fence, Aadhaar rejection, and retention cron.  
Rollout & rollback: Deploy schema & DPDP endpoints first; enable tax rates & Razorpay Route after CA/PA sign-off.  
Paste-to-agent prompt: "Implement T-018 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-019 — Catalog SQL aggregation, `pg_trgm` search indexes, 400px thumbnails & bounded queries   [P1] [perf/db] [M]
Depends on: T-002  
Problem: `getCachedStockSummary` loads all `PUBLISHED` rows into JS (breaks >2 MB cache at ~15k listings, `F-PERF-001`), catalog search uses unindexed `ILIKE '%q%'` (`F-PERF-002`, `F-DB-012`), `images: { unoptimized: true }` sends 1280px photos in grids (`F-PERF-003`), and `/delivery` & `/api/orders` have unbounded `findMany` (`F-PERF-006`).  
Goal: Sub-300 ms catalog search at 50k listings and fast 4G page loads.  
Inspect first: `src/backend/lib/catalog.ts`, `src/app/api/catalog/search/route.ts`, `next.config.ts`, `src/frontend/components/ProductCard.tsx`, `src/app/admin/page.tsx`, `src/app/delivery/page.tsx`, `src/app/api/orders/route.ts`.  
Do: 1. Rewrite `getCachedStockSummary` to SQL `GROUP BY` / `COUNT(*) FILTER`. 2. Add `pg_trgm` GIN indexes on `Product(title, modelName)` + composite `Order` indexes; require `q.length >= 2` and `Cache-Control` on `/api/catalog/search`; switch catalog to cursor pagination. 3. Enable 400px thumbnails via `next/image` or Supabase Image Transformations in `ProductCard`. 4. Replace `subscription.findMany` on `/admin` with `count()`, and add `take: 50` + pagination to `/delivery` & `GET /api/orders`.  
Don't: Break existing filter query params on `/mobiles`.  
Acceptance criteria: - [ ] `EXPLAIN ANALYZE` on 50k seeded products uses GIN index and p95 < 300 ms in `k6`. - [ ] `ProductCard` grid images ≤ 35 KB/image.  
Tests to add: Run `audit/reports/perf/01-dealer-browse-search.js` and `04-admin-dashboard.js` against seeded local DB.  
Rollout & rollback: Create `pg_trgm` indexes in migration, then deploy query changes.  
Paste-to-agent prompt: "Implement T-019 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-020 — Error/offline UX, 3-step `/sell` wizard, WCAG fixes, camera ref fix & `data-testid` hooks   [P1] [frontend/ux] [M]
Depends on: T-011  
Problem: Zero `error.tsx`/`not-found.tsx`/offline banner (`F-UX-003`), 16-field `/sell` loses drafts & uses text URL for `billingPhoto` (`F-UX-005`), `SlideToConfirm` & modals fail WCAG A (`F-UX-006`), `CameraSelfieCapture` has a 50ms `setTimeout` race (`F-UX-007`), expired-sub banner is a dead end (`F-UX-008`), and E2E needs `data-testid` hooks (`qa-plan.md` §5).  
Goal: Resilient mobile UX on patchy 4G, WCAG 2.2 A/AA compliance on critical flows, and full Playwright E2E stability.  
Inspect first: `src/app/layout.tsx`, `src/frontend/components/SellForm.tsx`, `src/frontend/components/delivery/SlideToConfirm.tsx`, `src/frontend/components/delivery/DeliveryAcceptSheet.tsx`, `src/frontend/components/PortalSwitchButton.tsx`, `src/frontend/components/admin/CameraSelfieCapture.tsx`, `src/app/account/page.tsx`, `audit/reports/qa-plan.md` §5.  
Do: 1. Add `src/app/error.tsx`, `src/app/not-found.tsx`, route `loading.tsx` skeletons, and an offline banner. 2. Split `SellForm` into a 3-step wizard with `localStorage` draft autosave and file upload for `billingPhoto`. 3. Add `onKeyDown` to `SlideToConfirm`, `role="dialog" aria-modal="true"` + Escape to modals, and fix `text-zinc-400` contrast & <44px touch targets (`F-UX-010`). 4. Fix `CameraSelfieCapture` `srcObject` attachment via `useEffect`/ref + `OverconstrainedError` fallback; disable gallery bypass on `liveOnly` captures (`F-OPS-005`). 5. Add WhatsApp/call/renewal CTA on `/account?expired=1`. 6. Add all `data-testid` attributes listed in `qa-plan.md` §5.  
Don't: Remove `calculateOrderFees` preview from `/sell`.  
Acceptance criteria: - [ ] All 7 Playwright E2E journeys in `tests/e2e/trade.e2e.mjs` pass. - [ ] Keyboard-only user can accept pickup via `SlideToConfirm`.  
Tests to add: Un-skip/enable full `tests/e2e/trade.e2e.mjs` and keyboard/offline Playwright checks.  
Rollout & rollback: Standard UI release; no DB changes.  
Paste-to-agent prompt: "Implement T-020 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

---

## Wave 3 — Post-Launch Hardening & Scale (30–60 Days)

### T-021 — CSP/HSTS headers, generic login errors, gate `/api/openapi.json` & custom email domain   [P2] [security/infra] [S]
Depends on: T-016  
Problem: Missing CSP & HSTS (`F-APPSEC-011`, `F-INFRA-009`), login leaks account role/status (`F-APPSEC-012`), `/api/openapi.json` is public (`F-APPSEC-014`), and `@gmail.com` `SMTP_FROM` fails SPF/DMARC (`F-INFRA-009`).  
Goal: Hardened HTTP headers, reduced recon surface, and deliverable transactional email.  
Inspect first: `next.config.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/openapi.json/route.ts`, `.env.example`.  
Do: 1. Add `Strict-Transport-Security` and `Content-Security-Policy` (allowlisting OSM tiles, Supabase, Turnstile) in `next.config.ts`. 2. Gate `/api/openapi.json` behind `requireAdminApi()` or non-prod. 3. Return generic auth error on wrong-portal logins. 4. Configure `mail.<domain>` SPF/DKIM/DMARC and publish `public/.well-known/security.txt`.  
Don't: Break Leaflet map tiles or Turnstile widget with overly strict CSP.  
Acceptance criteria: - [ ] `curl -I /` includes HSTS & CSP; `/api/openapi.json` returns `401/404` unauthenticated in prod.  
Tests to add: `tests/security/security-regressions.test.ts` (`F-APPSEC-011`, `F-APPSEC-014`).  
Rollout & rollback: Deploy CSP in `Report-Only` for 48h, then enforce.  
Paste-to-agent prompt: "Implement T-021 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-022 — `TIMESTAMPTZ`, DB `CHECK`s/enums, subscription renewal idempotency & listing edit guard (`FT-15`)   [P2] [db/money] [M]
Depends on: T-009  
Problem: Timestamps lack time zone (`F-DB-010`), DB lacks `CHECK`/enum constraints (`F-DB-011`), `computeRenewalDates` overlaps windows & lacks idempotency (`F-OM-014`), admin can edit `RESERVED`/`SOLD` product prices (`F-OM-013`), `price` lacks upper bound (`F-OM-012`), and `pgbouncer=true` isn't validated (`F-DB-013`).  
Goal: Strict DB-level data integrity and idempotent, non-overlapping subscription renewals.  
Inspect first: `prisma/schema.prisma`, `src/backend/lib/subscription.ts`, `src/app/api/admin/users/[id]/subscription/route.ts`, `src/app/api/admin/listings/[id]/route.ts`, `src/backend/lib/listing-validation.ts`, `src/backend/lib/prisma.ts`.  
Do: 1. Migrate `DateTime` columns to `@db.Timestamptz(3)` and add `CHECK` constraints/enums from `database.md` §5. 2. Set renewal `startDate = max(now, currentExpiry)`, add `idempotencyKey` + mandatory reason for `amount != SUBSCRIPTION_PRICE`. 3. Block `PATCH /api/admin/listings/[id]` when `status IN ('RESERVED','SOLD')` (`409`). 4. Add sane upper bound (`<= 500000`) in `listingSchema.price`. 5. Validate `pgbouncer=true` on prod `DATABASE_URL` at startup.  
Don't: Break existing `SubscriptionRenewal` history rows.  
Acceptance criteria: - [ ] Negative prices/dates fail at DB level (`23514`). - [ ] Double-submit subscription renewal is idempotent. - [ ] Editing `SOLD` listing returns `409`.  
Tests to add: `tests/unit/subscription-time.test.ts` (`F-OM-014`), `tests/unit/fees-promo.test.ts` (`F-OM-012`).  
Rollout & rollback: Run migration in staging first; verify `USING col AT TIME ZONE 'UTC'`.  
Paste-to-agent prompt: "Implement T-022 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-023 — Hindi localization (`next-intl`), funnel analytics, PWA offline rider shell & completed-order masking   [P2] [ux/ops/perf] [L]
Depends on: T-017, T-020  
Problem: Zero i18n for Hindi/regional users (`F-UX-012`), zero funnel analytics (`F-UX-013`, `F-ECON-005`), no offline rider shell (`F-PERF-007`), rider dashboard OTP shortcut risks wrong-order entry (`F-OPS-008`), and completed orders expose dealer phones forever (`F-OPS-010`).  
Goal: Regional-language readiness, measurable pilot funnel, offline-tolerant rider app, and reduced poaching.  
Inspect first: `src/app/layout.tsx`, `src/app/delivery/page.tsx`, `src/frontend/components/delivery/DeliveryDashboardClient.tsx`, `src/app/api/orders/route.ts`.  
Do: 1. Add `next-intl` with `en` + `hi` dictionaries (rider & core dealer flows) and Noto Sans Devanagari fallback. 2. Implement privacy-safe `trackEvent()` schema (`frontend-ux.md` §8) gated by DPDP consent. 3. Add minimal PWA `manifest.json` + Service Worker caching `/_next/static/*` and `/delivery/*` shell. 4. Remove blind `firstOtpOrder` link on rider dashboard, add Ops/SOS `tel:` button, mask dealer phone/address on `COMPLETED` orders >24h old, and generate Pickup OTP on `assign_pickup`.  
Don't: Send PII (phone, IMEI, name, IP) in analytics events.  
Acceptance criteria: - [ ] Locale `hi` renders `/delivery` & `/sell` cleanly at 360px. - [ ] `COMPLETED` orders >24h old return `null` phones to riders.  
Tests to add: Playwright locale + offline shell test; API test for >24h phone masking.  
Rollout & rollback: Feature-flag locale switcher & analytics.  
Paste-to-agent prompt: "Implement T-023 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."

### T-024 — Off-platform leakage filters, `ipapi.co` removal, checkout CPU ordering & Prisma 7 upgrade   [P2/P3] [trust/perf/sec] [S]
Depends on: T-011  
Problem: Listing `description` & `billingPhoto` allow off-platform phone/UPI leakage (`F-TS-007`), `/api/geocode` calls `ipapi.co` with server IP (`F-PRIV-009`), `bcrypt.compare` runs before `product.status` check (`F-PERF-008`), and `prisma` CLI has 4 high advisories (`F-APPSEC-015`).  
Goal: Reduced fee leakage, clean geocode privacy, faster checkout contention, and clean `npm audit`.  
Inspect first: `src/backend/lib/listing-validation.ts`, `src/app/api/geocode/route.ts`, `src/app/api/orders/route.ts`, `package.json`.  
Do: 1. Reject Indian mobile numbers (`[6-9]\d{9}`), `@upi`, and URLs in `Product.description` / `Order.notes`; restrict `billingPhoto` to admin/post-delivery. 2. Remove server-side `ipapi.co` call in `/api/geocode`. 3. Check `product.status === "PUBLISHED"` before `verifyPassword(portalPin, ...)` in `POST /api/orders`. 4. Upgrade `prisma` / `@prisma/client` to resolve `npm audit --omit=dev --audit-level=high` advisories.  
Don't: Break existing valid descriptions without contact info.  
Acceptance criteria: - [ ] Description with `9876543210` returns `400`. - [ ] `npm audit --omit=dev --audit-level=high` exits `0`.  
Tests to add: Validation unit tests + `02-checkout-contention.js` k6 check.  
Rollout & rollback: Standard release; test Prisma major upgrade on staging first.  
Paste-to-agent prompt: "Implement T-024 from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."
