# TRADe Launch QA Plan, Test Safety Net & 30-Scenario Manual UAT

**Author:** Senior SDET (`qa-test-engineer`)  
**Date:** 2026-12-10  
**Scope:** Test pyramid, automated safety net (`tests/**`, `scripts/smoke.*`, `.github/workflows/*.yml`), `@known-bug F-xxx` registry, `data-testid` / hook tickets, and founder/ops 30-scenario Manual UAT script.  
**Safety (G2):** All automated tests use synthetic zero-PII fixtures (`tests/fixtures/factories.ts`) and local Postgres (`scripts/local-pg.ts` / CI Postgres service). Production Supabase/Vercel URLs are explicitly blocked.

---

## 1. Test Pyramid & Coverage Targets

| Layer | Runner & Location | What It Covers | Target Coverage / SLA |
|---|---|---|---|
| **Unit** | `npx tsx --test tests/unit/*.test.ts` | Fee/COD math, Monthly Offer promo IST windows, subscription expiry at IST midnight, OTP crypto/timing-safe verify, password entropy, Maps URL sanitization, Turnstile fail-closed, state-machine invariants | **>= 90% branch** on `format.ts`, `promo.ts`, `subscription.ts`, `time.ts`, `security.ts`, `auth.ts` |
| **Integration (Auth Matrix)** | `npx tsx --test tests/integration/*.test.ts` | 7 roles (`anonymous`, `display_dealer`, `unlocked_dealer`, `expired_dealer`, `rider`, `super_admin`, `owner`) × API route map + IDOR & buyer-details lock | **>= 90% branch** on route auth guards; 0 data leaks on 401/403 |
| **Security Regression** | `npx tsx --test tests/security/*.test.ts` | AppSec/Privacy/Infra findings (`F-APPSEC-001..014`, `F-PRIV-001`, `F-INFRA-004/009`), CSP/HSTS headers, destructive endpoint prod guard | 100% of P0/P1 audit PoCs covered |
| **Concurrency** | `npx tsx --test tests/concurrency/*.test.ts` | Parallel checkout (`PUBLISHED -> RESERVED`), `Idempotency-Key` race, parallel OTP guesses, cancel-vs-pickup, double return, parallel rider assign | 0 double-bookings, 0 >5 OTP tries, 0 state-overwrite races |
| **E2E (Playwright)** | `npx tsx tests/e2e/trade.e2e.mjs` | Mobile (`360×800`) Display/Dealer/Delivery + Desktop (`1280×800`) Admin across flows (a)–(g) | 7/7 critical journeys green before public launch |
| **Load / Perf** | `k6` (`audit/reports/perf/*.js`) | Browse/search, checkout contention, rider polling, admin dashboard | Run nightly/pre-release against staging |
| **Post-Deploy Smoke** | `node scripts/smoke.mjs` / `bash scripts/smoke.sh` | Read-only `/api/health`, `/login`, `/`, auth 401 checks, cron secret check, security headers | **<= 60 s** |
| **Manual UAT** | §7 below (30 scenarios) | Real-device Android camera, sunlight readability, 2G/3G drops, physical COD & IMEI checks | 30/30 signed off before pilot/launch |

### Critical-Path List
1. Dealer login -> Display mode (`/`) -> Portal PIN unlock -> Catalog (`/mobiles`)
2. Seller listing (`/sell`) -> Admin approval -> Catalog visibility
3. Buyer checkout (`POST /api/orders` + `Idempotency-Key`) -> Admin rider assign -> Rider accept -> Pickup OTP -> Buyer details unlock -> Handover OTP + COD -> Ledger & `paymentStatus`
4. Pre-pickup cancel (`POST /api/orders/[id]/cancel`) -> Product re-published -> Ledger reversed
5. Post-handover 7-day return -> Admin approve -> Rider return pickup OTP + live photo -> Return completion & refund/clawback
6. Subscription read-time expiry (IST midnight) -> Block -> Renewal

