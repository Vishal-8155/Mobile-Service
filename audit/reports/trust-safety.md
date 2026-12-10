# TRADe — Trust & Safety Audit Report

**Auditor:** Trust & Safety Lead (Electronics Resale Fraud Operations)  
**Date:** 2026-12-10  
**Scope:** Threat model, IMEI/device-lock controls (H-01, H-50), inspection & custody protocol, EXIF/evidence handling (H-19), dealer KYC depth (H-51), risk scoring, reward/fee abuse (H-52, H-53), returns/disputes (H-34), and Law Enforcement runbook.  
**Ground rules:** Read-only audit of repository source; no production Supabase/Vercel access; no secrets printed.

---

## Executive Summary

TRADe is launching a B2B used-smartphone COD marketplace with zero device-identity tracking, zero lock checks, and an exploitable promo/reward loop:
1. **No IMEI capture or blacklist check (P0, H-01):** Phones are tracked only by `modelName` (e.g., `"iPhone 13"`). Under the **Telecom Cyber Security Amendment Rules, 2025** (in force 22 Oct 2025), reselling without checking IMEI against the central blacklist creates direct criminal/regulatory exposure and enables stolen-phone laundering and part/device swaps.
2. **Wash-trading & negative-margin promo exploit (P0, H-52):** During the Monthly Offer (`1st–2nd Sunday IST`), a ₹1,000 listing yields `buyerTotal = ₹224` and `sellerPayout = ₹750` (**₹526 net cash extraction per order**), and `/rewards` counts `status = "COMPLETED"` orders even if returned (`returnStatus != "NONE"`), letting two colluding dealers farm the 100-buy Business Tablet at a profit.
3. **Broken return/custody & EXIF evidence erasure (P1, H-19, H-34, H-50):** `ReturnStatus` dead-ends at `PICKED_UP` (never `COMPLETED`), `LedgerEntry` rows are never reversed on cancel/return, and `/api/upload` strips EXIF from *all* uploads (including return/condition evidence) while storing KYC IDs and catalog photos in the same unauthenticated `catalog/` path.
4. **Good control verified (do not break):** `src/app/orders/[id]/page.tsx:219-256` masks seller identity from buyers (`TRADe Verified Stock`) and buyer identity from sellers (`TRADe Fulfillment`), and `src/app/delivery/page.tsx:84-88` locks buyer address/phone until `pickupVerifiedAt` is set.

---

## 1. Threat Model Table

