# Order, Money, Ledger & State-Machine Audit (`order-money`)

**Auditor:** Staff Engineer (Fintech / Marketplace Ledger)  
**Date:** 2026-12-10  
**Scope:** `prisma/schema.prisma`, `src/app/api/orders/**`, `src/app/api/admin/orders/**`, `src/app/api/delivery/orders/**`, `src/app/api/cron/subscriptions/**`, `src/app/api/admin/users/[id]/subscription/**`, `src/app/admin/reports/page.tsx`, `src/backend/lib/{promo,subscription,format,time,auth,listing-validation}.ts`, `src/frontend/components/BuyButton.tsx`.  
**Owned Hypotheses:** H-02, H-03, H-04, H-05, H-30, H-31, H-32, H-33, H-34, H-35.

---

## 1. Executive Summary & Hypothesis Disposition

| Severity | Count | Key Themes |
|---|---:|---|
| **P0** | 6 | Unbacked ₹526/order promo loss; broken `AdminReportsPage` revenue math; missing COD custody & `paymentStatus` update on delivery; missing seller payout/hold/clawback; stranded `PICKED_UP` returns with zero refund/ledger reversal; non-atomic state transitions & cancel-vs-pickup race. |
| **P1** | 5 | Global `idempotencyKey` collision & non-atomic check; `LedgerEntry` write-only & never reversed on cancel; illegal admin cancel after pickup & premature Handover OTP reveal; missing GST/TCS/invoice data; Razorpay/PA split-settlement unreadiness. |
| **P2** | 3 | `LedgerEntry.amountPaise` INT4 overflow risk; admin listing price edit while `RESERVED`/`SOLD`; subscription renewal overlap, `amount=0` override & lack of idempotency. |
| **P3** | 0 | — |

### Hypothesis Disposition
| ID | Verdict | Summary |
|---|---|---|
| **H-02** | **CONFIRMED** | Zero rider cash-custody ledger, daily deposit tracking, shortfall handling, or cash cap. `delivery/orders/[id]/verify` does not even set `paymentStatus = "COLLECTED"`. |
| **H-03** | **CONFIRMED** | `Order.sellerPayout` is computed at order creation, but no payout table, settlement schedule, 7-day return hold, or clawback mechanism exists. |
| **H-04** | **CONFIRMED** | No GST breakup (CGST/SGST/IGST), SAC/HSN codes, invoice series, or s.52 TCS fields on orders, fees, or subscriptions. |
| **H-05** | **CONFIRMED** | `paymentMethod` is hardcoded `"COD"`; no payment gateway, webhook idempotency, or RBI-compliant PA split-settlement model exists. |
| **H-30** | **CONFIRMED** | `idempotencyKey` is globally unique (not per-buyer) and checked non-atomically; all order/return transitions use read-then-update without `WHERE status = expected` guards. |
| **H-31** | **CONFIRMED** | No centralized state machine; admin can cancel `COLLECTED`/`HANDOVER_PENDING` orders and relist `Product` as `PUBLISHED` while rider holds device; `ReturnStatus.COMPLETED` is unreachable. |
| **H-32** | **PARTIAL / CONFIRMED** | Fees are computed server-side in integer rupees (good), but Monthly Offer promo (`₹1,000` off) creates an unallocated **₹526/order loss**, and `AdminReportsPage` miscalculates both platform and delivery fee revenue. |
| **H-33** | **REFUTED (enforcement) / PARTIAL (DB)** | `isSubscriptionActive()` computes expiry at read-time (`now < expiryDate`) in `auth.ts` and `login` (GOOD). However, `Subscription.status` in DB lags up to 12h, and `SUBSCRIPTION_DAYS = 30` (₹1,999/30d, not /yr). |
| **H-34** | **CONFIRMED** | Return lifecycle dead-ends at `PICKED_UP`; no refund, no seller clawback, no restock/write-off, no IMEI/part-swap verification. |
| **H-35** | **CONFIRMED** | Subscriptions are manual cash (`cashAdminPhone` + `cashPin`), allow `amount = 0`, lack idempotency, and create overlapping `SubscriptionRenewal` windows. |

---

## 2. Findings

