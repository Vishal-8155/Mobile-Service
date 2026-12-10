# TRADe — Decisions Needed (Founder, Legal Counsel & Chartered Accountant)

**Date:** 2026-12-10 · **Purpose:** Engineering cannot finalize `T-002`, `T-004`, `T-009`, `T-010`, `T-011`, `T-012`, or `T-018` without explicit human decisions on business policy, tax, and legal compliance.

---

## A. Founder Business & Product Decisions

### D-001 — Monthly Offer Promo (`-₹526/order` Cash Loss)
- **Context:** `src/backend/lib/promo.ts:3-5` & `format.ts:12-31` give buyers ₹1,000 off phone price + 50% off fees from 1st–2nd Sunday IST without reducing `sellerPayout`, losing **₹526/order** before rider/return/GST costs (`F-OM-001`, `F-ECON-001`).
- **Options:**
  1. **Kill the ₹1,000 device discount immediately**; keep at most 50% off delivery fee (₹99) funded from marketing budget.
  2. Cap `PROMO_MOBILE_DISCOUNT` to `price >= ₹5,000` and `<= 10%` of margin, funded by a fixed monthly marketing budget cap.
- **Recommendation:** **Option 1** (kill ₹1,000 device discount immediately; re-run pricing experiments E1/E2 in `economics.md` §6).
- **Deadline:** **Immediate (Wave 0 / Before Pilot — blocks `T-004`).**
- **Who to consult:** Founders / Finance.

### D-002 — Monthly Subscription Policy (`₹1,999 / month` Confirmed)
- **Context:** Founders confirmed the subscription is **monthly only (`₹1,999 / 30 days`)**, matching `src/backend/lib/subscription.ts:4-5` and `src/app/account/page.tsx:95` (the earlier `PRE_AUDIT_BRIEF.md` assumption of `₹1,999/yr` is superseded). Remaining policy gaps (`F-OM-014`, `F-UX-008`, `F-ECON-003`): grace period, open-order behaviour at expiry, and GST inclusivity.
- **Options:**
  1. Keep `₹1,999 / month` with a **0-day or 3-day grace period** (allow completing already-placed orders; block new listings/buys).
  2. Introduce a lower-tier monthly option later if Month-2 churn is high for small dealers (per `economics.md` §6).
- **Recommendation:** **Option 1** for pilot (with clear `₹1,999 / month` copy everywhere + explicit GST-inclusive/exclusive decision from CA).
- **Deadline:** **Before Pilot Onboarding (Wave 1 — blocks `T-020`, `T-022`).**
- **Who to consult:** Founders / Growth / CA.

### D-003 — Seller Payout Hold Window & Return Logistics Cost Allocation
- **Context:** No seller payout hold or return fee rule exists (`F-OM-004`, `F-TS-004`). Buyers have a 7-day return window (`orders/[id]/return/route.ts:6`).
- **Options:**
  1. Hold `sellerPayout` for **7 days + 24h buffer** post-handover; on valid defect/lock return, refund buyer 100% and charge ₹199 reverse logistics to Seller.
  2. Instant payout with security deposit; platform absorbs reverse logistics.
- **Recommendation:** **Option 1** (prevents unrecoverable seller clawbacks in a COD marketplace).
- **Deadline:** **Before Pilot (Wave 1 — blocks `T-010`).**
- **Who to consult:** Founders / Ops / Counsel.

### D-004 — Rider COD Cash-in-Hand Cap & Pilot Order-Value Cap
- **Context:** Riders currently have no cash cap or order-value cap (`F-OM-003`, `delivery-ops.md` §7).
- **Options:**
  1. Pilot caps: **≤ ₹25,000/order**, **≤ ₹50,000 cash-in-hand per rider**, mandatory EOD bank/UPI deposit by 12:00 PM IST next business day.
  2. Higher limits with transit insurance.
- **Recommendation:** **Option 1** for Weeks 1–2 pilot; pair with tamper-evident seals (~₹3–5/bag) and goods-in-transit insurance before raising caps.
- **Deadline:** **Before Pilot (Wave 1 — blocks `T-009`).**
- **Who to consult:** Founders / Delivery Ops / CA.

### D-005 — 100-Buy Business Tablet Reward Structure
- **Context:** `src/app/rewards/page.tsx` awards a ~₹12,000 tablet at 100 buys, currently exploitable via wash-trading (`F-TS-002`, `F-ECON-004`).
- **Options:**
  1. Keep tablet with strict anti-abuse (`returnStatus = 'NONE'`, `price >= ₹5,000`, `>= 10` distinct sellers, unique IMEI).
  2. Replace physical tablet with `₹5,000–₹7,500` in platform-fee credits (avoids GST ITC reversal & TDS u/s 194R).
- **Recommendation:** **Option 2** (or Option 1 with CA sign-off on GST s.17(5)(h) & TDS 194R).
- **Deadline:** **Before Pilot (Wave 1 — blocks `T-014`).**
- **Who to consult:** Founders / CA.