| Actor | Attack | Likelihood | Impact | Existing Control (Code Ref) | Gap | Recommended Control | Cost to Honest Users |
|---|---|---|---|---|---|---|---|
| **Rogue Seller / Fence** | List & sell stolen/blacklisted or EMI-locked phone; collect COD payout before lock triggers | High | Critical (criminal liability, 100% buyer loss) | None. `Product` has no `imei`, `imeiHash`, or lock attestation (`prisma/schema.prisma:155-188`). | No IMEI capture, no DoT/CEIR blacklist check, no iCloud/FRP/MDM/EMI lock gate. | Mandatory 15-digit IMEI + Luhn + CEIR/blacklist API check at listing; `*#06#` & lock-free check at pickup. | ~60s at listing + ~90s at pickup; ₹1–₹10/check. |
| **Colluding Buyer + Seller** | Wash-trade ₹500–₹1,000 phones during Monthly Offer to extract ₹526/order & farm 100-buy Tablet | High | Critical (direct cash drain + reward fraud) | `product.sellerId !== buyerId` (`src/app/api/orders/route.ts:119`). | Promo discount (`₹1,000`) applies to `₹500+` phones (`promo.ts:5`, `format.ts:16-21`); `/rewards` counts returned orders & same-pair loops (`rewards/page.tsx:37-39`). | Cap promo to `price >= ₹5,000` (or `<= 10%` of price); exclude returned/same-pair/low-value orders from rewards. | Zero cost to legitimate trades. |
| **Rogue Buyer** | Swap device or harvest OEM screen/battery within 7-day return window; return bricked/swapped unit | High | High (₹10k–₹80k/order loss) | 7-day return window (`orders/[id]/return/route.ts:6`); rider takes `conditionPhotoUrl` (`return-pickup/route.ts:9-14`). | No IMEI recorded at pickup/handover, no tamper-evident seal, no inspection checklist, EXIF stripped (`upload/route.ts:77`). | Serialized tamper-evident seal + IMEI `*#06#` match at pickup, handover, and return pickup; private unstripped evidence copy. | ~30s extra at handover/return; ₹3–₹5/seal. |
| **Fake / Shell Dealer** | Onboard with fake shop/GST/ID to launder stolen goods or abuse COD | Med | High (fraud ring, KYC breach) | Admin creates user + cash PIN (`admin/users/route.ts:150-186`). | `gstNumber`, `idProof`, `idProofPhoto`, `shopPhoto` are all optional (`admin/users/route.ts:33-39`); no GSTIN/PAN verification. | Mandatory GSTIN/PAN/Udyam + geo-tagged shop front photo + live selfie match; tiered caps for new dealers. | ~3 min one-time onboarding. |
| **Off-Platform Leaker** | Embed phone/shop name in listing photos, `billingPhoto`, or `description` to bypass ₹699 fees | Med | Med (revenue leakage) | Counterparty names hidden on `/orders/[id]` (`orders/[id]/page.tsx:219-256`). | `description` & `images` & `billingPhoto` unmoderated for phone numbers/shop stamps; riders see both parties post-pickup. | Regex block phone/UPI/URL in `description`; crop/blur shop header on `billingPhoto` in buyer view; track repeat-pair drop-off. | Negligible (automated check). |
| **Compromised / Rogue Rider** | Steal collected phone or COD cash; collude in return swap | Med | High (asset + cash loss) | Pickup/Handover OTP (6-digit, 5 tries) (`delivery/orders/[id]/verify/route.ts:12-17`). | No COD cash-custody cap, no IMEI/seal scan by rider, no rider liability/deposit ledger. | Rider COD cap (e.g., ₹50k), mandatory `*#06#` + seal photo at pickup/handover, daily cash reconciliation. | ~60s per stop. |
| **External Scraper / Insider** | Harvest dealer KYC IDs (`idProofPhoto`, `shopPhoto`) from public upload URLs | High | Critical (DPDP breach, identity theft) | Random UUID filenames (`upload/route.ts:78`). | `/api/upload` stores all files in `catalog/` (`upload/route.ts:79`); `/api/upload/[...path]` serves without auth (`upload/[...path]/route.ts:12-49`). | Separate private `kyc-evidence` bucket with short-lived signed URLs + admin-only access logging. | Zero user friction. |

---

## 2. Findings (Brief §4 Format)

### F-TS-001 — No IMEI capture, uniqueness, or blacklist check (Telecom Cyber Security Rules 2025)
Severity: P0 · Type: Missing capability / Legal-reg question · Confidence: High · Pilot-OK: N  
Hypothesis: H-01 → CONFIRMED  
Evidence: `prisma/schema.prisma:155-188` (`Product` model has `modelName`, `brandId`, `ram`, `storage`, `condition`, `billingPhoto`, but zero IMEI/serial fields); `src/backend/lib/listing-validation.ts:4-29` (`listingSchema` has no `imei` field); `src/app/api/seller/listings/route.ts:44-58` (deduplicates only on `modelName`, blocking two honest sellers from listing the same model name, e.g. `"iPhone 13"`, while never checking IMEI).  
Impact: Under the **Telecom Cyber Security Amendment Rules, 2025** (Brief §6 F5, in force 22 Oct 2025), entities dealing in resale/refurbished devices must verify each device's IMEI against the central blacklisted-IMEI database before resale. Shipping without IMEI capture & blacklist checks exposes TRADe and its founders to regulatory/criminal liability for stolen-device resale, plus 100% financial loss on device-swap disputes.  
Failure/exploit path:
1. Seller lists a stolen/blacklisted phone under generic `modelName`.
2. Admin approves listing visually from photos (`admin/listings/[id]/route.ts:105-114`).
3. Rider picks up and delivers with OTP only; no IMEI is ever logged.
4. Police/DoT block the IMEI or seize the device from the buyer; TRADe has no pre-sale check record.  
Fix (concept): Add `imei` (encrypted/masked in public views, `imeiHash` unique across active/reserved listings), Luhn + TAC validation in `listingSchema`, and a central blacklist check gate before `PUBLISHED` status; verify `*#06#` at pickup, handover, and return.  
Verify by: Integration test rejecting invalid Luhn IMEI, duplicate active `imeiHash`, and mocked-blacklisted IMEI from reaching `PUBLISHED`.

---

