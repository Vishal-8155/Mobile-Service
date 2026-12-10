> **DISCLAIMER: Research summary, not legal or tax advice.**  
> Prepared on **2026-12-10** for the founders of **TRADe** (`e:\Mobile-Service`) to brief external legal counsel and a Chartered Accountant (CA). Every section separates **"Rule says"** (primary statutory/regulatory text) from **"Interpretation"** (application to TRADe's architecture, which requires counsel/CA confirmation).

---

# TRADe — Regulatory & Tax Briefing Pack

**Business model under review (from `audit/PRE_AUDIT_BRIEF.md`):**  
B2B used-mobile-phone marketplace in India; verified dealers buy/sell; admin-assigned riders collect phones from sellers and deliver to buyers; Cash on Delivery (COD = phone price + ₹199 buyer delivery fee + ₹250 buyer platform fee − promo); ₹250 seller platform fee; ₹1,999/yr dealer subscription; Razorpay/WhatsApp/SMTP currently inactive placeholders; 100-buy Business Tablet reward.

---

## Topic 1: IMEI & Resale Devices (Telecom Cyber Security Amendment Rules, 2025)

**Hypotheses addressed:** `H-01`, `F5`

* **Rule (with citation):**  
  * **Rule says:** Under the *Telecommunications Act, 2023* and the *Telecommunications (Telecom Cyber Security) Rules, 2024* as amended by the **Telecommunications (Telecom Cyber Security) Amendment Rules, 2025** (notified by the Department of Telecommunications [DoT] on **22 Oct 2025**), any entity dealing in the resale or refurbishment of used/refurbished IMEI-bearing telecom equipment must check ("scrub") each device's IMEI against the central blacklisted-IMEI database (CEIR / ICDR / Device Setu under the Sanchar Saathi ecosystem) **prior to resale**, and pay the fee specified on the portal per IMEI lookup. Tampering with an IMEI or possessing/dealing in devices with tampered/blacklisted IMEIs is a cognizable, non-bailable offence carrying up to **3 years imprisonment and/or ₹50 lakh fine**.
* **Applies to TRADe? Unclear (Likely Yes / High Risk)**  
  * **Interpretation:** Even if TRADe argues it is only a B2B marketplace intermediary and the *selling dealer* is the reselling entity, TRADe's riders take physical custody of the device, TRADe collects fees per transaction, and DoT notices warn that facilitators/buyers of stolen/blacklisted phones risk abetment exposure. There is **no de minimis or pilot exemption** in the 2025 Amendment Rules.
* **Engineering / process requirement:**  
  1. Capture 15-digit IMEI (with Luhn check-digit validation) + mandatory photo of `*#06#` screen at **listing creation**.  
  2. Integrate DoT ICDR / Device Setu (`icdr.ceir.gov.in`) IMEI-check API (or manual portal check + receipt upload during capped pilot) **before** a listing goes live, and re-verify at **rider pickup** before Pickup OTP is accepted.  
  3. Store immutable `imei_checks` audit record (IMEI, check timestamp UTC, API/portal reference ID, clean/blacklisted status, fee receipt).  
  4. Hard-block listing, pickup, and payout if IMEI is blacklisted, tampered, or mismatched between listing and pickup.
* **Question for counsel:**  
  * Does the 2025 Amendment Rules' obligation to scrub IMEIs against CEIR/ICDR fall on TRADe as a B2B marketplace facilitator, on the selling dealer, or both? What is the exact current per-IMEI lookup fee and onboarding/API sandbox process for a marketplace on `icdr.ceir.gov.in`?
* **Deadline / urgency:** **P0 — Immediate (In force since 22 Oct 2025; required before even a capped pilot).**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | DoT / eGazette | Telecommunications (Telecom Cyber Security) Amendment Rules, 2025 | 22 Oct 2025 | https://dot.gov.in · https://egazette.gov.in | 2026-12-10 |
| 2 | PIB (GoI) | Press releases on Telecom Cyber Security Amendment Rules & Sanchar Saathi | 2025 | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2193461 · https://pib.gov.in/PressReleasePage.aspx?PRID=2197140 | 2026-12-10 |
| 3 | DoT / CEIR | Sanchar Saathi / ICDR / CEIR Portal | 2025–2026 | https://sancharsaathi.gov.in · https://icdr.ceir.gov.in | 2026-12-10 |

---

## Topic 2: Stolen-Goods Exposure (BNS Section 317) & Law-Enforcement Runbook

**Hypotheses addressed:** `H-01`, `H-51`

* **Rule (with citation):**  
  * **Rule says:** **Section 317 of the Bharatiya Nyaya Sanhita, 2023 (BNS)** (replacing IPC ss. 410–414) criminalises dealing in "stolen property" (defined in s.317(1) as property transferred by theft, extortion, robbery, cheating, criminal misappropriation, or criminal breach of trust):
    * **s.317(2):** Dishonestly receiving or retaining stolen property knowing or having reason to believe it is stolen → up to **3 years imprisonment, fine, or both** (cognizable, non-bailable).
    * **s.317(4):** Habitually receiving or dealing in stolen property → **life imprisonment or up to 10 years + fine**.
    * **s.317(5):** Voluntarily assisting in concealing, disposing of, or making a trade of stolen property → up to **3 years, fine, or both**.
* **Applies to TRADe? Yes (Operational & Vicarious Risk)**  
  * **Interpretation:** If stolen phones circulate on TRADe without IMEI scrubbing and dealer KYC, police can seize devices in transit, summon founders/admins, or allege "reason to believe" / habitual facilitation under s.317(2)/(4)/(5).
* **Engineering / process requirement (Law-Enforcement Request Runbook):**  
  1. **Designate Nodal Officer** and publish `nodal@` / `legal@` contact for police/LEA notices (BNSS s.94 / court orders).  
  2. **Verify request authenticity** (official domain email, signed notice/FIR number, jurisdiction) before disclosing user data.  
  3. **Retain per-order Chain-of-Custody Bundle (5–8 years):** Seller KYC (PAN, GSTIN/Enrolment ID, shop geo-pin), Buyer KYC, IMEI check log + `*#06#` photo, Pickup/Handover/Return OTP logs, rider ID/selfie, timestamps, COD receipt. *(Note `H-19`: stripping EXIF from photos destroys timestamp/GPS evidence — store original EXIF hash/metadata server-side in a private admin-only bucket).*  
  4. **Account Freeze & Inventory Hold:** Admin ability to instantly freeze a dealer/device and preserve logs without tipping off the suspect unless legally permitted.
* **Question for counsel:**  
  * What minimum dealer KYC + IMEI verification standard establishes "good faith / no reason to believe" under BNS s.317 to protect TRADe and its riders from criminal liability if a seller lists a stolen phone?
* **Deadline / urgency:** **P0 — Before any real-money or physical device movement (Pilot & Public).**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | Ministry of Law & Justice | Bharatiya Nyaya Sanhita, 2023 — Section 317 | 2023 (in force 1 Jul 2024) | https://www.indiacode.nic.in · https://actsofindia.in | 2026-12-10 |

---

## Topic 3: GST — Operator Registration, TCS (s.52), Rule 32(5) & Small-Supplier Rules

**Hypotheses addressed:** `H-04`, `H-35`, `H-54`, `F6`

* **Rule (with citation):**  
  * **E-Commerce Operator (ECO) Registration & TCS:** **CGST Act, 2017 s.24(ix)** requires compulsory GST registration for ECOs required to collect TCS under **s.52**. Under **s.52** (rate reduced from 1% to **0.5%** effective **10 Jul 2024**: 0.25% CGST + 0.25% SGST, or 0.5% IGST), an ECO must collect TCS on the **net value of taxable supplies** made through it by other suppliers **where the consideration is collected by the operator**, and file **GSTR-8** by the **10th of the following month**.  
  * **Small-Supplier Exemption:** **CBIC Notification No. 34/2023-Central Tax** (effective 1 Oct 2023) exempts small suppliers of **goods** selling via an ECO from mandatory GST registration under s.24(ix) *only if*: (a) aggregate turnover ≤ ₹40L/₹20L (state threshold), (b) **intra-state supplies only** (zero inter-state), (c) single State/UT, (d) valid PAN, and (e) GST portal **Enrolment Number** obtained prior to supply.  
  * **Used Goods Margin Scheme:** **CGST Rules, 2017 Rule 32(5)** allows a registered second-hand goods dealer (who has not availed ITC on purchase) to pay GST only on the **margin** (selling price − purchase price; negative margin ignored).  
  * **E-Invoicing:** **Notification No. 10/2023-Central Tax** mandates IRN/QR e-invoicing for B2B invoices if Aggregate Annual Turnover (AATO) exceeds **₹5 crore**.  
  * **Service GST Rates:** Platform/facilitation fees, delivery/courier fees, and SaaS/marketplace subscriptions generally attract **18% GST** (SAC 998599 / 9968 / 9983).
* **Applies to TRADe? Yes**  
  * **Interpretation:**  
    1. **COD triggers TCS s.52:** Because TRADe's riders collect COD cash from buyers and TRADe remits to sellers, TRADe is collecting consideration on behalf of suppliers → **s.52 TCS (0.5%) and compulsory ECO/TCS registration under s.24(ix) likely apply from Re. 1** (even for a small pilot!).  
    2. **Invoice issuer:** The **selling dealer** issues the tax invoice for the used phone; TRADe issues tax invoices for its **₹250 buyer fee, ₹250 seller fee, ₹199 delivery fee, and ₹1,999 subscription**.  
    3. **Margin economics (`H-54`):** If ₹199 + ₹250 + ₹250 = ₹699 is *GST-inclusive* at 18%, net revenue to TRADe is **₹592.37** (₹106.63 GST).  
    4. **Rule 32(5) TCS mismatch:** Rule 32(5) applies to the *dealer's* GST liability on the phone, not TRADe's fees. If TRADe deducts 0.5% TCS on gross phone price while the dealer pays GST only on margin, excess TCS sits in the dealer's Electronic Cash Ledger.
* **Engineering / process requirement:**  
  1. Obtain TRADe's regular GSTIN + separate **TCS registration** before collecting consideration for third-party sellers.  
  2. Capture seller **GSTIN** OR **Notification 34/2023 Enrolment Number + PAN** during onboarding; **geo-fence intra-state-only** for Enrolment-Number sellers (hard-block cross-state orders).  
  3. Store all money in **integer paise** separating: (a) Phone Price (seller supply), (b) Buyer Platform Fee, (c) Buyer Delivery Fee, (d) Seller Platform Fee, (e) GST components, (f) TCS 0.5% deduction.  
  4. Automated GST tax-invoice PDF generator for TRADe's fees + subscription, and monthly **GSTR-8** data export.
* **Question for CA:**  
  * (1) Confirm s.52 TCS applies to rider-collected COD and whether TCS should be computed on gross phone value or seller-declared Rule 32(5) margin. (2) Confirm GST rate (18%) and SAC codes for ₹199 delivery, ₹250 platform fees, ₹1,999 subscription, and whether prices are GST-inclusive or exclusive. (3) Confirm GST/TDS treatment of the **100-buy Business Tablet reward (`H-52`)**.
* **Deadline / urgency:** **P0 — Before collecting COD or fees in a live/paid pilot if s.24(ix) triggers.**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | GST Council | FAQs on TCS under Section 52 (0.5% rate w.e.f. 10 Jul 2024) | 2024 | https://www.gstcouncil.gov.in/sites/default/files/2024-02/faqs_tcs.pdf | 2026-12-10 |
| 2 | CBIC | CGST Act 2017 (ss. 24, 52) & CGST Rules 2017 Rule 32(5) | 2017–2026 | https://www.cbic.gov.in · https://cbic-gst.gov.in | 2026-12-10 |
| 3 | CBIC | Notification No. 34/2023-CT (Small ECO goods suppliers) & 10/2023-CT (₹5 Cr e-invoicing) | 2023 | https://www.cbic.gov.in | 2026-12-10 |

---

## Topic 4: RBI Payment Aggregator Master Direction (COD, Online & Seller Payouts)

**Hypotheses addressed:** `H-03`, `H-05`, `F7`

* **Rule (with citation):**  
  * **Rule says:** Under the **RBI Master Direction on Regulation of Payment Aggregators** (issued **15 Sep 2025**, updated **11 Nov 2026**), any non-bank entity that aggregates customer payments for merchants/marketplaces and settles funds to them is a Payment Aggregator (PA) requiring RBI authorisation and **₹15 crore net worth** at application (scaling to ₹25 crore). Marketplaces cannot pool online customer funds in their own operating accounts and disburse to third-party sellers. Split settlements through an authorised PA require direct PA–merchant KYC (CKYCR / Video KYC) and compliance with merchant-interface/turnover rules.
* **Applies to TRADe? Yes (for Online/Razorpay); Unclear/Nodal Risk for COD**  
  * **Interpretation:**  
    1. **Online Payments (Razorpay, currently inactive):** TRADe **must not** collect online payments into its own bank account and manually pay sellers later—that is unauthorised PA activity. TRADe must use an RBI-authorised PA's **marketplace split-settlement** product (e.g., Razorpay Route / Cashfree Easy Split) where the PA holds escrow and settles directly to KYC-verified sellers.  
    2. **COD Cash:** Physical COD collected by a marketplace/logistics rider and remitted to sellers is outside online PA-O licensing, *provided* TRADe does not create a stored-value wallet/PPI for dealers, does not commingle COD with operating funds, and settles strictly per a transparent payout schedule.
* **Engineering / process requirement:**  
  1. Keep Razorpay disabled until integrated with **authorised-PA split-settlement API** + sub-merchant KYC onboarding.  
  2. Build a **COD Cash-Custody Ledger**: track cash collected per rider, daily bank deposit proof, per-rider cash ceiling, and automated seller payout hold/release (e.g., T+N days after return window closes) via bank transfer/NEFT/IMPS.
* **Question for counsel / CA:**  
  * Does TRADe holding seller COD proceeds for a 3–7 day return window in a dedicated current/escrow account trigger any RBI PA/PPI concern, or is a dedicated "COD Settlement Account" + authorised-PA split settlement for online payments sufficient?
* **Deadline / urgency:** **P0 before enabling Razorpay (`H-05`); P1 for COD escrow/ledger controls (manual daily reconciliation acceptable in capped pilot).**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | Reserve Bank of India (RBI) | Master Direction on Regulation of Payment Aggregators | 15 Sep 2025 (upd. 11 Nov 2026) | https://rbi.org.in/Scripts/BS_ViewMasterDirections.aspx?Id=12896 | 2026-12-10 |

---

## Topic 5: Cash Rules under the Income-tax Act, 2025

**Hypotheses addressed:** `H-02`, `F10`

* **Rule (with citation):**  
  * **Rule says:** The **Income-tax Act, 2025** came into force on **1 April 2026**, replacing the Income-tax Act, 1961 while preserving the core anti-cash limits under new section numbers:
    * **Cash Receipt Cap — Section 186** *(formerly s.269ST)*: Prohibits any person from receiving **₹2,00,000 or more** in cash (a) in aggregate from a person in a day, (b) in respect of a single transaction, or (c) in respect of transactions relating to one event/occasion. **Penalty — Section 451** *(formerly s.271DA)*: **100% of the cash amount received** (reasonable-cause defence under **Section 470**, formerly s.273B).
    * **Cash Business Expenditure Disallowance — Section 36(4)** *(formerly s.40A(3))*: Disallows business expenditure paid in cash exceeding **₹10,000** per person per day (₹35,000 for goods-carriage transporters under **ss.36(5)/(6)**).
    * **Cash Loans/Deposits — Section 185 & Section 188** *(formerly ss.269SS & 269T)*: Prohibit accepting/repaying loans or deposits ≥ **₹20,000** in cash (100% penalty under **ss.450 / 453**).
* **Applies to TRADe? Yes (Direct 100% Penalty Risk on High-Value COD)**  
  * **Interpretation:** A B2B buyer dealer ordering flagship phones or multiple units on COD in one day can easily hit **₹2,00,000**, triggering a **100% penalty** on TRADe (or the seller) under **s.186 / s.451**. Likewise, paying any rider or vendor > ₹10,000/day in cash is disallowed under **s.36(4)**.
* **Engineering / process requirement:**  
  1. Enforce a **hard server-side COD cap** on checkout:  
     * *Recommended for CA sign-off:* **₹49,999** (or **₹1,50,000** max) **per order**, AND **< ₹1,95,000 aggregate COD per buyer dealer per IST calendar day** (avoiding UTC/IST day-boundary bugs, `G9`).  
     * Plus a **per-rider cash-in-hand cap** (e.g., **₹50,000**) before mandatory bank deposit (theft/robbery mitigation).  
  2. Force digital payment (UPI/bank transfer via authorised PA) for orders above the COD cap.  
  3. All seller payouts and rider payouts strictly via bank transfer/UPI — **zero cash payouts**.
* **Question for CA:**  
  * Under **s.186 of the Income-tax Act, 2025**, does the ₹2,00,000/day cash cap apply to TRADe as the collecting agent across multiple sellers on the same day, or per seller-buyer pair? Please approve our proposed **per-order COD cap** and **per-buyer-per-IST-day COD cap**.
* **Deadline / urgency:** **P0 — Before accepting any COD order (Pilot & Public).**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | Income Tax Dept / eGazette | Income-tax Act, 2025 (effective 1 Apr 2026) — ss. 36(4)–(6), 185, 186, 188, 450–453, 470 | 2025–2026 | https://www.incometaxindia.gov.in · https://egazette.gov.in | 2026-12-10 |

---

## Topic 6: Consumer Protection (E-Commerce) Rules, CCPA Dark Patterns & IT Intermediary Rules

**Hypotheses addressed:** `H-06`, `H-07`, `F4`

* **Rule (with citation):**  
  * **Consumer Protection Act, 2019 s.2(7) & E-Commerce Rules, 2020 + Amendment Rules, 2026:** s.2(7) excludes purchases for "resale or commercial purpose" (except self-employment livelihood). However, **E-Commerce Rules, 2020** (and the **Consumer Protection (E-Commerce) (Amendment) Rules, 2026**, effective **1 Jan 2027**) mandate Grievance Officer disclosure, seller identity/address/GSTIN display, clear return/refund terms, **binding dark-pattern prohibitions + annual self-audit certificate**, sponsored-listing labels, 30-day "prior price" display for discounts, and National Consumer Helpline (NCH) convergence. CCPA also enforces against misleading listings even on B2B platforms.  
  * **IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 as amended on 10 Feb 2026 (effective 20 Feb 2026):** Requires due diligence, Grievance Officer, **3-hour takedown** for court/govt orders, **2-hour takedown** for urgent/NCII/deepfake violations, and **Synthetically Generated Information (SGI)** user disclosure & labelling. Non-compliance forfeits **IT Act s.79 safe harbour**.  
  * **DPDP Act, 2023 & DPDP Rules, 2025** (notified 13 Nov 2025; core duties from **~13 May 2027**): Privacy notice, granular consent, reasonable security safeguards, **72-hour** breach notification to Data Protection Board, 90-day grievance resolution.
* **Applies to TRADe? Yes (IT Rules & DPDP apply regardless of B2B; E-Commerce Rules partially/prudentially)**  
  * **Interpretation:** While pure B2B dealers are not "consumers" under s.2(7), small sole-proprietor shops may claim "self-employment" livelihood, and **IT Intermediary Rules 2026 + DPDP Rules 2025 apply to all intermediaries/data fiduciaries**.
* **Engineering / process requirement:**  
  1. Publish **Grievance Officer** name, email, and SLA in app footer & `/display`.  
  2. Display **verified seller legal name, city/address, and GSTIN/Enrolment No.** on order/invoice screens.  
  3. Audit UI for dark patterns (no fake urgency timers, no pre-checked consent/fee boxes); add a simple AI/edited-photo disclosure checkbox on phone listing upload for SGI compliance.  
  4. Implement **2h/3h content-takedown admin action**, DPDP data-export/erasure endpoints, and **72h breach-notification runbook**.
* **Question for counsel:**  
  * Confirm whether TRADe's B2B-only gating (verified dealers) exempts it from the **2026 E-Commerce Amendment Rules** (effective 1 Jan 2027) or if sole-proprietor dealers create hybrid exposure requiring the annual dark-pattern self-audit and NCH integration.
* **Deadline / urgency:** **P1 for Grievance Officer, seller display & IT Rules takedown; 1 Jan 2027 for E-Commerce Amendment Rules; 13 May 2027 for DPDP Rules.**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | Dept of Consumer Affairs / PIB | Consumer Protection (E-Commerce) Rules, 2020 & Amendment Rules, 2026 | 2020 / 2026 | https://doca.gov.in · https://pib.gov.in | 2026-12-10 |
| 2 | MeitY / PIB | IT (Intermediary Guidelines and Digital Media Ethics Code) Amendment Rules, 2026 | 10 Feb 2026 | https://www.meity.gov.in · https://pib.gov.in | 2026-12-10 |
| 3 | MeitY / Legal500 / KPMG | DPDP Rules, 2025 | 13 Nov 2025 | https://www.legal500.com/intelligence/india/privacy/a-closer-look-at-the-dpdp-rules-2025 | 2026-12-10 |

---

## Topic 7: Labour — Code on Social Security 2020, Rules 2026 & State Gig Laws

**Hypotheses addressed:** `H-08`, `H-46`, `F8`

* **Rule (with citation):**  
  * **Rule says:** The **Code on Social Security, 2020** came into force on **21 Nov 2025**, and the **Social Security (Central) Rules, 2026** were notified on **8 May 2026**. Under **Rule 48 & Rule 49**, aggregators in Seventh Schedule categories (including e-marketplaces and logistics/delivery) must register gig/platform workers on the central portal (e-Shram) and report joiners, exits, and monthly updates. **Section 114** provides for aggregator contributions of **1–2% of annual turnover (capped at 5% of worker payouts)**, though exact contribution rates/start dates were **not yet notified as of Oct 2026** (counsel to verify latest Gazette).  
  * **State Laws:** **Karnataka Platform-Based Gig Workers (Social Security and Welfare) Act** and **Telangana Platform Based Gig Workers Act** (with 2026 rules) mandate state Welfare Board registration, state welfare fees, accident/health coverage expectations, and algorithmic transparency/grievance mechanisms.
* **Applies to TRADe? Yes / High Misclassification Risk**  
  * **Interpretation:** Currently, TRADe admins manually assign every rider (`H-46`), fix the ₹199 delivery fee, and enforce OTP/selfie SOPs. If riders work exclusively or under tight shift/route control, they risk being reclassified as **employees** (triggering minimum wage, PF, ESIC, gratuity) rather than independent gig/platform workers.
* **Engineering / process requirement:**  
  1. Collect rider **Aadhaar, PAN, e-Shram UAN (if any), and bank details** at onboarding.  
  2. Build a **monthly rider-roster CSV export** (joiners, exits, payouts) for Rule 48 / state Welfare Board filings.  
  3. Add **rider accident-insurance policy number & expiry** tracking in admin rider profile.  
  4. Allow riders to accept/reject assignments (non-exclusivity) to reduce employee-misclassification risk.
* **Question for counsel:**  
  * (1) In our launch state(s), is TRADe an "aggregator" under the Code on Social Security / Karnataka or Telangana Gig Workers Acts, and have s.114 contribution rates been notified? (2) Review our Rider Agreement and manual-dispatch workflow to mitigate employee misclassification.
* **Deadline / urgency:** **P1 before public launch (P0 if operating in Karnataka/Telangana with active state Welfare Board registration).**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | Ministry of Labour / PIB | Code on Social Security, 2020 & Social Security (Central) Rules, 2026 | Nov 2025 / May 2026 | https://pib.gov.in/PressReleasePage.aspx?PRID=2200767 | 2026-12-10 |
| 2 | Govt of Karnataka / Telangana | State Platform-Based Gig Workers Acts & Rules | 2024–2026 | https://labour.karnataka.gov.in · https://www.telangana.gov.in | 2026-12-10 |

---

## Topic 8: E-Waste & Refurbishment (E-Waste (Management) Rules, 2022)

**Hypotheses addressed:** `H-01`, `H-50`

* **Rule (with citation):**  
  * **Rule says:** Under the **E-Waste (Management) Rules, 2022** (in force **1 Apr 2023**), entities that repair, recondition, upgrade, or assemble used electronics for resale qualify as **"Refurbishers" (Rule 3(1)(zd))** and must obtain **5-year CPCB registration** on `eprewastecpcb.in`, deal only with registered entities/recyclers, store e-waste ≤ 180 days, and file quarterly/annual returns. Pure retailers/dealers who buy and sell finished/working phones without repairing or altering them do not need Refurbisher registration.
* **Applies to TRADe? No (for TRADe as pure marketplace); Yes (for refurbishing Dealers)**  
  * **Interpretation:** Provided TRADe never repairs, opens, or refurbishes phones itself, TRADe is not a Refurbisher. However, dealers on TRADe who actively refurbish phones must hold CPCB Refurbisher registration.
* **Engineering / process requirement:**  
  1. Add a **Seller Onboarding Declaration** confirming whether the dealer repairs/refurbishes devices (and capture CPCB Refurbisher Registration ID if yes).  
  2. Prohibit listing of dead/scrap/e-waste phones on TRADe.
* **Question for counsel:**  
  * Confirm that TRADe as a pure B2B marketplace (with no repair/refurbishment activity) has no CPCB registration duty under the E-Waste Rules, 2022, and whether TRADe must verify sellers' CPCB Refurbisher IDs.
* **Deadline / urgency:** **P2 (Onboarding checkbox is a quick P1 hygiene win).**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | CPCB / MoEFCC | E-Waste (Management) Rules, 2022 & EPR Portal | 2022 (in force Apr 2023) | https://cpcb.gov.in · https://eprewastecpcb.in | 2026-12-10 |

---

## Topic 9: Contracts, Click-Wrap Enforceability & Consent Records

**Hypotheses addressed:** `H-06`, `H-07`, `F4`

* **Rule (with citation):**  
  * **Rule says:** **IT Act, 2000 Section 10A** validates electronic contracts; **Indian Contract Act, 1872** requires free consent, lawful object, and no unconscionable terms; **Bharatiya Sakshya Adhiniyam, 2023 (BSA)** requires an electronic-record admissibility certificate (mirroring s.65B Evidence Act) for server logs; **Indian Stamp Act, 1899 / State Stamp Acts** (s.35) can render unstamped commercial agreements inadmissible until duty + penalty are paid; **DPDP Act, 2023** requires **unbundled, granular, revocable consent** (no single bundled "Terms + Privacy" checkbox).
* **Applies to TRADe? Yes**  
  * **Interpretation:** Currently only a "Welcome Agreement" is mentioned (`H-07`). Without 7 distinct legal documents and an immutable consent ledger, TRADe cannot enforce fee/return terms, defend rider contractor status, or prove DPDP compliance.
* **Engineering / process requirement:**  
  1. Draft and publish **7 core legal documents**: (1) Platform Terms of Service, (2) DPDP Privacy Notice, (3) Dealer (Buyer/Seller) Agreement, (4) Delivery Rider Agreement, (5) Return, Refund & Dispute Policy, (6) IMEI / Stolen-Goods & Acceptable Use Policy, (7) Grievance & LEA Policy.  
  2. Implement **unbundled click-wrap** (separate checkboxes for Contract/ToS vs DPDP Privacy Notice).  
  3. Create immutable **`consent_logs` table** in Postgres: `user_id`, `doc_type`, `doc_version`, `doc_sha256`, `accepted_at_utc`, `ip_address`, `user_agent` (for BSA admissibility + DPDP proof).
* **Question for counsel:**  
  * Draft/review the 7 legal documents and advise whether state stamp duty (e-stamping) is required on our B2B **Dealer Agreement** or **Rider Agreement** in our launch state.
* **Deadline / urgency:** **P0 — Core ToS, Privacy Notice, Dealer & Rider Agreements before Pilot; full 7-doc suite before Public Launch.**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | India Code | Information Technology Act, 2000 (s.10A) & Bharatiya Sakshya Adhiniyam, 2023 | 2000 / 2023 | https://www.indiacode.nic.in | 2026-12-10 |

---

## Topic 10: Entity Structure & Licences

**Hypotheses addressed:** `H-05`, `H-17`, `H-51`

* **Rule (with citation):**  
  * **Rule says:** Opening a commercial current/settlement account and onboarding with an RBI-authorised Payment Aggregator (Razorpay/Cashfree) requires a registered business entity (Pvt Ltd / LLP / Proprietorship with GSTIN). Operating premises require state **Shops & Establishments Act** registration and municipal **Trade Licence**. Sending transactional SMS/OTPs in India requires **TRAI DLT registration** (TCCCPR, 2018). Optional/protective: **Udyam Registration** (MSME), **Trademark** for "TRADe" (Classes 35, 39, 42).
* **Applies to TRADe? Yes**  
  * **Interpretation:** Launching as an unincorporated personal project exposes founders to unlimited personal liability (especially on BNS/COD/tax risks) and blocks PA/bank onboarding. Placeholder WhatsApp/SMTP (`H-17`) also cannot go live in India without DLT/WhatsApp Business verification.
* **Engineering / process requirement:**  
  1. Display legal entity name, CIN/LLPIN, registered address, and GSTIN in app footer / `/display`.  
  2. Complete **TRAI DLT** + SMS/WhatsApp Business template approval before enabling OTP delivery.
* **Question for counsel / CA:**  
  * Confirm entity incorporation status (Pvt Ltd vs LLP), state Shops & Establishments + Trade Licence applicability for our office/hub, and initiate Trademark search/filing for "TRADe".
* **Deadline / urgency:** **P0 — Entity + bank account + DLT before paid launch.**
* **Sources:**

| # | Publisher | Document / Title | Date | URL | Retrieved |
|---|---|---|---|---|---|
| 1 | MCA / TRAI / IP India | Companies Act 2013 / LLP Act 2008; TRAI TCCCPR 2018 (DLT); Trade Marks Act 1999 | 1999–2026 | https://www.mca.gov.in · https://www.trai.gov.in · https://ipindia.gov.in | 2026-12-10 |

---

## Topic 11: Pilot-Specific Relief (Capped Pilot vs Public Launch)

* **Rule (with citation):**  
  * **GST:** If TRADe collects consideration for third-party sellers (COD or online), **s.24(ix) + s.52 TCS has no turnover threshold** (applies from Re. 1). *Relief:* Selling dealers on TRADe can avoid full GSTIN if they stay **intra-state only, ≤ ₹40L/₹20L**, and obtain a GST **Enrolment Number** under **Notification No. 34/2023-CT**.  
  * **Telecom Cyber Security Rules 2025 (IMEI):** **No pilot exemption** — IMEI scrubbing is mandatory for every resale transaction.  
  * **Income-tax Act 2025 (s.186):** **No pilot exemption** — ₹2L/day cash cap applies to every transaction.  
  * **RBI PA Master Direction:** **No sandbox exemption** for pooling online funds — avoided by keeping Razorpay **OFF** during pilot (or using authorised-PA split settlement).  
  * **DPDP Rules 2025 & E-Commerce Amendment Rules 2026:** Core enforcement dates are **~13 May 2027** (DPDP) and **1 Jan 2027** (E-Commerce Amendment Rules), giving short-term runway for full automation if baseline privacy/grievance controls are in place.
* **Applies to TRADe? Yes (Narrows what can be deferred to Public Launch)**

---

## Legal-Readiness Gate: Pilot Launch vs Public Launch

### Gate A — Mandatory BEFORE Capped Pilot (P0 Blockers)
1. **Entity & Bank Account:** Incorporated entity (Pvt Ltd/LLP) + dedicated current account (no personal founder accounts).
2. **IMEI Scrubbing:** Mandatory IMEI capture + `*#06#` photo + DoT ICDR/CEIR check before listing & pickup (manual portal check + receipt upload is acceptable in a <20 order/day pilot; API required for public).
3. **COD Cash Caps:** Hard server-side COD cap (CA-approved, e.g., **≤ ₹49,999/order** and **< ₹1,95,000/buyer/IST day**) + daily rider cash deposit reconciliation.
4. **Online Payments:** Keep Razorpay **OFF** in pilot unless integrated with an RBI-authorised PA's **split-settlement** product.
5. **GST & TCS:** Confirm with CA whether pilot COD triggers immediate **s.24(ix) + s.52 TCS registration**; if yes, register before collecting ₹1 of third-party COD.
6. **Core Contracts & Consent Log:** Click-wrap ToS, DPDP Privacy Notice, Dealer Agreement, Rider Agreement, and `consent_logs` table.
7. **Stolen-Goods / LEA Runbook:** Nodal officer email + order chain-of-custody retention.

### Gate B — Mandatory BEFORE Public Launch (P1)
1. **Automated ICDR/CEIR IMEI API** integration (replacing manual pilot checks).
2. **RBI-Authorised PA Split-Settlement** (e.g., Razorpay Route) with sub-merchant KYC.
3. **Full GST Automation:** GSTR-8 monthly export, automated tax invoices for ₹199/₹250/₹1,999 fees, Notification 34/2023 Enrolment ID validation + intra-state geo-fencing.
4. **Labour Compliance:** Rider Aadhaar/e-Shram capture, Rule 48 monthly roster export, accident insurance tracking, and state Gig Workers Board registration (if in KA/TS).
5. **IT Rules 2026 & E-Commerce 2026:** 2h/3h takedown workflow, SGI photo disclosure toggle, Grievance Officer + seller legal-name/GSTIN display, dark-pattern audit (ahead of **1 Jan 2027**).
6. **TRAI DLT** registration for live SMS/WhatsApp OTPs + **Shops & Establishments / Trade Licence** + **Trademark** filing.

---

## One-Page Question List for the Lawyer

1. **IMEI / Telecom Rules 2025:** Does the mandatory pre-resale IMEI check under the *Telecom Cyber Security Amendment Rules, 2025* bind TRADe as a B2B marketplace facilitator, our selling dealers, or both? What is the exact per-check fee and onboarding path on `icdr.ceir.gov.in`?
2. **Stolen Goods (BNS s.317):** What minimum dealer KYC + IMEI verification + pickup SOP establishes "good faith" so TRADe and its riders are shielded under BNS s.317 if a seller lists a stolen phone?
3. **RBI Payment Aggregator Rules:** If TRADe holds rider-collected COD funds for a 3–7 day return window before bank-transferring to the seller, does that trigger any RBI PA/PPI restriction? Confirm that using Razorpay Route (split settlement) for online payments avoids PA licensing.
4. **Labour / Gig Workers:** In our launch state(s), is TRADe an "aggregator" under the *Code on Social Security, 2020* / *Central Rules 2026* (Rule 48) or state laws (Karnataka/Telangana)? Have s.114 contribution rates been notified? Please review our Rider Agreement and manual-dispatch model to prevent employee misclassification.
5. **B2B vs Consumer & IT Rules 2026:** Does B2B-only dealer gating exempt TRADe from the *Consumer Protection (E-Commerce) Amendment Rules, 2026* (effective 1 Jan 2027), or do sole-proprietor dealers create hybrid exposure? Confirm our takedown/SGI workflow satisfies the *IT Intermediary Amendment Rules, 2026* (s.79 safe harbour).
6. **Contracts & Stamp Duty:** Please draft/review our 7-document suite (ToS, DPDP Privacy Notice, Dealer Agreement, Rider Agreement, Return/Dispute Policy, IMEI/Stolen-Goods Policy, Grievance/LEA Policy) and confirm whether state stamp duty applies to electronic B2B Dealer or Rider agreements.
7. **E-Waste & Entity/Licences:** Confirm TRADe has no CPCB Refurbisher duty under the *E-Waste Rules, 2022* (and whether we must collect sellers' CPCB IDs). Advise on Shops & Establishments, Trade Licence, and Trademark (Classes 35/39/42) for "TRADe".

---

## One-Page Question List for the Chartered Accountant (CA)

1. **GST Operator Registration & TCS (s.52):** Since TRADe's riders collect COD cash from buyers and remit to sellers, confirm whether TRADe must obtain compulsory ECO + TCS registration under **s.24(ix) / s.52** from Day 1 (even in a small pilot), and whether 0.5% TCS is computed on gross phone value or seller-declared **Rule 32(5)** margin.
2. **Small Sellers (Notification 34/2023-CT):** Confirm our onboarding rules for unregistered dealers: PAN + GST portal **Enrolment Number**, turnover ≤ ₹40L/₹20L, and hard **intra-state-only** geo-fencing.
3. **Fee & Subscription GST Rates / Pricing:** Confirm **18% GST** (and exact SAC codes) on our ₹199 delivery fee, ₹250 buyer fee, ₹250 seller fee, and ₹1,999/yr subscription. Confirm whether our published prices are **GST-inclusive** (reducing net fee revenue from ₹699 to ₹592.37/order) or **exclusive**.
4. **Invoicing & GSTR-8:** Confirm that the **selling dealer** issues the phone sale invoice while TRADe issues tax invoices only for its fees/subscription, and review our monthly **GSTR-8** reconciliation format (due 10th of next month).
5. **Income-tax Act, 2025 Cash Caps (ss.186 & 36(4)):** Under **s.186** (effective 1 Apr 2026, replacing s.269ST), does the **₹2,00,000/day** cash-receipt cap apply to TRADe as collecting agent across multiple sellers, or per buyer–seller pair? Please sign off on our proposed **per-order COD cap** (e.g., ₹49,999) and **per-buyer-per-IST-day COD cap** (< ₹1,95,000), and confirm zero cash payouts to riders/sellers (**s.36(4)** ₹10,000 cap).
6. **Business Tablet Reward (`H-52`):** What is the GST (deemed supply / promotional gift / ITC reversal) and Income Tax (TDS on business promotion/perquisite) treatment of the **100-completed-buys Business Tablet** reward?
7. **Entity & Accounting Setup:** Recommend optimal entity structure (Pvt Ltd vs LLP), chart of accounts for separating COD client monies from operating revenue, and e-invoicing readiness (₹5 Cr AATO threshold).