### D-006 — Hosting Budget & Account Ownership (Vercel Pro, Supabase Pro, Upstash, Sentry)
- **Context:** Vercel Hobby is non-commercial; Supabase Free pauses after 7 days with 0 backups (`F-INFRA-001`, `F-DB-003`).
- **Options:** Approve ~$45–$55/mo pilot infra spend (Vercel Pro $20 + Supabase Pro $25 + Upstash/Sentry/CF) and enforce MFA on all vendor accounts across ≥2 founders.
- **Recommendation:** **Approve immediately**; scrub personal Gmail & prod ref from `.env.example`.
- **Deadline:** **Immediate (Wave 0 — blocks `T-002`, `T-007`).**
- **Who to consult:** Founders / Engineering.

---

## B. Questions for Legal Counsel (Requires Formal Sign-Off)

1. **IMEI Scrubbing (*Telecom Cyber Security Amendment Rules, 2025*, in force 22 Oct 2025 — P0):** Does the mandatory pre-resale DoT/CEIR/ICDR blacklist check bind TRADe as a B2B marketplace facilitator, our selling dealers, or both? Approve manual portal check + receipt upload for <20 orders/day pilot vs mandatory API (`icdr.ceir.gov.in`) for public launch (`T-011`).
2. **Stolen Goods (*BNS s.317*) & Law-Enforcement Runbook (P0):** What minimum dealer KYC + IMEI check + pickup SOP establishes "good faith" protection for TRADe and riders? Validate our LE Runbook (`trust-safety.md` §11) and designate Nodal Officer (`nodal@`) (`T-011`, `T-012`).
3. **7-Document Legal Suite & Stamp Duty (P0):** Draft/approve (1) Platform ToS, (2) DPDP Privacy Notice, (3) Dealer Agreement, (4) Rider Agreement, (5) Return/Refund/Dispute Policy, (6) IMEI/Stolen-Goods Policy, (7) Grievance/LEA Policy. Confirm if existing pilot users' blank `/welcome` `acceptedTermsAt` must be reset (`T-012`, `privacy.md` §5).
4. **Aadhaar Prohibition (*Aadhaar Act, 2016* — P1):** Confirm `idProof` / `idProofPhoto` must strictly prohibit 12-digit Aadhaar numbers and unmasked Aadhaar images, restricting KYC to GSTIN / PAN / Shop & Establishment Licence (`T-018`).
5. **DPDP Scope, Retention & Cross-Border Transfers (*DPDP Rules 2025* — P1):** Confirm treating sole-proprietor dealers as DPDP data principals, approve the retention matrix (`privacy.md` §4.2), designate the named Grievance Officer, and confirm cross-border disclosures for Vercel/Cloudflare/OSM (`T-012`, `T-018`).
6. **Labour & Gig-Worker Classification (*Code on Social Security, 2020* / Rules 2026 / State Gig Acts — P1):** Confirm whether TRADe is an "aggregator" in our launch state (Rule 48 e-Shram reporting, 1–2% turnover contribution status, Karnataka/Telangana state boards) and review Rider Agreement + dispatch model against employee-misclassification risk (`T-014`, `T-018`).
7. **IT Intermediary Rules 2026 & E-Commerce Amendment Rules 2026 (P1 ahead of 1 Jan 2027):** Confirm whether B2B-only gating exempts TRADe from the 2026 E-Commerce Amendment Rules (dark-pattern self-audit, NCH) and validate 2h/3h takedown + SGI photo disclosure for IT Act s.79 safe harbour (`regulatory.md` Topic 6).

---

## C. Questions for Chartered Accountant (CA) (Requires Formal Sign-Off)

1. **GST Operator Registration & Section 52 TCS (0.5%) — P0:** Since TRADe riders collect COD cash and remit to sellers, confirm whether TRADe must obtain compulsory ECO + TCS registration (**CGST s.24(ix) / s.52**) from Re. 1 (even in pilot), and whether 0.5% TCS applies on gross phone price or seller-declared **Rule 32(5)** margin (`T-018`).
2. **Fee & Subscription GST Rates (18% Inclusive vs Exclusive) — P0:** Confirm 18% GST and SAC codes for ₹199 delivery, ₹250 buyer/seller platform fees, and ₹1,999 subscription, and whether published prices are GST-inclusive (net ₹592.37/order) or exclusive (`T-009`, `T-018`).
3. **Small Unregistered Dealers (*Notification No. 34/2023-CT*) — P1:** Confirm onboarding rules (PAN + GST Enrolment Number + ≤₹40L/₹20L + hard intra-state-only geo-fence) (`T-018`).
4. **Income-Tax Act, 2025 Cash Caps (*s.186* ₹2L/day & *s.36(4)* ₹10k/day, effective 1 Apr 2026) — P0:** Confirm whether s.186 applies to TRADe as collecting agent across multiple sellers, and sign off on our proposed **≤₹49,999/order** (or ≤₹1,50,000) and **<₹1,95,000/buyer/IST-day** COD caps, plus zero cash payouts to riders/sellers (`T-009`, `regulatory.md` Topic 5).
5. **RBI PA Master Direction & COD Hold Account — P0/P1:** Confirm keeping Razorpay OFF in pilot and using an authorised PA split-settlement product (e.g., Razorpay Route) for online launch, and confirm dedicated COD settlement account handling for 7-day seller holds (`T-010`, `T-018`).
6. **Entity Structure, Statutory Retention & Tablet Reward Tax — P0/P1:** Confirm Pvt Ltd vs LLP setup, 8-year tax/ledger retention period, and GST s.17(5)(h) / TDS u/s 194R treatment of the 100-buy Business Tablet (`T-014`, `T-018`).