### F-TS-002 — Monthly Offer promo + min price creates negative-margin cash extraction & reward wash-trading
Severity: P0 · Type: Bug / Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-52 → CONFIRMED  
Evidence:
- `src/backend/lib/listing-validation.ts:16`: `price: z.coerce.number().int().min(500, ...)`
- `src/backend/lib/promo.ts:3-5`: `PROMO_DELIVERY_FEE = 99`, `PROMO_PLATFORM_FEE = 125`, `PROMO_MOBILE_DISCOUNT = 1000` (active 1st to 2nd Sunday IST every month).
- `src/backend/lib/format.ts:12-31`: `promoDiscount = Math.min(1000, productPrice)`, `buyerTotal = discountedPrice + deliveryFee + platformFee`, `sellerPayout = Math.max(0, productPrice - PLATFORM_FEE)` (note: uses `PLATFORM_FEE = 250`, not `125`).
- `src/app/rewards/page.tsx:37-39`: `prisma.order.count({ where: { buyerId: user.id, status: "COMPLETED" } })`.  
Impact: During the Monthly Offer (~10–14 days every month), a ₹1,000 listing charges the buyer `₹0 + ₹99 + ₹125 = ₹224` COD while crediting the seller `₹1,000 - ₹250 = ₹750` — a **₹526 net cash loss per order** to TRADe. Colluding dealers can extract ₹52,600 in cash *plus* a free Business Tablet in 100 wash trades. Even outside the promo window, returned orders still have `status = "COMPLETED"`, so a buyer can return every order and still unlock the Tablet.  
Failure/exploit path:
1. Colluding Dealer A lists a junk ₹1,000 phone during 1st–2nd Sunday IST.
2. Colluding Dealer B buys it; rider collects ₹224 COD; Dealer A accrues ₹750 payout (net +₹526).
3. Repeat 100 times (or return orders outside promo): `rewards/page.tsx` counts all `status = "COMPLETED"` orders regardless of `returnStatus`, unlocking the Business Tablet.  
Fix (concept): Enforce minimum price for promo eligibility (e.g. `price >= 5000`) and cap promo discount to `<= 10%` of `price`; exclude orders with `returnStatus != "NONE"`, same buyer-seller pairs (>2/month), and orders below a minimum value from `/rewards`.  
Verify by: Unit tests on `calculateOrderFees(500)` and `calculateOrderFees(1000)` during promo window asserting `buyerTotal >= sellerPayout + deliveryFee`, plus reward-count query tests excluding returned/reciprocal orders.

---

### F-TS-003 — No device lock checks (iCloud Activation Lock, Google FRP, MDM, EMI/Finance Lock)
Severity: P0 · Type: Missing capability · Confidence: High · Pilot-OK: N  
Hypothesis: H-50 → CONFIRMED  
Evidence: `prisma/schema.prisma:155-188` (`Product` has no lock-status fields); `src/backend/lib/listing-validation.ts:4-29`; `src/app/api/delivery/orders/[id]/verify/route.ts:59-180` (pickup verification checks only 6-digit OTP, no device-state or lock verification).  
Impact: An iCloud-locked iPhone, FRP-locked Android, or EMI-financed phone (Samsung Finance+ / Bajaj Finserv / Knox Guard) is bricked or remotely locked days after delivery. Because COD is collected at handover and 7-day returns are buyer-initiated, TRADe absorbs the dispute cost or loses dealer trust immediately.  
Failure/exploit path:
1. Seller lists a financed or FRP/iCloud-locked phone (photos show home screen before reset or bypass).
2. Rider collects phone with OTP only.
3. Buyer factory-resets or connects to Wi-Fi; Activation Lock / Knox Guard / EMI lock triggers.
4. Buyer demands return; seller claims buyer locked it.  
Fix (concept): Require seller lock-free attestation at listing + rider 90-second pickup verification (Settings > Account empty, Find My OFF, no MDM profile, factory-reset welcome screen or clean Setup) recorded with timestamped photo.  
Verify by: Pickup API requires `inspectionChecklist` JSON + seal ID before transitioning to `COLLECTED`.

---