### Flake Policy & DB Reset
- **Zero wall-clock timezone assumptions:** All date tests use `istDate()` in `tests/fixtures/factories.ts` (UTC+5:30).
- **CI Known-Bug Mode:** `QA_ALLOW_KNOWN_BUGS=1` marks `@known-bug F-xxx` tests as `TODO` so PR CI stays green while debt is visible; `.github/workflows/nightly-qa.yml` runs strict mode (fails on any unfixed `@known-bug`).
- **Retrying E2E:** Network-dependent Playwright steps use explicit `waitForURL` / `networkidle` and capture logs/traces on failure. Never mask logic bugs with retries.
- **Fast Local DB Reset:**
  ```powershell
  # Terminal 1: Start local PGlite Postgres
  npm run db:local
  # Terminal 2: Push schema & seed synthetic data
  $env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/postgres?sslmode=disable"
  $env:DIRECT_URL=$env:DATABASE_URL
  npx prisma db push --skip-generate; npm run db:seed
  # Full reset: stop local-pg, delete prisma/pgdata, restart
  ```

---

## 2. Test-Data Factories (`tests/fixtures/factories.ts`)
- `assertSafeTargetUrl(url)`: Hard-blocks production Vercel/Supabase hosts (`npypunseftqpcgfxuoxk.supabase.co`) unless `ALLOW_STAGING_E2E=1`.
- `istDate(year, month, day, h, m, s)`: Deterministic IST timestamps.
- `makeTestUser(role)` & `makeTestListingPayload()`: Zero-PII synthetic records (`90000xxxxx`, `@trade-qa.example.invalid`).

---

## 3. Running the Suite Locally (PowerShell 5.1)
```powershell
# Strict mode (proves real bugs — fails on unfixed @known-bug F-xxx)
npx tsx --test tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts tests/concurrency/*.test.ts

# CI mode (marks @known-bug F-xxx as TODO)
$env:QA_ALLOW_KNOWN_BUGS="1"; npx tsx --test tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts tests/concurrency/*.test.ts

# Smoke test & Playwright E2E (against local server on :3000)
$env:BASE_URL="http://127.0.0.1:3000"; node scripts/smoke.mjs; npx tsx tests/e2e/trade.e2e.mjs
```

---

## 4. Currently Failing `@known-bug F-xxx` Tests (Strict Run: 42 total, 19 pass, 23 fail)

| Test File | Finding ID(s) | Summary of Bug Proven |
|---|---|---|
| `tests/unit/fees-promo.test.ts` | `F-OM-001`, `F-TS-002` | Monthly Offer causes `-₹526`/order negative cashflow on ₹1,000 phone |
| `tests/unit/fees-promo.test.ts` | `F-OM-012` | `listingSchema.price` has no upper bound (INT4 paise overflow) |
| `tests/unit/fees-promo.test.ts` | `F-TS-001` | `listingSchema` lacks mandatory 15-digit IMEI field |
| `tests/unit/subscription-time.test.ts` | `F-OM-014` | `computeRenewalDates` sets `startDate = now` causing overlapping windows |
| `tests/unit/otp-security.test.ts` | `F-APPSEC-010` | `generatePersonalisedPassword` has only 90 combinations (`10..99`) |
| `tests/unit/otp-security.test.ts` | `F-APPSEC-005` | `buildGoogleMapsDirectionsUrl` passes through `javascript:` XSS URLs |
| `tests/unit/otp-security.test.ts` | `F-APPSEC-008` | `verifyTurnstileToken` fails open (`ok: true`) in prod when secret unset |
| `tests/unit/state-machine.test.ts` | `F-OM-009` | Admin cancel allows cancelling `COLLECTED` / `HANDOVER_PENDING` orders |
| `tests/unit/state-machine.test.ts` | `F-OM-005` | `ReturnStatus.COMPLETED` is unreachable in APIs |
| `tests/unit/state-machine.test.ts` | `F-OM-003` | `delivery/orders/[id]/verify` omits `paymentStatus: "COLLECTED"` |
| `tests/unit/state-machine.test.ts` | `F-OM-008` | Order cancel never writes compensating `LedgerEntry` reversals |
| `tests/integration/auth-matrix.test.ts` | `F-APPSEC-002` | `trade_dealer_unlocked` not enforced on `/api/catalog/search` & `/api/orders` |
| `tests/integration/auth-matrix.test.ts` | `F-APPSEC-006` | `getVerifiedSession` falls back across portal cookies |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-001`, `F-PRIV-002` | `passwordEnc` / `portalPinEnc` stored & decrypted in Admin APIs |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-003`, `F-PRIV-001` | `trade-uploads` bucket is `public: true`; `/api/upload/[...path]` unauthenticated |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-004` | Portal PIN verification lacks 429 lockout |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-009`, `F-INFRA-004` | `/api/upload` `MAX_BYTES` is 5 MB (> Vercel 4.5 MB limit) |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-011`, `F-INFRA-009` | `next.config.ts` missing `Content-Security-Policy` & `Strict-Transport-Security` |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-013` | `/api/admin/clean-inventory` lacks `NODE_ENV`/`VERCEL_ENV` production block |
| `tests/security/security-regressions.test.ts` | `F-APPSEC-014` | `/api/openapi.json` is publicly accessible without auth |
| `tests/concurrency/concurrency.test.ts` | `F-OM-007` | `Order.idempotencyKey` is globally `@unique` instead of `@@unique([buyerId, idempotencyKey])` |
| `tests/concurrency/concurrency.test.ts` | `F-APPSEC-007` | OTP 5-try cap is non-atomic; `return-pickup` uses non-constant-time `!==` |
| `tests/concurrency/concurrency.test.ts` | `F-OM-006` | `cancel` and `return` use non-atomic `order.update({ where: { id } })` |

