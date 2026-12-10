# TRADe — Product & Unit Economics Audit

**Prepared:** 2026-12-10 · **Auditor:** `product-economics-analyst` · **Status:** Code-verified (read-only)  
**Owned Hypotheses:** H-04 (economics), H-52, H-53, H-54, H-55, H-62  
**Companion Data:** [`unit_economics.csv`](file:///e:/Mobile-Service/audit/reports/unit_economics.csv)

---

## Executive Summary — The Honest Margin Answer

> **This marketplace loses money on every order under the code currently in production.**
>
> - **With the live Monthly Offer active (`src/backend/lib/promo.ts`):** Every order placed between the 1st of the month and the 2nd Sunday (~36.2% of calendar days) generates **-₹526 net cash before costs** (and **-₹598 net of GST**). Blended across the month, **Base contribution margin is -₹280/order** (range **-₹602 to -₹79**). If dealers bunch 70% of orders into the promo window, Base loss widens to **-₹682/order**. Break-even is **impossible** — more orders accelerate cash burn.
> - **If the Monthly Offer is removed (Standard-Day Pricing Only):** At Base assumptions (₹180 rider payout, 7% returns, 10% pre-pickup cancels, 18% GST inclusive), each completed order contributes **+₹151** (range **-₹171 Pessimistic to +₹352 Optimistic**). At ₹1,00,000/month city fixed opex, break-even requires **22 orders/day/city** (orders alone) or **11 orders/day/city** alongside 30 paying subscribers.
> - **Critical Brief Correction (G11):** `PRE_AUDIT_BRIEF.md` states the dealer subscription is **₹1,999/year**. The actual code (`src/backend/lib/subscription.ts:4-5`, `src/app/account/page.tsx:95`) charges **₹1,999 per 30 days** (**₹23,988/year** gross, ₹20,329 net of 18% GST) — **12× higher** than the brief assumed.

---

## 1. Revenue per Order (H-04, H-54)

### 1.1 Code-Verified Fee & Promo Constants (**Known**)

| Constant | Value | Where Defined | Notes |
|---|---:|---|---|
| `DELIVERY_FEE` | ₹199 | [`format.ts:9`](file:///e:/Mobile-Service/src/backend/lib/format.ts#L9) | Charged to buyer on standard days |
| `PLATFORM_FEE` | ₹250 | [`format.ts:10`](file:///e:/Mobile-Service/src/backend/lib/format.ts#L10) | Charged to buyer on standard days AND **always** deducted from seller (`format.ts:21`) |
| `PROMO_DELIVERY_FEE` | ₹99 | [`promo.ts:3`](file:///e:/Mobile-Service/src/backend/lib/promo.ts#L3) | Active 1st of month through 2nd Sunday inclusive in IST (`promo.ts:28-32`) |
| `PROMO_PLATFORM_FEE` | ₹125 | [`promo.ts:4`](file:///e:/Mobile-Service/src/backend/lib/promo.ts#L4) | Halves **buyer** platform fee only; seller still pays `PLATFORM_FEE` (₹250) |
| `PROMO_MOBILE_DISCOUNT` | ₹1,000 | [`promo.ts:5`](file:///e:/Mobile-Service/src/backend/lib/promo.ts#L5) | Subtracted from `buyerTotal` (`format.ts:16-20`), **not** from `sellerPayout` (`format.ts:21`) |
| `SUBSCRIPTION_PRICE` | ₹1,999 | [`subscription.ts:4`](file:///e:/Mobile-Service/src/backend/lib/subscription.ts#L4) | Per `SUBSCRIPTION_DAYS = 30` (`subscription.ts:5`), not per year |

### 1.2 Standard Day vs. Monthly Offer Cash & Net Revenue

Because `calculateOrderFees()` (`format.ts:12-31`) deducts `promoDiscount` (₹1,000) from `buyerTotal` while keeping `sellerPayout = productPrice - 250`, **TRADe funds the entire ₹1,000 discount out of its own pocket** for ~8–14 days every month (average **11 days/month = 36.2% of days**).

For a ₹12,000 phone:

| Line Item | Standard Day (63.8% of days) | Monthly Offer (36.2% of days) |
|---|---:|---:|
| Buyer pays (`buyerTotal`) | ₹12,449 | ₹11,224 |
| Seller receives (`sellerPayout`) | ₹11,750 | ₹11,750 |
| **Gross Cash Retained (`buyerTotal - sellerPayout`)** | **+₹699.00** | **-₹526.00** |
| Gross Fee Collected (`delivery + buyer plat + seller plat`) | ₹699.00 | ₹474.00 |
| Less: Platform-funded `promoDiscount` | ₹0.00 | -₹1,000.00 |
| **Net Revenue (GST-Inclusive: 18% GST on fees)** | **+₹592.37** *(GST ₹106.63)* | **-₹598.31** *(GST ₹72.31)* |
| **Net Revenue (GST-Exclusive: 18% GST added on top)** | **+₹699.00** | **-₹526.00** |

- **Blended Net Revenue (GST-Inclusive, 36.2% calendar share):** `0.638 × 592.37 + 0.362 × (-598.31)` = **+₹161.35/order**.
- **Blended Net Revenue (GST-Inclusive, 70% promo-bunched share):** `0.30 × 592.37 + 0.70 × (-598.31)` = **-₹241.10/order**. Rational B2B dealers will hold non-urgent stock purchases until the 1st–2nd Sunday window, driving promo share well above 36.2%.
- **CA Decision Required (H-04):** Code charges flat integers (`199`, `250`, `1999`) with no GST breakup or tax invoice generation. Under GST-inclusive treatment, net revenue is 15.25% lower (`1 / 1.18`). Also, `LedgerEntry` (`src/app/api/orders/route.ts:184-213`) omits both the seller's ₹250 `PLATFORM_FEE` and the ₹1,000 `PROMO_DISCOUNT`, leaving the ledger unbalanced.
- **TCS Working-Capital Drag (Known rule, Assumption on GMV):** Under CGST s.52, e-commerce operators collecting consideration must collect **0.5% TCS** (`0.25% CGST + 0.25% SGST` or `0.5% IGST`) on net taxable supplies. On a ₹12,000 device, that is **₹60/order** in cash collected and remitted to the government via GSTR-8 (working-capital timing drag, not P&L revenue; CA to confirm interaction with Rule 32(5) second-hand Margin Scheme).

---

## 2. Cost per Order (Benchmarks & Assumptions)

Assuming **COD-only** today (Razorpay is inactive per `PRE_AUDIT_BRIEF.md` §2) and an average phone price of **₹12,000** (**Assumption**, anchored to catalog bands `10000-11999` and `15000-19999` in `src/backend/lib/catalog.ts:62-64`):

| Cost Component | Optimistic | Base | Pessimistic | Label & Basis |
|---|---:|---:|---:|---|
| **Rider Payout (Pickup + Drop + COD Deposit)** | ₹120 | ₹180 | ₹260 | **Benchmark:** Shadowfax ₹40–100+, Porter 2W ₹50–150+, Borzo ₹50–150+ per leg (retrieved 2026-12-10). B2B phone flow requires 2 stops + OTP wait + cash handling. |
| **Cancelled Order Dispatch Waste** | ₹3 | ₹8 | ₹18 | **Assumption:** 5% / 10% / 18% pre-pickup cancel rate (`cancel/route.ts:64`) × ₹60–100 wasted rider dispatch. |
| **Returns (Reverse Trip + Friction)** | ₹14 | ₹35 | ₹66 | **Assumption:** 3% / 7% / 12% return rate × (₹150–220 reverse trip + ₹300 dispute/admin write-off). |
| **COD Cash-Handling & Shortfall Reserve** | ₹30 | ₹60 | ₹120 | **Assumption:** 0.25% / 0.5% / 1.0% of ₹12,000 GMV; no rider cash-custody ledger or cap exists (H-02). |
| **Support & Dispute Ops** | ₹20 | ₹40 | ₹75 | **Assumption:** Manual rider assignment, manual OTP regen, return photo review, support calls. |
| **Comms / Infra / Maps / Storage** | ₹5 | ₹10 | ₹20 | **Assumption:** SMS/WhatsApp OTPs (when enabled ~₹2/order) + Supabase/Vercel amortized. |
| **Rewards Accrual (100 buys → Tablet)** | ₹24 | ₹48 | ₹84 | **Benchmark + Assumption:** ₹12,000 tablet / 100 × 20% / 40% / 70% redemption prob (`rewards/page.tsx:14-15`). |
| **Fraud / Part-Swap / IMEI Blacklist Reserve** | ₹24 | ₹60 | ₹120 | **Assumption:** 0.2% / 0.5% / 1.0% of GMV; no IMEI check or tamper seal exists (H-01, H-50). |
| **Total Variable Cost per Order (COD)** | **₹240** | **₹441** | **₹763** | Sum of above |
| *Memo: Payment Gateway MDR (if online enabled)* | *₹294* | *₹294* | *₹294* | **Benchmark:** Razorpay standard 2% + 18% GST = 2.36% on ₹12,449 `buyerTotal` (retrieved 2026-12-10). Not in COD totals above. |

- **Dealer Onboarding / CAC (Assumption):** Field sales visit + KYC verification + 1st-month free promo (`HeaderPromoSlider.tsx:25`) = **₹2,500 (Opt) / ₹3,500 (Base) / ₹5,000 (Pess)**.

---

## 3. Scenario Model & Sensitivity

Full table in [`unit_economics.csv`](file:///e:/Mobile-Service/audit/reports/unit_economics.csv). Summary below assumes **₹1,00,000/month** city fixed opex (1–2 dispatchers ₹35k + city lead ₹45k + office/tools ₹20k) and **GST-inclusive** fees:

| Scenario | Net Rev / Order | Var Cost / Order | CM / Order | Orders / Dealer / Mo | Sub Net / Yr | Total CM / Dealer / Yr | CAC Payback | Break-Even Orders/Day (No Sub / 30 Subs) |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Optimistic (No Promo)** | ₹592.37 | ₹240 | **+₹352.37** | 8 | ₹20,329 | ₹54,156 | 0.6 mo | 9.5 / 4.7 |
| **Base (No Promo)** | ₹592.37 | ₹441 | **+₹151.37** | 5 | ₹20,329 | ₹29,411 | 1.4 mo | 22.0 / 10.8 |
| **Pessimistic (No Promo)** | ₹592.37 | ₹763 | **-₹170.63** | 3 | ₹20,329 | ₹14,186 | 4.2 mo | N/A (order loss) |
| **Base (GST-Excl, No Promo)** | ₹699.00 | ₹441 | **+₹258.00** | 5 | ₹23,988 | ₹39,468 | 1.1 mo | 12.9 / 5.2 |
| **Base (Current Promo, 36.2%)** | ₹161.35 | ₹441 | **-₹279.65** | 5 | ₹20,329 | ₹3,550 | 11.8 mo | **Impossible** |
| **Base (Promo Bunched, 70%)** | -₹241.10 | ₹441 | **-₹682.10** | 5 | ₹20,329 | **-₹20,597** | **Never** | **Impossible** |

### Sensitivity Analysis (from Base No-Promo CM = +₹151.37/order)

| Variable Lever | Swing Tested | Impact on CM / Order | Rank |
|---|---|---:|---|
| **Monthly Offer Promo Share** | 0% → 36.2% → 70% | **-₹431 to -₹833** | **#1 (Existential)** |
| **Online PG MDR (2.36% absorbed)** | 0% COD → 100% Online | **-₹294** | **#2** |
| **GST Treatment** | Inclusive → Exclusive | **+₹107** | **#3** |
| **Rider Payout** | ₹120 ↔ ₹260 | **+₹60 / -₹80** | **#4** |
| **Fraud + Cash Loss Reserve** | 0.45% ↔ 2.0% of GMV | **+₹66 / -₹120** | **#5** |
| **Return Rate** | 3% ↔ 12% | **+₹21 / -₹31** | **#6** |

---

## 4. Rewards Liability (`H-52`)

- **Code Evidence:** [`src/app/rewards/page.tsx:12-45`](file:///e:/Mobile-Service/src/app/rewards/page.tsx#L12-L45) counts `prisma.order.count({ where: { buyerId: user.id, status: "COMPLETED" } })` toward **100 completed buys → Business Tablet** (Tier 2 at 200 and Tier 3 at 500 are locked).
- **Tablet Benchmark Cost:** Samsung Galaxy Tab A9 / Redmi Pad SE street price in India is **₹11,000–₹13,000** (Base **₹12,000**; retrieved 2026-12-10).
- **Expected Cost per Buy:** `₹12,000 / 100 = ₹120/buy` at 100% redemption; **₹48/buy** at 40% probability.
- **Wash-Trading Exploit:** Because the query has **no minimum order value**, **no distinct-seller diversity check**, and **no `returnStatus = NONE` filter**, two colluding dealers can trade a ₹500–₹1,000 dummy phone back and forth 100 times. Worse, if done during the Monthly Offer, they extract **₹526/order × 100 = ₹52,600 in cash** PLUS a **₹12,000 tablet**!
- **Cheaper Alternative:** Replace physical hardware with **₹5,000–₹7,500 in platform fee credits** (usable only on standard-day orders, costing TRADe only foregone margin, zero GST/procurement/shipping headache). Flag **GST Input Tax Credit (ITC) restriction** under CGST s.17(5)(h) ("goods disposed of by way of gift") and **TDS u/s 194R** (10% on business benefits/perquisites >₹20,000/yr) as **CA questions**.

---

## 5. Disintermediation Risk (`H-53`)

- **Leakage Estimate (Assumption):** Once two dealers in the same city complete 1–2 trades, **40–60% of repeat volume** between that pair will move off-platform to save **₹699/order** (5.8% on a ₹12,000 phone), unless TRADe provides ongoing value worth >₹699.
- **What Actually Works for B2B Dealers Who Know Each Other:**
  - *Weak:* Hiding buyer details until Pickup OTP (`PRE_AUDIT_BRIEF.md` §2) only stops disintermediation on **Order #1**; after delivery, both shops know each other's shop name, phone, and address.
  - *Strong:* (1) **Escrow / Return Protection + IMEI Clean Certificate** (worth >₹250 to a buyer who fears stolen/blacklisted phones); (2) **Cheaper-than-own-staff logistics** (₹199 vs sending a shop boy for 2 hours); (3) **Working-capital / BNPL credit** (later phase); (4) **Volume-tiered fee rebates** so high-frequency pairs pay ₹100–150 instead of ₹250.

---

## 6. Pricing Review

- **Is ₹1,999 / 30 days worth it?** Only if a dealer saves >₹1,999/month vs WhatsApp/offline sourcing. At 5 buys/month, ₹1,999 adds **₹400/order** fixed cost on top of ₹449 buyer order fees = **₹849/order total buyer cost (7.1% of ₹12,000)**. For small Tier-2/3 shops doing 2–3 orders/month, **₹1,999/month is too high** and will cause massive Month-2 churn (after the "First 1 Month Free" promo in `HeaderPromoSlider.tsx:25`).
- **Is ₹250 per side right?** Flat ₹250 + ₹250 + ₹199 = ₹699 is **14% on a ₹5,000 phone** (uncompetitive) and **2.3% on a ₹30,000 iPhone** (underpriced relative to COD/fraud risk).

### Recommended Pricing Experiments

| Experiment | Design | Primary Metric | Min Sample |
|---|---|---|---|
| **E1: Kill ₹1,000 Monthly Offer** | Replace ₹1,000 device discount with 50% off delivery fee only (₹99) | Contribution Margin/order & Monthly Order Volume | 100 orders (2 weeks) |
| **E2: Percentage Take Rate with Floor/Cap** | 1.5% buyer + 1.5% seller (min ₹150, max ₹400/side) + ₹199 delivery | GMV-weighted Take Rate & Conversion on <₹8k / >₹20k phones | 200 orders (4 weeks) |
| **E3: Tiered Subscription** | ₹499/mo Starter (up to 5 orders) vs ₹1,999/mo Pro (unlimited + lower fee) | Month-2 Retention & Active Paid Dealers | 60 dealers (60 days) |

---

## 7. Liquidity & Launch Plan (`H-55`)

- **Supply-First Density:** Launch **1 city (or 1–2 dense clusters, e.g., 10–15 km radius)** at a time. Target **30–50 active verified dealers** with **≥150–200 live published listings** before opening buyer demand, so search fill-rate exceeds **65%** on top 20 models.
- **Expansion Triggers (City 1 → City 2):** (1) ≥15 completed, undisputed orders/day sustained for 30 days; (2) Positive order CM (>₹100/order); (3) Return rate <5% and Pickup SLA <4 hours; (4) Month-2 dealer retention >60%.
- **Support & SLA:** Dedicated WhatsApp/phone ops desk **10:00–20:00 IST (Mon–Sat)**; Pickup SLA <4h; Return review SLA <24h; Cash deposit SLA T+0/T+1.
- **Working Capital for COD Float:** At 20 orders/day × ₹12,000 × 2-day settlement cycle = **₹4.8 Lakh** in active cash-in-transit float (scales to ₹24L at 100 orders/day).

---

## 8. KPIs & SQL Stubs (`H-62`)

**North Star:** **Completed, Undisputed Orders per Week** (`status = 'COMPLETED' AND returnStatus = 'NONE'`). Currently **0 product/funnel analytics** exist in `package.json` or `src/app/layout.tsx`.

| KPI | Formula | Source Table(s) | Owner | Cadence |
|---|---|---|---|---|
| **North Star** | Count(`status='COMPLETED' AND returnStatus='NONE'`) | `Order` | Founder / Ops | Weekly |
| **Dealer Activation (14d)** | % dealers with ≥1 completed order within 14d of `createdAt` | `User`, `Order` | Growth | Weekly |
| **Take Rate (Net)** | `SUM(deliveryFee + 2*platformFee - promoDiscount) / SUM(price)` | `Order` | Finance | Weekly |
| **Time-to-Pickup (hrs)** | `AVG(pickupVerifiedAt - createdAt)` | `Order` | Delivery Ops | Daily |
| **Return & Dispute %** | `COUNT(returnStatus != 'NONE') / COUNT(status='COMPLETED')` | `Order` | Trust & Safety | Weekly |
| **30-Day Sub Retention** | Active paid renewals / expiring cohorts | `SubscriptionRenewal` | Growth | Monthly |

```sql
-- 1. Weekly North Star, GMV, and True Net Fee Take (fixing AdminReportsPage bugs)
SELECT date_trunc('week', "createdAt" AT TIME ZONE 'Asia/Kolkata') AS week_ist,
  COUNT(*) FILTER (WHERE status = 'COMPLETED' AND "returnStatus" = 'NONE') AS undisputed_orders,
  SUM(price) FILTER (WHERE status = 'COMPLETED') AS gmv_inr,
  SUM("buyerTotal" - "sellerPayout") FILTER (WHERE status = 'COMPLETED') AS net_cash_retained_inr
FROM "Order"
GROUP BY 1 ORDER BY 1 DESC;

-- 2. Dealer Activation within 14 Days & Wash-Trade Check
SELECT u.id, u."shopName",
  MIN(o."createdAt") <= u."createdAt" + INTERVAL '14 days' AS activated_14d,
  COUNT(o.id) FILTER (WHERE o.status = 'COMPLETED') AS completed_buys,
  COUNT(DISTINCT o."sellerId") FILTER (WHERE o.status = 'COMPLETED') AS distinct_sellers
FROM "User" u
LEFT JOIN "Order" o ON o."buyerId" = u.id
WHERE u."accountType" = 'USER'
GROUP BY 1, 2;
```

---

## 9. Competitive Scan (Retrieved 2026-12-10)

| Competitor | Model & Pricing | Trust / Warranty | What TRADe Must Match |
|---|---|---|---|
| **SuperSale by Cashify** | B2B wholesale app; **₹0 subscription**, graded pricing | 40+ point QC report, up to **6-month warranty**, GST invoice | Standardized QC grading + GST invoicing |
| **Flipkart Reset for Business / Yaantra** | B2B wholesale app; flexible MOQ, pan-India delivery | **74-point QC**, R1–R6 grading, warranty backing | Clear grading & reliable return resolution |
| **RecycleDevice / XtraCover / Ovantica Bulk** | B2B/bulk refurbished; no monthly subscription | 64-point QC (XtraCover), up to 1-yr warranty, IMEI clean | **IMEI blacklist verification** (legally required per F5) |
| **Local Wholesale / WhatsApp Groups** | 0% platform fee, instant cash/UPI | Relationship-based; zero formal warranty | Faster logistics + escrow protection + clean-IMEI guarantee |

---

## 10. Findings (Brief §4 Format)

### F-ECON-001 — Monthly Offer Causes Guaranteed Cash Loss of -₹526/Order Before Costs
- **Severity:** P0 · **Type:** Bug / Design gap · **Confidence:** High · **Pilot-OK:** N
- **Hypothesis:** H-54 → CONFIRMED (worse than brief estimated)
- **Evidence:** [`src/backend/lib/promo.ts:3-5,28-32`](file:///e:/Mobile-Service/src/backend/lib/promo.ts#L3-L32), [`src/backend/lib/format.ts:12-31`](file:///e:/Mobile-Service/src/backend/lib/format.ts#L12-L31), [`src/app/api/orders/route.ts:147-212`](file:///e:/Mobile-Service/src/app/api/orders/route.ts#L147-L212)
- **Impact:** From the 1st through 2nd Sunday of every month (~36.2% of days), `buyerTotal = price - 1000 + 99 + 125` while `sellerPayout = price - 250`. TRADe loses **₹526 cash per order** before paying riders, returns, or GST. Colluding dealers can farm this for risk-free cash extraction.
- **Fix (concept):** Immediately disable `PROMO_MOBILE_DISCOUNT` (or fund it only via seller-accepted price cuts), and apply `platformFee` symmetrically.
- **Verify by:** Unit test on `calculateOrderFees()` asserting `buyerTotal - sellerPayout >= 699` (or configured minimum floor) on all dates.

### F-ECON-002 — Owner Profit-Split Report Counts Uncompleted Orders, Ignores Promo Losses & Costs
- **Severity:** P1 · **Type:** Bug · **Confidence:** High · **Pilot-OK:** N
- **Hypothesis:** H-04, H-54 → CONFIRMED
- **Evidence:** [`src/app/admin/reports/page.tsx:30-34,75-83,223`](file:///e:/Mobile-Service/src/app/admin/reports/page.tsx#L30-L83)
- **Impact:** Counts `RECEIVED`/returned orders as revenue (`status: { not: "CANCELLED" }`), computes `platformFee * 2` (wrong during promo), ignores `-₹1,000` `promoDiscount`, displays `deliveryFee * 2` in row UI (line 223), and splits **gross revenue** 40/20/20/20 as "Profit Split". Founders will over-distribute cash while the business is losing money.
- **Fix (concept):** Filter to `status = "COMPLETED"` & `returnStatus = "NONE"`, compute `SUM(buyerTotal - sellerPayout)` for true net fee cash, and deduct rider/return/GST reserves before partner splits.
- **Verify by:** Integration test comparing report totals against `Order` rows including a Monthly Offer order and a returned order.

### F-ECON-003 — Subscription Price/Cycle Mismatch & No GST/TCS Accounting
- **Severity:** P1 · **Type:** Design gap / Legal-reg question · **Confidence:** High · **Pilot-OK:** N
- **Hypothesis:** H-04 → CONFIRMED
- **Evidence:** [`src/backend/lib/subscription.ts:4-5`](file:///e:/Mobile-Service/src/backend/lib/subscription.ts#L4-L5), [`src/app/api/orders/route.ts:184-213`](file:///e:/Mobile-Service/src/app/api/orders/route.ts#L184-L213)
- **Impact:** Subscription is ₹1,999/30 days (₹23,988/yr), not ₹1,999/yr. Neither subscription nor order fees specify GST-inclusive vs exclusive treatment or 0.5% TCS (CGST s.52), and `LedgerEntry` omits seller `PLATFORM_FEE` and `PROMO_DISCOUNT`.
- **Fix (concept):** Obtain CA sign-off on GST/TCS & Rule 32(5); update `LedgerEntry` to double-entry balance every order; generate GST-compliant invoices.
- **Verify by:** Ledger reconciliation query `SUM(DEBIT) = SUM(CREDIT)` per order.

### F-ECON-004 — 100-Buy Tablet Reward Lacks Anti-Abuse & Valuation Controls
- **Severity:** P1 · **Type:** Design gap · **Confidence:** High · **Pilot-OK:** N
- **Hypothesis:** H-52 → CONFIRMED
- **Evidence:** [`src/app/rewards/page.tsx:12-45`](file:///e:/Mobile-Service/src/app/rewards/page.tsx#L12-L45)
- **Impact:** Counts all `COMPLETED` buys regardless of price, return status, or seller diversity. Enables wash-trading for a ~₹12,000 tablet (₹120/buy liability at 100% redemption) plus ₹526/order promo arbitrage.
- **Fix (concept):** Gate eligibility on `returnStatus = 'NONE'`, minimum GMV (e.g., ≥₹5,000), and ≥10 distinct sellers; consider replacing hardware with fee credits.
- **Verify by:** Query/test confirming returned or <₹5,000 orders do not increment reward progress.

### F-ECON-005 — Zero Funnel/Unit-Economics Telemetry & High Disintermediation Exposure
- **Severity:** P2 · **Type:** Missing capability · **Confidence:** High · **Pilot-OK:** Y (with manual tracking)
- **Hypothesis:** H-53, H-62 → CONFIRMED
- **Evidence:** [`package.json`](file:///e:/Mobile-Service/package.json), [`src/app/layout.tsx`](file:///e:/Mobile-Service/src/app/layout.tsx)
- **Impact:** No search-to-order conversion, fill rate, or rider-cost tracking; post-Order-1 identity reveal invites off-platform repeat trading.
- **Fix (concept):** Log key funnel events (search, view, checkout_start, order_complete) and rider payout per order; add repeat-trade fee rebates & IMEI-verified trust value.
- **Verify by:** Funnel SQL/dashboard producing weekly conversion and per-order CM.

---

## Pilot Validation Checklist (Measure in First 30 Days)
1. **Actual Rider Payout per Completed Order** (pickup + drop + cash deposit).
2. **Promo Bunching %** (% of orders placed 1st–2nd Sunday before disabling ₹1,000 discount).
3. **Return Rate & Pre-Pickup Cancellation Rate** (%).
4. **Month-2 Subscription Renewal Rate** at ₹1,999 / 30 days.
5. **Repeat Buyer-Seller Pair Rate** (proxy for disintermediation).