### F-TS-004 — Return workflow dead-ends at `PICKED_UP` and `LedgerEntry` is never reversed on cancel/return
Severity: P1 · Type: Bug / Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-34 → CONFIRMED  
Evidence:
- `prisma/schema.prisma:51-59`: `ReturnStatus` defines `NONE, REQUESTED, APPROVED, REJECTED, PICKUP_ASSIGNED, PICKED_UP, COMPLETED`.
- `src/app/api/delivery/orders/[id]/return-pickup/route.ts:110`: sets `returnStatus: "PICKED_UP"`. Codebase search across `src/` shows **no route** ever sets `returnStatus: "COMPLETED"` or handles seller return-handover OTP / refund / clawback.
- `src/app/api/orders/route.ts:184-213`: creates 4 `LedgerEntry` rows (`BUYER_ORDER_TOTAL`, `SELLER_PAYOUT_ACCRUAL`, `DELIVERY_FEE`, `PLATFORM_FEE`) at order *creation*, and neither `src/app/api/orders/[id]/cancel/route.ts` nor `src/app/api/admin/orders/[id]/return/route.ts` creates reversing ledger entries.  
Impact: Cancelled orders leave phantom `SELLER_PAYOUT_ACCRUAL` and `PLATFORM_FEE` credits in `LedgerEntry`; return pickups remain permanently stuck in `PICKED_UP` with no seller handover proof, no refund execution record, and no fee-allocation rule (who pays reverse delivery ₹199?).  
Failure/exploit path:
1. Buyer places order → `LedgerEntry` credits seller payout & platform fee.
2. Buyer cancels pre-pickup (or completes 7-day return) → `LedgerEntry` is never reversed; return never reaches `COMPLETED`.
3. Accounting/payouts overpay sellers for cancelled/returned orders.  
Fix (concept): Defer `SELLER_PAYOUT_ACCRUAL` until `COMPLETED` + return-window expiry (or reverse atomically on cancel/return), and add `return-complete` endpoint with seller handover OTP + admin/QC resolution (`REFUND_BUYER` vs `REJECT_RETURN`).  
Verify by: Integration test checking `SUM(LedgerEntry)` nets to 0 after cancel and correctly reflects return resolution.

---