*(Note: `F-APPSEC-002` portal-pin `setup` overwrite check also remains tracked in `tests/security/security-regressions.test.ts` for live E2E verification.)*

---

## 5. Ticket: Missing `data-testid` & Test Hooks Needed in `src/`

Since QA does not modify `src/`, add these `data-testid` attributes in a follow-up UI ticket to stabilize full E2E journeys `(a)–(g)`:
- `LoginForm.tsx`: `data-testid="login-identifier"`, `data-testid="login-password"`, `data-testid="login-submit"`
- `PortalSwitchButton.tsx`: `data-testid="portal-pin-input"`, `data-testid="portal-pin-submit"`, `data-testid="switch-to-display"`
- `SellForm.tsx`: `data-testid="sell-price-input"`, `data-testid="sell-imei-input"`, `data-testid="sell-submit"`
- `BuyButton.tsx`: `data-testid="buy-phone-input"`, `data-testid="buy-pin-input"`, `data-testid="buy-submit"`
- `DeliveryAcceptSheet.tsx` / `SlideToConfirm.tsx`: `data-testid="rider-accept-confirm"`
- `DeliveryOtpForm.tsx`: `data-testid="rider-otp-input"`, `data-testid="rider-otp-submit"`
- `AdminOrderActions.tsx`: `data-testid="admin-assign-rider-select"`, `data-testid="admin-assign-submit"`

---

## 6. CI Wiring Summary
- **`.github/workflows/ci.yml`:** `lint` -> `tsc --noEmit` -> unit/auth-matrix/security/concurrency tests (`QA_ALLOW_KNOWN_BUGS=1`) -> `prisma db push` (Postgres 16 service) -> `next build` -> `smoke.mjs` + Playwright `trade.e2e.mjs` -> artifact upload on failure -> Cloudflare worker build.
- **`.github/workflows/nightly-qa.yml`:** Daily 02:00 IST strict run without `QA_ALLOW_KNOWN_BUGS=1` to track open `@known-bug` debt.

---

## 7. Manual UAT Script (30 Real-Device Scenarios for Founders / Ops)

Test on a **budget Android phone (2–3 GB RAM, Chrome, 360×800)** on **throttled 3G/4G** and outdoors in **bright sunlight**.