### F-OM-001 — Monthly Offer Promo Creates Unfunded ₹526/Order Loss & Negative Platform Cashflow
Severity: P0 · Type: Bug / Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-32 → CONFIRMED  
Evidence: `src/backend/lib/promo.ts:3-5`, `src/backend/lib/format.ts:12-31`, `src/app/api/orders/route.ts:147-212`  
Impact: Every order placed between the 1st and 2nd Sunday (IST) of any month loses **₹526** in cash (`buyerTotal - sellerPayout`) before paying the rider. On a ₹10,000 phone: `buyerTotal = (10000 - 1000) + 99 + 125 = ₹9,224`, while `sellerPayout = 10000 - 250 = ₹9,750`.  
Failure/exploit path:
1. Buyer places order during 1st–2nd Sunday IST (`isMonthlyOfferActive() === true`).
2. `calculateOrderFees` sets `promoDiscount = 1000`, `deliveryFee = 99`, `platformFee = 125`, `buyerTotal = price - 1000 + 99 + 125`.
3. `sellerPayout` is still `price - 250` (`format.ts:21`).
4. Rider collects `₹9,224` COD, but platform owes seller `₹9,750` + rider delivery cost.
5. `LedgerEntry` records `BUYER_ORDER_TOTAL` (`9,224`), `SELLER_PAYOUT_ACCRUAL` (`9,750`), `DELIVERY_FEE` (`99`), `PLATFORM_FEE` (`125`) — **credits (`9,974`) exceed debits (`9,224`) by ₹750** (and seller fee `₹250` isn't even booked as a distinct credit), breaking double-entry balance.  
Fix (concept): Require explicit `PROMO_SUBSIDY` debit account funded from a marketing budget; cap/configure promo per order/dealer; enforce `debits == credits` in `LedgerTransaction`.  
Verify by: Unit test asserting `sum(debits) === sum(credits)` and `buyerTotal - sellerPayout >= minMarginPaise` across promo/non-promo windows.

---

### F-OM-002 — `AdminReportsPage` Ignores `LedgerEntry`, Counts Uncompleted Orders as Revenue, and Multiplies Fees Incorrectly
Severity: P0 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-32 → CONFIRMED  
Evidence: `src/app/admin/reports/page.tsx:30-84`, `src/app/admin/reports/page.tsx:219-224`  
Impact: Founders' 40/20/20/20 profit split is computed on phantom and mathematically wrong revenue:
1. Queries `order.aggregate({ where: { status: { not: "CANCELLED" } } })` (`reports/page.tsx:30-35`) instead of `COMPLETED` orders or `LedgerEntry`, counting `RECEIVED`/`PICKUP_ASSIGNED`/`COLLECTED` orders where no cash has been collected.
2. Computes `platformFeeRevenue = (orderAgg._sum.platformFee ?? 0) * 2` (`reports/page.tsx:76`). During Monthly Offer, `order.platformFee` is `125` (buyer), while seller paid `250` (`sellerPayout = price - 250`), understating seller fee by ₹125/order.
3. Ignores `promoDiscount` (`₹1,000`/order) completely, reporting profit on loss-making promo orders.
4. Displays `Del: {formatINR(o.deliveryFee * 2)}` (`reports/page.tsx:223`), doubling delivery fee in the UI (delivery fee is buyer-only).
5. Uses `Math.round(totalRevenue * 0.4)` and `Math.round(totalRevenue * 0.2) * 3` (`reports/page.tsx:80-83`), which can sum to `totalRevenue ± 1`.  
Fix (concept): Derive all financial reports from settled `LedgerLine` rows; book buyer and seller platform fees separately; deduct `PROMO_SUBSIDY` and rider costs before computing distributable profit; allocate split remainders deterministically in paise.  
Verify by: Integration test comparing `AdminReportsPage` totals against `SUM(credits - debits)` on `LedgerLine` for `COMPLETED` non-returned orders.

---

### F-OM-003 — No Rider Cash Custody Ledger & Delivery App Fails to Mark `paymentStatus = "COLLECTED"`
Severity: P0 · Type: Bug / Missing capability · Confidence: High · Pilot-OK: N  
Hypothesis: H-02 → CONFIRMED  
Evidence: `src/app/api/delivery/orders/[id]/verify/route.ts:283-299` vs `src/app/api/admin/orders/[id]/route.ts:441-457`; `prisma/schema.prisma:224`  
Impact: Direct COD cash-theft/loss exposure. When a delivery partner completes handover via `/api/delivery/orders/[id]/verify`, `status` becomes `COMPLETED` but `paymentStatus` remains `"PENDING"` forever (only the admin override sets `paymentStatus: "COLLECTED"`). Furthermore, there is no `RiderCashLedger`, no daily deposit reconciliation, no shortfall/dispute tracking, and no per-rider cash-in-hand cap.  
Failure/exploit path:
1. Rider verifies Handover OTP via `POST /api/delivery/orders/[id]/verify`.
2. `order.status` becomes `COMPLETED`; `order.paymentStatus` stays `"PENDING"`.
3. No ledger entry credits `COD_CASH_COLLECTED` to the rider's custody account.
4. Rider holds ₹15,000+ cash with no system balance, no deposit deadline, and no block on new assignments.  
Fix (concept): Set `paymentStatus = "COLLECTED"` in `delivery/orders/[id]/verify`; record `RIDER_CASH_HOLD` debit on handover and `RIDER_CASH_DEPOSIT` credit on admin-verified bank/cash settlement; enforce per-rider cash cap before `assign_pickup`.  
Verify by: Concurrency/integration test verifying `paymentStatus === "COLLECTED"` and `RiderCashLedger` balance increment on delivery handover.

---

### F-OM-004 — Zero Seller Payout Mechanism, Hold Window, or Return Clawback
Severity: P0 · Type: Missing capability · Confidence: High · Pilot-OK: N  
Hypothesis: H-03 → CONFIRMED  
Evidence: `prisma/schema.prisma:222,329-345`, `src/app/api/orders/route.ts:194-199`  
Impact: `SELLER_PAYOUT_ACCRUAL` is written when the order is *placed* (before pickup or COD collection), and no payout table, settlement workflow, 7-day checking-warranty hold, or clawback exists. Paying sellers before the 7-day return window expires leaves TRADe holding the loss if a buyer returns a defective phone.  
Fix (concept): Move `SELLER_PAYOUT_PAYABLE` accrual to `COMPLETED` (after COD collection), lock payout in `HELD` status until `handoverVerifiedAt + 7 days` (and `returnStatus IN ('NONE','REJECTED')`), then release to `SellerPayout` batch with UTR/reference.  
Verify by: Test that `SellerPayout` cannot transition to `READY` before 7 days post-handover or while `returnStatus` is open.

---

### F-OM-005 — Returns Strand at `PICKED_UP` with No Completion, Refund, Clawback, or Restock
Severity: P0 · Type: Bug / Missing capability · Confidence: High · Pilot-OK: N  
Hypothesis: H-34 → CONFIRMED, H-31 → CONFIRMED  
Evidence: `prisma/schema.prisma:51-59`, `src/app/api/admin/orders/[id]/return/route.ts:105-123`, `src/app/api/delivery/orders/[id]/return-pickup/route.ts:106-133`  
Impact: `ReturnStatus.COMPLETED` is defined in `schema.prisma:58` but has **zero** code paths reaching it. After the rider collects the returned device (`returnStatus = "PICKED_UP"`), the return is permanently stranded: no buyer refund is recorded, no seller payout is clawed back, `Product.status` stays `SOLD`, and no reversal `LedgerEntry` is created.  
Failure/exploit path:
1. Buyer requests return (`REQUESTED`) -> Admin approves (`PICKUP_ASSIGNED`) -> Rider verifies Return OTP (`PICKED_UP`).
2. Device is physically with rider/warehouse; `returnStatus` can never reach `COMPLETED`.
3. Buyer has no refund record; seller's `sellerPayout` is untouched.  
Fix (concept): Add `POST /api/admin/orders/[id]/return/complete` (transition `PICKED_UP -> COMPLETED` or `DISPUTED`) with atomic refund ledger entries, seller clawback/hold release, and `Product` status update (`ARCHIVED` or `PENDING_VERIFICATION`).  
Verify by: E2E test completing full return lifecycle and asserting balanced refund + clawback ledger lines.

---

### F-OM-006 — Non-Atomic State Transitions Allow Cancel-vs-Pickup Race & Double OTP/Return Submission
Severity: P0 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-30 → CONFIRMED, H-31 → CONFIRMED  
Evidence: `src/app/api/orders/[id]/cancel/route.ts:39-99`, `src/app/api/delivery/orders/[id]/verify/route.ts:44-177`, `src/app/api/admin/orders/[id]/route.ts:75-460`, `src/app/api/orders/[id]/return/route.ts:37-93`, `src/app/api/delivery/orders/[id]/accept/route.ts:13-65`  
Impact: Every state-transition route reads `order` first and later executes `prisma.order.update({ where: { id: order.id } })` without `status` in the `WHERE` clause. Concurrent requests race:
- **Cancel-vs-Pickup:** Buyer calls `/cancel` (`status: PICKUP_ASSIGNED`) at the same instant rider calls `/verify` (`PICKUP`). Both pass pre-checks. If `/verify` commits first (`COLLECTED`) and `/cancel` commits second (`CANCELLED`), the order is `CANCELLED` and `Product` is relisted `PUBLISHED` while the rider has the physical phone.
- **Double OTP submit:** Two concurrent `verify_pickup` calls both pass `status === "PICKUP_VERIFICATION_PENDING"`, write duplicate `OtpVerification` rows, and `delivery/verify` generates two different `handoverOtpEnc` values.
- **Double return / concurrent rider assign:** Two concurrent `POST /return` or `assign_pickup` calls overwrite each other and emit duplicate notifications/events.  
Fix (concept): Replace `order.update({ where: { id } })` with `tx.order.updateMany({ where: { id, status: { in: allowedFrom } }, data: ... })` inside `tx` and abort with `409 Conflict` if `count !== 1`.  
Verify by: Concurrency test firing parallel `cancel` + `verify(PICKUP)` and parallel `verify(HANDOVER)` requests, asserting exactly one succeeds.

---

### F-OM-007 — `Idempotency-Key` Is Globally Unique (Cross-Buyer DoS) & Checked Non-Atomically
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-30 → CONFIRMED  
Evidence: `prisma/schema.prisma:204`, `src/app/api/orders/route.ts:79-90`, `src/frontend/components/BuyButton.tsx:60-63`  
Impact:
1. `idempotencyKey` has `@unique` globally (`schema.prisma:204`), not `@@unique([buyerId, idempotencyKey])`. Buyer B sending the same key as Buyer A fails `findFirst({ where: { idempotencyKey, buyerId } })` and hits a Prisma `P2002` 500 error.
2. Two concurrent requests from the same buyer with the same key both pass `findFirst` before either commits; the second hits `NOT_AVAILABLE` (409) or `P2002` (500) instead of returning the idempotent `200` order response.
3. `BuyButton.tsx:61-63` clears `idempotencyKeyRef` on any 4xx, though for 409 `NOT_AVAILABLE` that is acceptable.  
Fix (concept): Change schema to `@@unique([buyerId, idempotencyKey])` (or dedicated `IdempotencyRecord` table with request-hash check) and catch `P2002` inside `POST /api/orders` to fetch and return the existing order (`200`).  
Verify by: Parallel `POST /api/orders` test with identical `Idempotency-Key` returning one `201` and one `200` with the same `order.id`.

---

### F-OM-008 — `LedgerEntry` Is Write-Only & Never Reversed on Cancellation
Severity: P1 · Type: Bug / Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-31 → CONFIRMED, H-32 → CONFIRMED  
Evidence: `src/app/api/orders/route.ts:184-213`, `src/app/api/orders/[id]/cancel/route.ts:77-99`, `src/app/api/admin/orders/[id]/route.ts:531-552`  
Impact: Four `LedgerEntry` rows are created at order placement, and **never** read anywhere (except `clean-inventory` deleting all). When an order is cancelled (by buyer or admin), **zero** reversal entries are written, leaving permanent phantom debits/credits in `LedgerEntry`.  
Fix (concept): Record `ORDER_RESERVATION` or accrue fees only on `COMPLETED` (handover); for any pre-settlement ledger entries, write compensating reversal entries on `CANCELLED` in the same transaction.  
Verify by: Test placing and cancelling an order, asserting net ledger balance for the order is `0`.

---

### F-OM-009 — Illegal Admin Cancel After Pickup & Premature Handover OTP Reveal
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-31 → CONFIRMED  
Evidence: `src/app/api/admin/orders/[id]/route.ts:524-552`, `src/app/api/orders/[id]/otp/route.ts:81-87`, `src/app/orders/[id]/page.tsx:70-94`, `src/app/api/delivery/orders/[id]/verify/route.ts:127-130`  
Impact:
1. Admin `cancel` (`admin/orders/[id]/route.ts:524`) only blocks `COMPLETED` and `CANCELLED` — it allows cancelling `COLLECTED` and `HANDOVER_PENDING` orders and resets `Product.status` to `PUBLISHED` even though the rider already has the physical device!
2. `orders/[id]/otp/route.ts:81-87` and `orders/[id]/page.tsx:70-74` allow the buyer to reveal `HANDOVER` OTP in `RECEIVED`/`PICKUP_ASSIGNED` before pickup; meanwhile `delivery/orders/[id]/verify/route.ts:127-129` overwrites `handoverOtpEnc` on pickup verification, invalidating the OTP the buyer already saw.
3. `orders/[id]/page.tsx:80-94` mutates DB (`issueFreshOtp`) during a `GET` page render if OTP is missing/corrupt.  
Fix (concept): Block admin `cancel` once `status IN ('COLLECTED','HANDOVER_PENDING')` (require `RETURN_TO_SELLER` flow instead); restrict Handover OTP reveal to `COLLECTED`/`HANDOVER_PENDING`; do not overwrite existing valid `handoverOtpEnc` on pickup; remove DB writes from `GET` page renders.  
Verify by: API tests asserting 409 on admin cancel when `COLLECTED` and 409 on Handover OTP reveal before `COLLECTED`.

---

### F-OM-010 — No GST, SAC/HSN, Invoice Numbering, or Section 52 TCS Readiness
Severity: P1 · Type: Missing capability / Legal-reg question · Confidence: High · Pilot-OK: Y (if below threshold/counsel-cleared)  
Hypothesis: H-04 → CONFIRMED  
Evidence: `prisma/schema.prisma:78,120,217-222`, `src/backend/lib/format.ts:9-31`  
Impact: Fees (₹199 delivery, ₹250 platform fee × 2) and ₹1,999 subscriptions have no GST tax-exclusivity/inclusivity flag, no CGST/SGST/IGST split, no sequential GST invoice numbers, and no e-commerce operator **TCS (0.5% under s.52 CGST Act)** tracking when TRADe collects consideration on behalf of sellers. `User.gstNumber` is unvalidated free text.  
Fix (concept): Add `TaxInvoice` + tax-line columns (`taxablePaise`, `cgstPaise`, `sgstPaise`, `igstPaise`, `tcsPaise`, `sacCode`, `invoiceNumber`) and confirm tax treatment with CA before public launch.  
Verify by: CA sign-off on fee/subscription/TCS math + unit tests on invoice generation.

---

### F-OM-011 — Online Payments / Razorpay Split-Settlement Unreadiness (RBI PA Rules)
Severity: P1 · Type: Missing capability / Legal-reg question · Confidence: High · Pilot-OK: Y (COD-only pilot)  
Hypothesis: H-05 → CONFIRMED  
Evidence: `src/app/api/orders/route.ts:168`, `prisma/schema.prisma:223-224` (`paymentMethod` / `paymentStatus` are untyped strings; zero Razorpay references in `src/`)  
Impact: When online payments are enabled, pooling buyer funds in TRADe's bank account and paying sellers later is regulated Payment Aggregator (PA) activity under RBI's Master Direction (F7). Schema lacks `PaymentTransaction`, gateway order/payment IDs, webhook idempotency, and PA split-settlement (`transfer_id`) tracking.  
Fix (concept): Use an RBI-authorised PA's marketplace split-settlement product (e.g., Razorpay Route) so seller funds never pool in TRADe's operating account; add `PaymentTransaction` with unique `gatewayEventId`.  
Verify by: Architecture & counsel review before enabling any non-COD payment method.

---

### F-OM-012 — `LedgerEntry.amountPaise` Uses 32-bit `Int` (Overflow Risk at ₹2.14 Cr)
Severity: P2 · Type: Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-32 → CONFIRMED  
Evidence: `prisma/schema.prisma:337`, `src/backend/lib/listing-validation.ts:16`, `src/app/api/orders/route.ts:190`  
Impact: `amountPaise` is Postgres `INT4` (max `2,147,483,647` = ₹21,474,836.47), while `listingSchema` has no upper bound on `price`. A high/erroneous listing price causes integer overflow on `order` creation (`500`).  
Fix (concept): Migrate `amountPaise` (and all money columns) to `BigInt` (`BIGINT`) and add a sane upper bound on `listingSchema.price` (e.g., ₹5,00,000).  
Verify by: Schema check + validation unit test rejecting `price > 500000`.

---

### F-OM-013 — Admin Listing Edit Allows Modifying `Product.price` While `RESERVED` or `SOLD`
Severity: P2 · Type: Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-32 → PARTIAL  
Evidence: `src/app/api/admin/listings/[id]/route.ts:33-90` vs `src/app/api/admin/listings/[id]/route.ts:93-98`  
Impact: `Order.price` is snapshotted at order creation (good), so active orders' money isn't altered, but the admin full-edit branch (`"title" in body`) skips the `RESERVED`/`SOLD` guard at line 93, allowing `Product.price` and specs to diverge from the active/completed `Order`.  
Fix (concept): Enforce `if (product.status === "RESERVED" || product.status === "SOLD") return 409` at the top of `PATCH /api/admin/listings/[id]`.  
Verify by: API test asserting `409` when editing a `RESERVED` or `SOLD` product.

---

### F-OM-014 — Subscription Renewal Overlap, `amount=0` Override, Lack of Idempotency, and 30d vs 1yr Mismatch
Severity: P2 · Type: Design gap / Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-33 → REFUTED (enforcement) / PARTIAL (DB), H-35 → CONFIRMED  
Evidence: `src/backend/lib/subscription.ts:4-5,27-39`, `src/app/api/admin/users/[id]/subscription/route.ts:7-10,88-141`, `src/app/api/cron/subscriptions/route.ts:34-64`  
Impact:
1. `SUBSCRIPTION_DAYS = 30` (₹1,999/30 days) — `PRE_AUDIT_BRIEF.md` §1 assumed ₹1,999/yr. Confirm pricing with founder.
2. `computeRenewalDates` sets `startDate: now` while extending `expiryDate` from `currentExpiry`, creating overlapping `SubscriptionRenewal` date windows.
3. `POST /api/admin/users/[id]/subscription` has no idempotency key — double-clicking "Renew" extends expiry by 60 days and records 2 cash renewals.
4. Any admin can pass `amount: 0` (`z.coerce.number().int().min(0)`), bypassing revenue collection without an audit reason.  
Fix (concept): Set renewal `startDate = max(now, currentExpiry)`; require `idempotencyKey` and mandatory `reason` for non-standard `amount`; record `SubscriptionRenewal` in `LedgerTransaction`.  
Verify by: Unit test on `computeRenewalDates` non-overlap and duplicate-submit idempotency test.

*(Note — Verified GOOD: `isSubscriptionActive()` and `effectiveSubscriptionStatus()` in `src/backend/lib/subscription.ts:7-25` compute expiry at read-time against `now < expiryDate` and are enforced in `login/route.ts:120` and `auth.ts:241,305`. Do NOT remove read-time checks.)*

---

## 3. State Machine Analysis (H-31)

### 3.1 Current Order State Machine

| From | To | Role | Endpoint | Guard (Current) | Side Effects | Gaps / Bugs |
|---|---|---|---|---|---|---|
| *(none)* | `RECEIVED` | Buyer | `POST /api/orders` | `product.status === "PUBLISHED"`, `sellerId !== buyerId`, Portal PIN | `Product -> RESERVED`, generate Pickup & Handover OTPs, write 4 `LedgerEntry` rows | Global `idempotencyKey` collision; unbalanced ledger during promo |
| `RECEIVED` | `PICKUP_ASSIGNED` | Admin | `POST /api/admin/orders/[id]` (`assign_pickup`) | `status === "RECEIVED"`, active `DELIVERY` user | Sets `deliveryPartnerId`, notifies seller/buyer/rider | Non-atomic `update`; no rider cash-cap check |
| `RECEIVED` | `PICKUP_ASSIGNED` | Admin | `POST /api/admin/orders/[id]` (`reassign_delivery`) | `status !== "COMPLETED" && !== "CANCELLED"` | Sets `deliveryPartnerId` | Can reassign mid-transit (`COLLECTED`) without OTP/custody handoff |
| `PICKUP_ASSIGNED` | `PICKUP_VERIFICATION_PENDING` | Rider | `POST /api/delivery/orders/[id]/accept` | `deliveryPartnerId === user.id`, `status === "PICKUP_ASSIGNED"` | Notifies seller/buyer | Non-atomic `update` |
| `PICKUP_ASSIGNED` | `PICKUP_VERIFICATION_PENDING` | Admin | `POST /api/admin/orders/[id]` (`begin_pickup_verification`) | `status === "PICKUP_ASSIGNED"` | `OrderEvent` | Non-atomic `update` |
| `PICKUP_ASSIGNED` / `PICKUP_VERIFICATION_PENDING` | `COLLECTED` | Rider | `POST /api/delivery/orders/[id]/verify` (`PICKUP`) | `deliveryPartnerId`, attempts < 5, not expired, OTP match | Logs `OtpVerification`, **overwrites `handoverOtpEnc`**, notifies | Non-atomic; overwrites handover OTP buyer may already have read |
| `PICKUP_ASSIGNED` / `PICKUP_VERIFICATION_PENDING` | `COLLECTED` | Admin | `POST /api/admin/orders/[id]` (`verify_pickup`) | attempts < 5, not expired, OTP match | Logs `OtpVerification`, keeps `handoverOtpEnc` | Non-atomic |
| `COLLECTED` | `HANDOVER_PENDING` | Admin | `POST /api/admin/orders/[id]` (`begin_handover`) | `status === "COLLECTED"` | `OrderEvent` | Rider has no `begin_handover` endpoint |
| `COLLECTED` / `HANDOVER_PENDING` | `COMPLETED` | Rider | `POST /api/delivery/orders/[id]/verify` (`HANDOVER`) | `deliveryPartnerId`, attempts < 5, not expired, OTP match | `Product -> SOLD`, `handoverVerifiedAt`, notifies | **Does NOT set `paymentStatus = "COLLECTED"`**; no rider cash-custody ledger |
| `COLLECTED` / `HANDOVER_PENDING` | `COMPLETED` | Admin | `POST /api/admin/orders/[id]` (`verify_handover`) | attempts < 5, not expired, OTP match | `Product -> SOLD`, `paymentStatus = "COLLECTED"` | Non-atomic; no rider cash-custody ledger |
| `RECEIVED` / `PICKUP_ASSIGNED` / `PICKUP_VERIFICATION_PENDING` | `CANCELLED` | Buyer / Admin | `POST /api/orders/[id]/cancel` | `!pickupVerifiedAt`, `status` in pre-pickup | `Product -> PUBLISHED` | Non-atomic (cancel-vs-pickup race); **no `LedgerEntry` reversal** |
| `RECEIVED`..`HANDOVER_PENDING` | `CANCELLED` | Admin | `POST /api/admin/orders/[id]` (`cancel`) | `status !== "COMPLETED" && !== "CANCELLED"` | `Product -> PUBLISHED` | **Illegal:** allows cancelling `COLLECTED`/`HANDOVER_PENDING` & relisting `Product` while rider has phone; no ledger reversal |

### 3.2 Current Return State Machine

| From | To | Role | Endpoint | Guard (Current) | Gaps / Bugs |
|---|---|---|---|---|---|
| `NONE` | `REQUESTED` | Buyer | `POST /api/orders/[id]/return` | `status === "COMPLETED"`, `returnStatus === "NONE"`, `<= 7d` from `handoverVerifiedAt` | Non-atomic `update` |
| `REQUESTED` / `APPROVED` | `REJECTED` | Admin | `POST /api/admin/orders/[id]/return` (`REJECT`) | `returnStatus in ['REQUESTED','APPROVED']` | Non-atomic |
| `REQUESTED` / `APPROVED` | `PICKUP_ASSIGNED` | Admin | `POST /api/admin/orders/[id]/return` (`APPROVE`) | `deliveryPartnerId` active `DELIVERY` | Skips `APPROVED` state; non-atomic |
| `PICKUP_ASSIGNED` | `PICKED_UP` | Rider | `POST /api/delivery/orders/[id]/return-pickup` | `returnDeliveryPartnerId`, `returnStatus === "PICKUP_ASSIGNED"`, OTP + photo | Uses `safeDecryptOtp` string compare instead of `verifyOtpCode`; non-atomic |
| `PICKED_UP` | `COMPLETED` | *(none)* | **MISSING** | **UNREACHABLE** | **Stranded state:** no endpoint, no refund, no seller clawback, no restock |

### 3.3 Current vs Target State Diagram

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: Buyer Checkout (Product RESERVED)
    RECEIVED --> PICKUP_ASSIGNED: Admin Assigns Rider
    PICKUP_ASSIGNED --> PICKUP_VERIFICATION_PENDING: Rider Accepts
    PICKUP_ASSIGNED --> COLLECTED: Pickup OTP Verified
    PICKUP_VERIFICATION_PENDING --> COLLECTED: Pickup OTP Verified
    COLLECTED --> HANDOVER_PENDING: Out for Handover
    COLLECTED --> COMPLETED: Handover OTP + COD Collected
    HANDOVER_PENDING --> COMPLETED: Handover OTP + COD Collected

    RECEIVED --> CANCELLED: Buyer/Admin Cancel
    PICKUP_ASSIGNED --> CANCELLED: Buyer/Admin Cancel
    PICKUP_VERIFICATION_PENDING --> CANCELLED: Buyer/Admin Cancel
    COLLECTED --> CANCELLED: BUG - Currently allowed for Admin!

    state "Return Sub-Machine (on COMPLETED)" as RET {
        [*] --> NONE
        NONE --> REQUESTED: Buyer <= 7d
        REQUESTED --> REJECTED: Admin Reject
        REQUESTED --> PICKUP_ASSIGNED: Admin Approve + Assign
        PICKUP_ASSIGNED --> PICKED_UP: Rider Return OTP + Photo
        PICKED_UP --> COMPLETED_RET: MISSING - Stranded Today!
    }
```

### 3.4 Target Transition Table (Proposed)

Every transition MUST execute `updateMany({ where: { id, status: { in: from } }, data: { status: to, version: { increment: 1 } } })` inside `prisma.$transaction`, insert an `OrderEvent` with `(actorId, actorRole, fromStatus, toStatus, reason)`, and emit balanced `LedgerTransaction` lines where money moves.

| From | To | Allowed Roles | Atomic Guard | Ledger / Side Effects |
|---|---|---|---|---|
| *(none)* | `RECEIVED` | Buyer | `Product.status = PUBLISHED -> RESERVED`, `@@unique([buyerId, idempotencyKey])` | Reserve `Product`; generate `pickupOtp` only (or keep `handoverOtp` locked until `COLLECTED`). |
| `RECEIVED` | `PICKUP_ASSIGNED` | Admin | `status = RECEIVED`, `rider.cashInHandPaise + buyerTotalPaise <= rider.cashCapPaise` | Assign rider; notify. |
| `PICKUP_ASSIGNED` | `PICKUP_VERIFICATION_PENDING` | Rider, Admin | `status = PICKUP_ASSIGNED` | Mark out for pickup. |
| `PICKUP_ASSIGNED`, `PICKUP_VERIFICATION_PENDING` | `COLLECTED` | Rider, Admin | `status IN (...)`, `pickupOtp` valid & `< 5` | Unlock buyer details & Handover OTP; log `OtpVerification`. |
| `COLLECTED` | `HANDOVER_PENDING` | Rider, Admin | `status = COLLECTED` | Mark out for delivery. |
| `COLLECTED`, `HANDOVER_PENDING` | `COMPLETED` | Rider, Admin | `status IN (...)`, `handoverOtp` valid & `< 5` | `Product -> SOLD`, `paymentStatus = COLLECTED`, `LedgerTransaction` (COD custody debit on rider, Buyer fee/price settlement, Seller payout `HELD` for 7d, Platform/Delivery fee credits, Promo subsidy debit). |
| `RECEIVED`, `PICKUP_ASSIGNED`, `PICKUP_VERIFICATION_PENDING` | `CANCELLED` | Buyer, Admin | `status IN (...) AND pickupVerifiedAt IS NULL` | `Product -> PUBLISHED`, mandatory `cancelReason`, no post-pickup cancel. |
| `COLLECTED`, `HANDOVER_PENDING` | `RETURN_TO_SELLER` *(new)* | Admin | `status IN (...)` | Rider returns undelivered phone to seller with OTP; **never** relists `PUBLISHED` while in transit. |
| Return: `NONE -> REQUESTED -> APPROVED -> PICKUP_ASSIGNED -> PICKED_UP -> COMPLETED` | — | Buyer / Admin / Rider | Each step atomic on `returnStatus` | `COMPLETED` triggers `LedgerTransaction` refund to buyer, claws back `HELD` seller payout, sets `Product` to `ARCHIVED` or `PENDING_VERIFICATION`. |

---

## 4. System Invariants (To Enforce in Code & DB)

1. **Integer Paise Everywhere:** All monetary columns (`pricePaise`, `deliveryFeePaise`, `platformFeePaise`, `promoDiscountPaise`, `buyerTotalPaise`, `sellerPayoutPaise`, `amountPaise`) MUST be `BIGINT` (`BigInt` in Prisma) in paise. No floats, no `Math.round` on rupees.
2. **Double-Entry Balance:** Every `LedgerTransaction` MUST satisfy `SUM(DEBIT) === SUM(CREDIT)` in paise, enforced by a PostgreSQL `CONSTRAINT TRIGGER` (deferred to commit).
3. **Immutability:** `LedgerTransaction` and `LedgerLine` are append-only (no `UPDATE` or `DELETE` in app code; `clean-inventory` must be disabled in production). Corrections use compensating reversal transactions.
4. **Atomic State Guards:** Every order/return state change uses `WHERE id = $1 AND status = $2` (checking `count === 1`) inside a DB transaction.
5. **Actor + Reason + Timestamp:** Every `OrderEvent` records `actorId`, `actorRole`, `fromStatus`, `toStatus`, `reason`, and `createdAt`.
6. **Idempotency:** Checkout (`@@unique([buyerId, idempotencyKey])`), OTP verification, return creation, and subscription renewals cannot apply twice.
7. **IST Day-Boundary Consistency:** All business-day windows (Monthly Offer `promo.ts`, subscription expiry `time.ts`, daily COD settlement cutoffs) use one shared `IST_OFFSET_MS` helper (`Asia/Kolkata`).

---

## 5. Target Data Model (DDL Drafts) & Reconciliation Queries

### 5.1 Target Ledger, COD Custody, Payout & Tax Tables (PostgreSQL DDL Draft)

```sql
-- Double-entry ledger
CREATE TABLE ledger_accounts (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE, -- e.g. 'RIDER_CASH:usr_1', 'SELLER_PAYABLE:usr_2', 'PLATFORM_FEE_REV', 'DELIVERY_FEE_REV', 'PROMO_SUBSIDY', 'GST_OUTPUT', 'TCS_PAYABLE'
  account_type TEXT NOT NULL CHECK (account_type IN ('ASSET','LIABILITY','REVENUE','EXPENSE')),
  owner_user_id TEXT REFERENCES "User"(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_transactions (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  order_id TEXT REFERENCES "Order"(id),
  tx_type TEXT NOT NULL, -- 'ORDER_COD_COLLECTED', 'RIDER_DEPOSIT', 'SELLER_PAYOUT', 'RETURN_REFUND', 'SUBSCRIPTION_FEE', 'REVERSAL'
  actor_id TEXT REFERENCES "User"(id),
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_lines (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES ledger_transactions(id),
  account_id TEXT NOT NULL REFERENCES ledger_accounts(id),
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rider COD custody & daily settlement
CREATE TABLE rider_cash_settlements (
  id TEXT PRIMARY KEY,
  rider_id TEXT NOT NULL REFERENCES "User"(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  method TEXT NOT NULL CHECK (method IN ('BANK_DEPOSIT','UPI','CASH_HANDOVER')),
  reference_no TEXT NOT NULL,
  verified_by TEXT NOT NULL REFERENCES "User"(id),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ledger_tx_id TEXT NOT NULL REFERENCES ledger_transactions(id)
);

-- Seller payouts with 7-day return hold
CREATE TABLE seller_payouts (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES "Order"(id),
  seller_id TEXT NOT NULL REFERENCES "User"(id),
  gross_paise BIGINT NOT NULL,
  platform_fee_paise BIGINT NOT NULL,
  tcs_paise BIGINT NOT NULL DEFAULT 0,
  net_payout_paise BIGINT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('HELD','READY','PROCESSING','PAID','CLAWED_BACK')),
  hold_until TIMESTAMPTZ NOT NULL, -- handoverVerifiedAt + 7 days
  utr_number TEXT,
  paid_at TIMESTAMPTZ,
  ledger_tx_id TEXT REFERENCES ledger_transactions(id)
);

-- Tax invoices (GST on fees & subscriptions)
CREATE TABLE tax_invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE, -- sequential FY series e.g. TRD/26-27/00001
  user_id TEXT NOT NULL REFERENCES "User"(id),
  order_id TEXT REFERENCES "Order"(id),
  subscription_renewal_id TEXT REFERENCES "SubscriptionRenewal"(id),
  sac_code TEXT NOT NULL, -- e.g. '998599' / '996812'
  taxable_paise BIGINT NOT NULL,
  cgst_paise BIGINT NOT NULL DEFAULT 0,
  sgst_paise BIGINT NOT NULL DEFAULT 0,
  igst_paise BIGINT NOT NULL DEFAULT 0,
  total_paise BIGINT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 5.2 Reconciliation Queries

```sql
-- 1. Unbalanced ledger transactions (must return 0 rows)
SELECT transaction_id,
       SUM(CASE WHEN direction = 'DEBIT' THEN amount_paise ELSE 0 END) AS debits,
       SUM(CASE WHEN direction = 'CREDIT' THEN amount_paise ELSE 0 END) AS credits
FROM ledger_lines
GROUP BY transaction_id
HAVING SUM(CASE WHEN direction = 'DEBIT' THEN amount_paise ELSE 0 END)
    <> SUM(CASE WHEN direction = 'CREDIT' THEN amount_paise ELSE 0 END);

-- 2. Rider COD cash-in-hand (collected minus deposited)
SELECT a.owner_user_id AS rider_id,
       COALESCE(SUM(CASE WHEN l.direction = 'DEBIT' THEN l.amount_paise ELSE -l.amount_paise END), 0) AS cash_in_hand_paise
FROM ledger_accounts a
JOIN ledger_lines l ON l.account_id = a.id
WHERE a.code LIKE 'RIDER_CASH:%'
GROUP BY a.owner_user_id;

-- 3. Completed orders missing COD collection or seller payout record
SELECT o.id, o."orderNumber", o."paymentStatus", o."handoverVerifiedAt"
FROM "Order" o
LEFT JOIN seller_payouts sp ON sp.order_id = o.id
WHERE o.status = 'COMPLETED'
  AND (o."paymentStatus" <> 'COLLECTED' OR sp.id IS NULL);
```

---

## 6. Payout & COD Custody Policy Proposal (**Founder decision needed**)

1. **COD Cash Cap per Rider:** Cap active cash-in-hand per rider at **₹50,000** (or 2× average device value). Block new `assign_pickup` assignments when `cash_in_hand + order.buyerTotal > cap`.
2. **Daily COD Deposit SLA:** Riders deposit collected COD cash by **12:00 PM IST next business day** via UPI/bank deposit with UTR/slip upload, verified by Admin. Unsettled cash >24h auto-flags the rider.
3. **Shortfall / Theft Handling:** Any cash shortfall >₹0 triggers immediate rider suspension (`isActive = false`), `RIDER_SHORTFALL` receivable entry, and formal recovery/police escalation threshold.
4. **Seller Payout Timing & Hold:** Hold `sellerPayout` for **7 days + 24h buffer** after `handoverVerifiedAt` (matching the 7-day checking warranty). Release automatically to `READY` only if `returnStatus IN ('NONE', 'REJECTED')`, then settle via NEFT/IMPS/UPI batch with UTR.
5. **Return Funding & Clawback:** On `ReturnStatus.COMPLETED`, buyer receives 100% of `buyerTotal` (or phone price; **founder decision needed** on whether delivery/platform fees are refunded) from platform escrow, seller's `HELD` payout is `CLAWED_BACK`, and platform absorbs/charges return logistics fee per fault reason.
6. **Monthly Offer Promo Subsidy:** Decide whether the ₹1,000 phone discount + 50% fee waiver is funded by a capped monthly marketing budget (and if per-dealer/per-month caps apply to prevent wash-trading).

---

## 7. Questions for Counsel / CA (G8)

1. **GST & Fee Inclusivity:** Are ₹199 delivery fee, ₹250 platform fee (buyer & seller), and ₹1,999/30d subscription **inclusive or exclusive of 18% GST**? Confirm SAC codes and invoice requirements.
2. **Section 52 CGST TCS (0.5%):** Since TRADe collects COD consideration on behalf of sellers and settles net of fees, confirm e-commerce operator TCS registration, GSTR-8 filing, and applicability of Rule 32(5) margin scheme for used phones.
3. **Cash-Receipt Limits:** Confirm compliance with Income-tax Act cash-receipt caps (per-transaction / per-day limits; note F10 regarding Income-tax Act, 2025 effective 1 Apr 2026) for COD device collections and ₹1,999 cash subscriptions.
4. **RBI PA Master Direction:** Confirm using Razorpay Route / authorised PA split-settlement when enabling online payments so TRADe never pools seller funds.