### F-TS-005 — EXIF stripping erases dispute/custody evidence and KYC docs share public upload path
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-19 → CONFIRMED  
Evidence:
- `src/app/api/upload/route.ts:12`: `MAX_BYTES = 5 * 1024 * 1024` (exceeds Vercel's 4.5 MB default function body limit per Brief §6 F2).
- `src/app/api/upload/route.ts:77-79`: unconditionally runs `stripImageMetadata(rawBuffer, detected.ext)` and writes every upload to `opaqueFolder = "catalog"`.
- `src/app/api/upload/[...path]/route.ts:12-49`: serves files from `public/uploads` with **no authentication check** and `Cache-Control: public, max-age=31536000, immutable`.  
Impact: (1) Return condition photos (`returnConditionPhotoUrl`), pickup/handover evidence, and KYC IDs lose their EXIF capture timestamp/device metadata and are stored in the same public `catalog/` path without auth. (2) Uncompressed uploads between 4.5 MB and 5 MB fail with Vercel 413.  
Failure/exploit path:
1. Fraudulent buyer/rider uploads an old gallery photo for a return claim; server strips EXIF, making it indistinguishable from a live photo.
2. Any party with a guessed/leaked UUID URL (or public bucket listing) can fetch dealer `idProofPhoto` or `shopPhoto` without auth.  
Fix (concept): Split upload into `purpose = "catalog"` (public, EXIF-stripped) vs `purpose = "evidence" | "kyc"` (private bucket, signed URLs, server-recorded `uploadedAt` + `uploaderId` + optional EXIF capture time/GPS extracted to DB before stripping public copies); align max body to `<= 4 MB` or use direct-to-Supabase signed upload URLs.  
Verify by: Unauthenticated GET to KYC/evidence URL returns `401/403`; evidence upload logs `capturedAt` metadata.

---

### F-TS-006 — Dealer onboarding KYC fields are all optional and unverified
Severity: P1 · Type: Design gap / Ops gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-51 → CONFIRMED  
Evidence: `src/app/api/admin/users/route.ts:33-39`: `gstNumber`, `idProof`, `idProofPhoto`, `qcFrontPhoto`, `shopBackPhoto`, `innerPhoto`, `shopPhoto` are all `.optional().nullable()`. No GSTIN checksum/API validation, no PAN/Aadhaar/Udyam verification, and no shop-visit geo-fence check against `latitude`/`longitude`.  
Impact: A shell dealer or stolen-goods fence can be onboarded with zero ID proof, zero shop photos, and no GSTIN/PAN, then immediately list or buy high-value phones.  
Failure/exploit path:
1. Admin creates dealer account with only `name`, `shopName`, `phone`, and `cashPin`.
2. Dealer lists stolen phones or runs COD/return scams under an unverified identity.  
Fix (concept): Require at least one verified business/tax ID (GSTIN format + API lookup, or Udyam + PAN for unregistered dealers), mandatory `idProofPhoto` + `shopPhoto` + live selfie, and enforce tiered transaction limits for unverified/new dealers (<30 days).  
Verify by: `POST /api/admin/users` rejects `USER` creation without `idProofPhoto`, `shopPhoto`, and valid GSTIN/PAN format.

---

### F-TS-007 — `modelName` uniqueness check blocks legitimate multi-unit listings & allows off-platform leakage in `billingPhoto`/descriptions
Severity: P2 · Type: Bug / Design gap · Confidence: High · Pilot-OK: Y  
Hypothesis: H-53 → PARTIAL  
Evidence:
- `src/app/api/seller/listings/route.ts:44-58`: rejects any new listing if `modelName` matches an active listing (`status in ["PENDING_VERIFICATION", "PUBLISHED", "RESERVED"]`).
- `src/app/orders/[id]/page.tsx:219-256`: **GOOD** — masks seller shop/name from buyer (`TRADe Verified Stock`) and buyer shop/name from seller (`TRADe Fulfillment`).
- `src/backend/lib/listing-validation.ts:15,18-22`: `description` and `billingPhoto` have no contact-info/PII/watermark screening.  
Impact: Two honest dealers cannot both list `"SM-A546E"` or `"iPhone 13"` at the same time (major UX/catalog bug), while a dealer can embed their phone number or shop stamp in `description` or `billingPhoto` to trade off-platform and bypass the ₹699/order fees.  
Fix (concept): Move uniqueness from `modelName` to `imeiHash`; add regex screening on `description` for phone numbers, UPI IDs, and URLs; restrict `billingPhoto` visibility to admin/post-purchase (redacted or badge-only `"Bill Available"` in public catalog).  
Verify by: Two sellers can list `"iPhone 13"` with distinct IMEIs; `description` containing a 10-digit Indian mobile number is rejected.

---

## 3. IMEI Module Spec (H-01)

Under the **Telecom Cyber Security Amendment Rules, 2025** (Brief §6 F5), TRADe must verify every phone's IMEI against the central blacklist before resale and maintain an auditable chain of custody.

### 3.1 Schema Additions (`prisma/schema.prisma`)
Add to `Product`:
- `imeiEncrypted String` (AES-256-GCM, for admin/LE/rider verification)
- `imeiHash String` (HMAC-SHA256 with server pepper, for O(1) uniqueness & repeat-listing checks)
- `imeiLast4 String` (safe display suffix, e.g. `••4821`)
- `imei2Hash String?` (optional dual-SIM second IMEI)
- `tac String` (first 8 digits, cross-checked against `Brand` / `MobileSpec`)
- `imeiCheckStatus ImeiCheckStatus @default(PENDING)` (`PENDING | CLEAN | BLACKLISTED | ERROR`)
- `imeiCheckedAt DateTime?`
- `imeiCheckRef String?` (provider/CEIR transaction reference ID)
- `lockAttestedClean Boolean @default(false)`
- Partial unique index (SQL migration): `CREATE UNIQUE INDEX product_active_imei_unique ON "Product" ("imeiHash") WHERE status IN ('PENDING_VERIFICATION', 'PUBLISHED', 'RESERVED');`

Add `ImeiCheckLog` table:
- `id, productId?, orderId?, imeiHash, tac, provider, status (CLEAN|BLACKLISTED|ERROR), rawResponseEnc, checkedByUserId, createdAt`

### 3.2 Validation & Verification Flow
1. **Listing (`POST /api/seller/listings`):**
   - Seller enters 15-digit IMEI + uploads photo of `*#06#` screen (showing IMEI barcode/digits).
   - Server validates: `/^\d{15}$/`, **Luhn check-digit**, `imeiHash` not in active listings, `imeiHash` not previously flagged `BLACKLISTED`.
   - Server calls **Central Blacklist / CEIR Check API** (DoT-authorized endpoint) before allowing `PUBLISHED`. If `BLACKLISTED`: block listing, log to `ImeiCheckLog`, freeze listing privileges on that account pending admin/LE review.
2. **Pickup (`POST /api/delivery/orders/[id]/verify` step=`PICKUP`):**
   - Rider dials `*#06#` on the physical phone, enters last 4 digits (or scans barcode) — server confirms match with `Product.imeiHash` — and uploads `*#06#` photo. Mismatch = hard block, order cancelled, seller flagged.
3. **Handover (`HANDOVER`) & Return Pickup (`RETURN_PICKUP`):**
   - Same `*#06#` match + photo. A buyer returning a different IMEI is blocked at the doorstep by the rider's app.

---

## 4. Device-Lock Checks (H-50)

Every listing and pickup must verify the 4 major lock vectors:

| Lock Vector | How Fraudsters Hide It | Seller Attestation (Listing) | Rider Check at Pickup (30s) |
|---|---|---|---|
| **Apple Activation Lock (iCloud)** | Screen unlocked with owner signed in; locks after buyer resets | Screenshot of `Settings > [Name]` signed out + `Find My iPhone: Off` | Open `Settings`: top card must say **"Sign in to your iPhone"**; if signed in, **reject pickup**. |
| **Google FRP (Factory Reset Protection)** | Google account still on device or bypassed temporarily | Screenshot of `Settings > Passwords & accounts` empty | Open `Settings > Accounts`: **0 Google accounts** present (or confirm device is at clean Setup Welcome screen). |
| **MDM / Enterprise Lock** | Corporate/school profile installed; re-enrolls on wipe | Attestation: not corporate/MDM managed | iOS: `Settings > General > VPN & Device Management` has no MDM profile. Android: `Settings > Security > Device admin apps` clean. |
| **EMI / Finance / Carrier Lock** | Bajaj Finserv, Samsung Finance+, Knox Guard, Jio/Airtel lock | Attestation: fully paid off, no active EMI/finance app | Check app drawer for finance lock apps; verify SIM tray / `Settings > About` shows no carrier/finance lock; note `hasBilling` invoice presence. |

---

## 5. Inspection & Custody Protocol (15-Point Checklist + Tamper-Evident Seal)

### 5.1 15-Point Pickup Checklist (~90 seconds, Rider App)
Rider completes binary Pass/Fail toggles before `PICKUP` OTP can be submitted:
1. **IMEI match:** `*#06#` matches listing IMEI.
2. **iCloud / Google account:** Signed out (0 accounts).
3. **MDM / Finance app:** None visible.
4. **Powers on & charges:** Plugs in / battery >= 10%.
5. **Screen glass:** No cracks/chips (unless disclosed).
6. **Display / OLED:** No green lines, dead pixels, burn-in, or touch dead zones (swipe test).
7. **Face ID / Touch ID / Fingerprint:** Sensor registers/responds.
8. **True Tone / Auto-brightness:** Present (helps spot cheap aftermarket screens).
9. **Front & Rear Cameras:** Focuses, no dust/spots/black screen.
10. **Speaker & Mic:** Quick voice memo / ringtone test.
11. **Wi-Fi & Cellular:** Sees networks; SIM detected.
12. **Buttons & Port:** Volume, power, mute, charging port snug.
13. **Water-damage indicator (LCI):** Check SIM tray slot (white vs red).
14. **Battery Health %:** Recorded (iOS `Settings > Battery`; Android diagnostic).
15. **Accessories / Box / Bill:** Matches listing (`hasBilling`).

### 5.2 Tamper-Evident Seal Chain of Custody
- **Equipment:** Pre-printed, sequentially numbered tamper-evident security bags/stickers (~₹3–₹5 each), issued to riders in batches.
- **At Seller Pickup:** After 15-point check passes, rider places phone in security bag, seals it, scans/types **Seal ID** (e.g., `TRD-SEAL-00412`) + takes 1 photo of sealed bag with Seal ID visible. `Order.pickupSealId` is locked.
- **At Buyer Handover:** Buyer inspects seal integrity *before* giving Handover OTP, then opens bag and verifies `*#06#` matches `imeiLast4`.
- **At Return Pickup:** Rider verifies buyer's returned phone `*#06#` matches `Order.imeiHash`, places in a new **Return Seal ID** (`Order.returnSealId`), and photographs it.

---

## 6. EXIF & Evidence Handling (H-19)

**Current state:** `src/app/api/upload/route.ts:77-79` strips EXIF from *all* images and saves everything to `catalog/` served publicly without auth (`upload/[...path]/route.ts`).

**Target split by upload `purpose`:**
1. **`purpose = "catalog"` (public listing photos):**
   - Strip all EXIF/XMP/GPS (protects dealer shop privacy).
   - Store in public `catalog/` bucket.
2. **`purpose = "evidence"` (pickup `*#06#`, seal photo, buyer return photo, rider return condition photo) & `purpose = "kyc"` (ID proof, shop photos, live selfie):**
   - **Extract** EXIF `DateTimeOriginal`, `Make/Model`, and GPS coordinates *server-side* into an immutable `MediaEvidence` record alongside `uploaderId`, `serverReceivedAt`, `sha256`, and `orderId` (flags gallery-photo spoofing if `DateTimeOriginal` is >15 min old or missing on a "live camera" step).
   - **Store** in a **private** Supabase bucket (`trade-private`) with 5-minute signed URLs gated by role/order-party check.
   - **Payload cap:** Enforce `<= 4 MB` (or direct-to-storage signed upload URLs) so mobile photos never hit Vercel's 4.5 MB `FUNCTION_PAYLOAD_TOO_LARGE` limit (Brief §6 F2).

---

## 7. Dealer Verification Depth (H-51)

**Current state:** `src/app/api/admin/users/route.ts:33-39` leaves all KYC fields optional.

**Recommended 2-Tier B2B Verification:**
- **Mandatory Baseline (all dealers before `isActive = true`):**
  1. **Legal Identity:** PAN (individual/proprietor) or Company PAN + Aadhaar/Voter ID/DL (`idProof` + `idProofPhoto` front/back).
  2. **Business Proof:** GSTIN (validated via GSTN/sandbox API for `Active` status + legal name match) **OR** Udyam Registration / Shop & Establishment certificate for sub-threshold dealers.
  3. **Physical Shop Proof:** Geo-tagged exterior photo with signboard (`shopPhoto`), interior counter (`innerPhoto`), and **live selfie of owner at shop** (`livePhoto`) compared against `idProofPhoto`.
  4. **Geo-pin Check:** `latitude`/`longitude` verified against field-agent's onboarding visit (within 200 m).
- **Probation Caps (first 30 days or <10 clean orders):**
  - Max 5 active listings, max ₹25,000/device, max 3 pending COD orders, 7-day payout hold until return window closes.

---

## 8. Risk Scoring Model (0–100)

Compute `riskScore` at listing publish, order checkout, and return request:

| Signal | Points | Action Thresholds |
|---|---|---|
| Dealer account < 30 days old | +15 | **0–29 (Low):** Auto-approve / standard flow. |
| Listing price > ₹30,000 | +15 | **30–59 (Med):** Require extra `*#06#` + video clip; 7-day seller payout hold. |
| Listing price < ₹1,500 (wash-trade risk) | +25 | **60+ (High):** Manual Owner/Super-Admin review before publish/dispatch; block promo & reward credit. |
| Same buyer–seller pair >= 2 orders in 30 days | +35 | |
| Buyer return rate > 15% (min 5 orders) | +30 | |
| Seller dispute/rejection rate > 10% | +30 | |
| IP / device fingerprint shared between buyer & seller | +50 | |
| EXIF timestamp mismatch (>15 min) on live evidence photo | +25 | |

---

## 9. Reward & Fee Abuse Controls (H-52, H-53)

### 9.1 Stopping 100-Buy Tablet Wash-Trading (H-52)
1. **Fix Promo Economics (`src/backend/lib/format.ts:12-31`):**
   - Monthly Offer `PROMO_MOBILE_DISCOUNT` (₹1,000) must only apply when `productPrice >= 5000` (or be capped at `Math.min(1000, Math.floor(productPrice * 0.10))`), and `sellerPayout` must never exceed `buyerTotal - deliveryFee - platformFee`.
2. **Fix Reward Eligibility (`src/app/rewards/page.tsx:37-39`):**
   - Count an order toward the 100-buy Business Tablet **only if**:
     - `status = "COMPLETED"` **AND** `returnStatus = "NONE"` (after the 7-day return window has elapsed).
     - `price >= 3000` (prevents ₹500 junk-phone farming).
     - **Counterparty diversity cap:** Max 3 orders from the same `sellerId` count toward the 100-buy milestone.
     - **Unique IMEI rule:** The same `imeiHash` can only count once per buyer across any time window (prevents A→B→A→B cycling of the same phone).
     - **No shared IP/device/address/phone** between buyer and seller.

### 9.2 Stopping Off-Platform Fee Leakage (H-53)
- **Preserve** existing counterparty masking in `src/app/orders/[id]/page.tsx:219-256` and `src/app/delivery/page.tsx:84-88`.
- **Add:**
  - Block phone numbers (`[6-9]\d{9}`), `@upi` handles, and URLs in `Product.description` and `Order.notes`.
  - Keep `billingPhoto` visible only to Admin (show `"Original Bill: Verified"` badge to buyers) so seller shop headers/GSTINs on invoices don't leak identity pre-delivery.
  - Monitor **cancellation-after-pickup-assignment** rate by dealer pair (signals "meet at pickup, cancel, trade direct").

---

## 10. Disputes & Returns Workflow (H-34)

**Current gap:** `ReturnStatus` stops at `PICKED_UP` (`return-pickup/route.ts:110`), `LedgerEntry` is never reversed, and there is no arbitration or fee-allocation rule.

**Target End-to-End State Machine:**
1. **`REQUESTED` (Buyer, <= 7 days from `handoverVerifiedAt`):** Buyer selects structured reason (`IMEI_MISMATCH | LOCK_FOUND | UNDISCLOSED_DEFECT | NOT_AS_DESCRIBED`), uploads unstripped evidence photo/video.
2. **Admin Triage (<= 24h SLA):**
   - Auto-approve if `IMEI_MISMATCH` or `LOCK_FOUND` with clear photo; reject if cosmetic wear already disclosed in listing.
3. **`PICKUP_ASSIGNED` → `PICKED_UP` (Rider):** Rider verifies `*#06#` matches original `Order.imeiHash`, completes quick condition check, seals in `returnSealId`, collects `RETURN_PICKUP` OTP.
4. **Seller Return Handover & Resolution (`COMPLETED`):**
   - Rider delivers return to Seller (or TRADe hub) with `RETURN_HANDOVER` OTP.
   - **If valid defect/lock:** Buyer refunded 100% (`price + deliveryFee + platformFee`); Seller payout clawed back / debited + Seller charged reverse-logistics fee (₹199). `LedgerEntry` posts reversing entries.
   - **If buyer caused damage/lock or attempted swap:** Return rejected at doorstep (if IMEI mismatch) or after hub QC; Buyer forfeits return; Seller keeps payout.

---

## 11. Law Enforcement (LE) Requests Runbook

*Note: Statutory notice citations and timelines are operational templates; **have counsel validate** against BNSS s.94 / IT Act s.69 / DPDP Rules 2025 before publishing SOP.*

1. **Intake & Verification (SLA: 4h):**
   - Dedicated `legal@` / `nodal@` mailbox; log ticket ID immediately.
   - Verify request is on official letterhead / `.gov.in` / `.nic.in` email, cites statutory authority (e.g., BNSS s.94 notice / court order), and specifies target IMEI, `orderNumber`, or phone number. **Reject informal WhatsApp/personal-email requests** (ask for formal notice; preserve data in parallel).
2. **Immediate Preservation & Account Freeze (SLA: 2h):**
   - Place legal hold on `Product`, `Order`, `OrderEvent`, `OtpVerification`, `ImeiCheckLog`, `MediaEvidence` (EXIF/GPS/hashes), and `User` KYC records.
   - Suspend active listings for that IMEI and freeze pending payouts for the seller.
3. **Evidence Package Generation:**
   - Export timestamped JSON + PDF bundle: Seller KYC (`name`, `shopName`, `phone`, `gstNumber`, `idProofPhoto`, `shopPhoto`), listing timestamps, `ImeiCheckLog`, `Pickup`/`Handover` OTP verification logs (`ipAddress`, `verifierName`, timestamps), and custody photos.
4. **Chain-of-Custody / Device Seizure:**
   - If device is in rider/hub custody, document handover to IO with signed seizure memo (`panchnama` / receipt), seal ID, and photo.
5. **Disclosure & Audit Log:**
   - Transmit via official channel; log every LE disclosure in an immutable `ComplianceAccessLog` (DPDP Act/Rules exemption audit trail). Do **not** tip off the suspect unless cleared by IO.

---

## 12. Founder Decisions Required

1. **Monthly Offer Promo Floor:** Confirm minimum device price (recommend `>= ₹5,000`) and max discount cap (`<= 10%` of price) so promo orders are never negative-margin.
2. **CEIR / Blacklist API Provider:** Approve budget/vendor for DoT-compliant IMEI blacklist checks (per-check fee vs bulk) before public launch.
3. **Return Logistics Cost Allocation:** Decide who pays the ₹199 reverse-delivery fee on valid 7-day returns (Seller fault = Seller pays; Buyer remorse = not allowed / Buyer pays).
4. **7-Day Seller Payout Hold:** Confirm holding seller COD payout for 7 days (until checking warranty expires) vs instant payout with security deposit.
5. **Counsel Review Items:** (a) LE Runbook statutory citations (BNSS s.94 / IT Act / DPDP Rules 2025); (b) Telecom Cyber Security Amendment Rules 2025 registration/compliance obligations for TRADe as an intermediary.