| # | Area | Scenario | Expected Result | Pass / Fail | Notes |
|---|---|---|---|---|---|
| 1 | Onboarding | Admin creates new dealer with shop geo-pin & photos | Dealer created; no plaintext password shown after creation | | |
| 2 | Onboarding | Dealer logs in on 360×800 Android & accepts Welcome | Lands on Customer Display (`/`), Privacy & Terms links open | | |
| 3 | Display Mode | Walk-in customer browses `/` & `/display/[slug]` | Zero wholesale ₹ prices visible; Back button cannot enter `/mobiles` | | |
| 4 | Portal PIN | Dealer sets 4-digit PIN, locks, then enters wrong PIN 5× | 6th wrong attempt returns lockout (429) | | |
| 5 | Portal PIN | Customer tries `/mobiles` or `/sell` directly in URL bar | Blocked / prompted for Portal PIN | | |
| 6 | Listing | Seller creates listing on `/sell` with 3 camera photos (4+ MB each) | Client compresses <1.5 MB; upload succeeds (no 413) | | |
| 7 | Listing | Seller switches to WhatsApp mid-form & returns on low-RAM phone | Draft fields preserved; no blank reset | | |
| 8 | Listing | Seller enters invalid 14-digit IMEI or blacklisted test IMEI | Validation rejects with clear error | | |
| 9 | Listing | Seller checks payout preview on `/sell` | Shows only `-₹250 Platform Fee` (NOT `-₹199 Delivery`) | | |
| 10 | Checkout | Buyer orders phone on patchy 4G & double-taps Buy | Only 1 order created (`Idempotency-Key`); exact COD total shown | | |
| 11 | Checkout | Two buyers tap Buy on same phone simultaneously | Exactly 1 succeeds; 2nd sees "Already Reserved" | | |
| 12 | Promo Math | Place test order during Monthly Offer (1st–2nd Sun IST) | Platform margin is non-negative; ledger debits == credits | | |
| 13 | Rider Dispatch | Admin assigns online rider; rider tab is open | Rider receives alert / sound / notification bell | | |
| 14 | Rider UX | Rider accepts job in bright outdoor sunlight | `SlideToConfirm` & contrast readable; keyboard/tap fallback works | | |
| 15 | Privacy Gate | Rider views assigned order *before* Pickup OTP | Buyer shop name, phone, and address are hidden | | |
| 16 | Pickup | Rider enters wrong Pickup OTP 5 times | Order locks on 5th try; rider sees "Call Ops" button | | |
| 17 | Pickup | Rider checks device IMEI `*#06#` + iCloud/FRP off + enters valid OTP | Status -> `COLLECTED`; buyer details & Maps link unlock | | |
| 18 | Cancel Race | Buyer tries to cancel while rider is verifying Pickup OTP | Either cancel wins (`PUBLISHED`) OR pickup wins (`COLLECTED`), never both | | |
| 19 | Handover | Rider collects exact COD cash & enters Handover OTP | Status -> `COMPLETED`, `paymentStatus -> COLLECTED`, rider cash ledger updated | | |
| 20 | Rider Cash | Rider reaches daily COD cash cap & admin tries new assignment | Admin warned/blocked until rider deposits cash | | |
| 21 | Cancel | Buyer cancels order *before* pickup | Product returns to `PUBLISHED`; ledger entries reversed to net 0 | | |
| 22 | Admin Guard | Admin attempts to cancel an already `COLLECTED` order | Blocked (`409`); must use Return-to-Seller flow | | |
| 23 | Return | Buyer requests 7-day return with defect photo | `returnStatus -> REQUESTED`; admin notified | | |
| 24 | Return | Admin approves return & assigns rider | Return appears in Rider's `Returns` tab (not hidden in Delivered) | | |
| 25 | Return Camera | Rider opens live camera on Android for return condition photo | Preview loads without black screen; photo <4.5 MB uploads | | |
| 26 | Return End | Rider enters Return OTP; admin completes return | `returnStatus -> COMPLETED`; buyer refund + seller clawback recorded | | |
| 27 | Subscription | Dealer with expired subscription logs in at 00:01 IST | Blocked with clear renewal CTA & Ops WhatsApp/phone link | | |
| 28 | Rewards | Colluding pair returns an order & checks `/rewards` | Returned order is NOT counted toward 100-buy Tablet | | |
| 29 | Reports | Owner opens `/admin/reports` | Totals match settled `LedgerEntry` rows; 40/20/20/20 sums exactly | | |
| 30 | Offline / 4G | Toggle Airplane Mode mid-action on `/delivery` and `/sell` | Friendly offline/retry banner shown (no raw Next.js crash screen) | | |
