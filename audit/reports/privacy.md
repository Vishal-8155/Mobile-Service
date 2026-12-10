# Privacy & DPDP Compliance Audit Report — TRADe

**Auditor:** Privacy Engineer  
**Date:** 2026-12-10  
**Scope:** `prisma/schema.prisma`, `src/app/welcome/**`, `src/app/api/upload/**`, `src/app/api/geocode/**`, `src/app/api/admin/users/**`, `src/app/admin/delivery/**`, `src/app/delivery/profile/**`, `src/app/account/**`, `src/backend/lib/**`  
**Regulatory Baseline:** Digital Personal Data Protection Act, 2023 (DPDP Act) & DPDP Rules, 2025 (core duties effective ~13 May 2027); Aadhaar Act, 2016.  
**Disclaimer:** This report translates legal duties into schemas, jobs, and screens. Nothing herein constitutes legal advice; all legal interpretations and draft artefacts are routed to **Questions for counsel** / marked **FOR COUNSEL REVIEW**.

---

## Executive Summary

| Severity | Count | Pilot-OK: N | Pilot-OK: Y |
|---|---:|---:|---:|
| **P0** | 3 | 3 | 0 |
| **P1** | 4 | 0 | 4 |
| **P2** | 2 | 0 | 2 |
| **P3** | 0 | 0 | 0 |
| **Total** | **9** | **3** | **6** |

**Hypothesis Verdicts:**
- **H-06 → CONFIRMED:** Personal data (ID photos, live selfies, blood group, shop geo-pin, IP addresses, phones, reversible passwords/PINs) is collected with no DPDP notice, no consent, no retention/erasure schedule, and no breach-readiness controls.
- **H-18 → CONFIRMED (P0):** `trade-uploads` is created as a **public** Supabase Storage bucket returning permanent `getPublicUrl()` links (`src/backend/lib/integrations.ts:32,46`), all uploads land in `catalog/` (`src/app/api/upload/route.ts:79`), and the local fallback `/api/upload/[...path]` serves files unauthenticated with `Cache-Control: public, max-age=31536000, immutable`.
- **H-51 → CONFIRMED (P1):** Shop "verification" fields (`gstNumber`, `idProof`, `idProofPhoto`, shop photos) are all optional in `api/admin/users/route.ts:33-39` with no GSTIN/PAN API verification, format validation, or Aadhaar masking.

---

## 1. Personal-Data Inventory (Data Map)

| Model / Store | Fields | Data Subject | Category / Sensitivity | Purpose | Storage & Access | Current Retention |
|---|---|---|---|---|---|---|
| `User` (Dealer `USER`) | `name`, `shopName`, `username`, `phone`, `email`, `address`, `googleMapsUrl`, `latitude`, `longitude` | Shop owner | Identity, contact, precise location | Account, storefront, pickup/drop routing | Postgres (Supabase); Admin + self + post-pickup counterparty | Indefinite (no purge) |
| `User` (Dealer `USER`) | `gstNumber`, `idProof` (labelled "Aadhar / PAN number"), `idProofPhoto`, `qcFrontPhoto`, `shopBackPhoto`, `innerPhoto`, `shopPhoto` | Shop owner | **KYC / Govt ID** (potential Aadhaar) | Manual shop onboarding verification | Postgres + **Public** Supabase bucket `trade-uploads/catalog/` (or local `public/uploads/catalog/`) | Indefinite |
| `User` (Dealer `USER`) | `passwordHash`, `passwordEnc`, `portalPinHash`, `portalPinEnc`, `acceptedTermsAt`, `lastLoginAt`, `tokenVersion` | Shop owner | Credentials & auth state | Login, Portal PIN unlock, terms timestamp | Postgres; `passwordEnc`/`portalPinEnc` decrypted & shown to Admin | Indefinite |
| `User` (Dealer `USER`) | `cashAdminPhone`, `cashVerifiedAt` | Admin / Dealer | Onboarding payment audit | Record cash subscription collector | Postgres; Admin | Indefinite |
| `User` (Rider `DELIVERY`) | `name`, `username`, `phone`, `altPhone`, `email`, `address`, `bloodGroup`, `livePhoto`, `passwordHash`, `passwordEnc` | Delivery partner | Identity, contact, **health-adjacent (`bloodGroup`)**, **facial photo (`livePhoto`)**, credentials | Rider ops, emergency contact, login | Postgres + **Public** bucket `trade-uploads/catalog/`; shown in `/admin/delivery` & `/delivery/profile` | Indefinite |
| `User` (Admin `OWNER` / `SUPER_ADMIN`) | `name`, `username`, `email`, `phone`, `passwordHash`, `lastLoginAt` | Admin staff | Identity, credentials | Back-office access | Postgres | Indefinite |
| `Order` | `buyerPhone`, `notes`, `pickupPersonName`, `pickupVerifiedBy`, `handoverVerifiedBy`, `returnPhotoUrl`, `returnConditionPhotoUrl`, `returnReviewedBy`, `returnPickedUpBy` | Buyer, Seller, Rider, Admin | Contact, transaction, dispute photos | Order fulfilment, COD handoff, returns | Postgres + **Public** bucket `trade-uploads/catalog/` | Indefinite |
| `OtpVerification` | `verifierId`, `verifierName`, `ipAddress`, `createdAt` | Delivery partner | **Network identifier (IP)** + audit | OTP verification forensics | Postgres | Indefinite |
| `OrderEvent` / `Notification` / `LedgerEntry` | `actorName`, `userId`, `message`, `note`, `amountPaise` | All | Activity & financial ledger | Audit trail, alerts, payouts | Postgres | Indefinite |

---

## 2. DPDP Rules 2025 Gap Analysis

| DPDP Duty (Rules 2025) | Current State in Code | Gap |
|---|---|---|
| **Notice (s.5 / Rule 3)** | `WelcomeGate.tsx` shows only `"Welcome, {ownerName}!"` + `"Continue to Customer View"`. `/login` & `/admin/login` cite a Privacy Policy & ToS that do not exist (`/privacy`, `/terms` 404). | **Critical gap:** No itemized data list, no purpose statement, no rights/withdrawal link, no DPB complaint link. |
| **Consent (s.6 / Rule 4)** | `POST /api/auth/accept-welcome` sets `acceptedTermsAt` without showing terms. No consent for `DELIVERY` or `ADMIN`. No granular consent for optional fields (`bloodGroup`, `livePhoto`). | **Critical gap:** Consent is neither informed, specific, nor freely given. |
| **Security Safeguards (s.8(5) / Rule 6)** | `trade-uploads` bucket is **public** (`integrations.ts:32`); `/api/upload/[...path]` is unauthenticated; `passwordEnc`/`portalPinEnc` reversibly encrypted and displayed to admins; no KYC access audit logs. | **P0 gap:** Fails reasonable security safeguards against unauthorized access/disclosure. |
| **Breach Intimation (s.8(6) / Rule 7)** | No security/access audit log table, no alerting, no 72h DPB + data-principal notification runbook or drill. | **Critical gap:** Cannot detect, scope, or report a breach within 72 hours. |
| **Retention & Erasure (s.8(7) / Rule 8)** | No automated purge/anonymisation job. `cron/subscriptions` only expires plans. `Order`/`OtpVerification`/`User` retained forever. | **Gap:** No storage limitation or inactive-account erasure schedule. |
| **Children's Data (s.9 / Rule 10)** | No 18+ age declaration or verification at onboarding or `/welcome`. | **Gap:** No gate preventing minors from onboarding as dealers/riders. |
| **Data Principal Rights (s.11–13 / Rule 14)** | `/account` edits location only; `/delivery/profile` edits name/phone only. No data export, no erasure request, no Grievance Officer or 90-day SLA workflow. | **Gap:** All four statutory rights (access, correction, erasure, grievance) are incomplete or absent. |
| **Cross-Border / Processors (s.16)** | Data sent to Vercel, Supabase, Cloudflare Turnstile, OpenStreetMap Nominatim/Tiles, `ipapi.co`. No DPA register or transfer notice. | **Gap:** Undisclosed third-party/cross-border flows. |

---

## 3. Findings

### F-PRIV-001 — KYC IDs, Rider Selfies, and Return Photos Stored in Public Bucket & Unauthenticated Local Route
Severity: P0 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-18 → CONFIRMED  
Evidence:
- `src/backend/lib/integrations.ts:32`: `await supabase.storage.createBucket(bucket, { public: true });`
- `src/backend/lib/integrations.ts:46-50`: `supabase.storage.from(bucket).getPublicUrl(params.objectPath)` returns permanent public URLs.
- `src/app/api/upload/route.ts:79`: hardcodes `const opaqueFolder = "catalog";` for all uploads (KYC IDs, shop photos, product photos).
- `src/app/api/upload/[...path]/route.ts:12-46`: serves local files with **no session/auth check** and sets `"Cache-Control": "public, max-age=31536000, immutable"`.  
Impact: Anyone with or guessing/scraping a UUID URL (or reading browser/CDN caches, Referer headers, or shared admin screenshots) can permanently view dealers' Aadhaar/PAN photos (`idProofPhoto`), rider selfies (`livePhoto`), and dispute photos without authentication. Clear violation of DPDP s.8(5) reasonable security safeguards.  
Failure/exploit path:
1. Admin uploads dealer Aadhaar/PAN photo via `AdminCreateUserForm` → `POST /api/upload`.
2. File is stored in public `trade-uploads/catalog/<uuid>.jpg` and permanent public URL is saved in `User.idProofPhoto`.
3. Any unauthenticated party who obtains the URL (via leaked logs, browser history, or CDN cache) downloads the government ID indefinitely.  
Fix (concept): Split buckets/folders (`public-catalog` vs private `kyc-private` and `disputes-private`); set private bucket `public: false`; serve KYC/dispute images only via authenticated API routes issuing short-lived (60–120s) Supabase signed URLs with `Cache-Control: no-store` and access logging; disable unauthenticated `/api/upload/[...path]` for private folders.  
Verify by: Automated test asserting `GET /api/upload/kyc/...` returns 401 unauthenticated and 403 for non-admin/non-owner; verify Supabase bucket `kyc-private` has `public: false`.

---

### F-PRIV-002 — Reversible Encryption of Dealer & Rider Passwords and Portal PINs Exposed in Admin UI/API
Severity: P0 · Type: Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-06 → CONFIRMED  
Evidence:
- `prisma/schema.prisma:89,94`: `portalPinEnc String?`, `passwordEnc String?` on `User`.
- `src/app/api/admin/users/route.ts:107,138,272`: stores `encryptOtp(rawPassword)` and decrypts/returns `password` in `GET /api/admin/users`.
- `src/app/api/admin/delivery-partners/route.ts:56,67,140`: stores `encryptOtp(rawPassword)` and returns decrypted `password` in `GET /api/admin/delivery-partners`.
- `src/app/admin/users/[id]/page.tsx:64-78` & `src/app/admin/delivery/[id]/page.tsx:49,95`: decrypts and renders plaintext passwords and Portal PINs in admin pages.  
Impact: Compromise of a single admin session or `OTP_SECRET`/encryption key exposes plaintext credentials of every dealer and rider, enabling full account takeover and violating DPDP s.8(5) security safeguards.  
Failure/exploit path:
1. An admin account is compromised or a `SUPER_ADMIN` views `/admin/users` or `/admin/delivery`.
2. Application decrypts `passwordEnc` and `portalPinEnc` and renders them in DOM/JSON.
3. Attacker logs in as any dealer or rider and unlocks their Portal PIN.  
Fix (concept): Remove `passwordEnc` and `portalPinEnc` columns and all `encryptOtp`/`decryptOtp` calls for passwords/PINs; retain only bcrypt/scrypt hashes (`passwordHash`, `portalPinHash`) and show generated credentials once at creation/reset time only.  
Verify by: Schema migration drops `passwordEnc` and `portalPinEnc`; `GET /api/admin/users` and `GET /api/admin/delivery-partners` never return `password` or `pin`.

---

### F-PRIV-003 — Silent Consent Capture on `/welcome` & Non-Existent Privacy Policy / Terms
Severity: P0 · Type: Missing capability · Confidence: High · Pilot-OK: N  
Hypothesis: H-06 → CONFIRMED  
Evidence:
- `src/frontend/components/WelcomeGate.tsx:24,42-69`: displays only `"Welcome, {ownerName}!"` and button `"Continue to Customer View"`, which silently submits `{ accepted: true }` to `/api/auth/accept-welcome`.
- `src/app/api/auth/accept-welcome/route.ts:23-27`: sets `acceptedTermsAt: new Date()`.
- `src/app/login/page.tsx:31` & `src/app/admin/login/page.tsx:32`: state `"By signing in, you agree to our Privacy Policy and Terms of Service"`, but no `/privacy` or `/terms` route exists in `src/app/`.  
Impact: Consent recorded in `acceptedTermsAt` is legally invalid under DPDP s.5–6 (not informed, not specific, no notice of data collected, purposes, rights, or Data Protection Board complaint mechanism). Delivery partners and admins have no consent/notice flow at all.  
Fix (concept): Publish `/privacy` and `/terms` pages (reviewed by counsel); update `WelcomeGate` to display an itemized DPDP s.5 notice, link to `/privacy` & `/terms`, require an explicit unchecked checkbox + 18+ confirmation before calling `/api/auth/accept-welcome`, and extend notice acknowledgment to `DELIVERY` accounts.  
Verify by: E2E test confirming `/privacy` returns 200, `/welcome` blocks submission without explicit checkbox, and `acceptedTermsAt` is only set after affirmative opt-in.

---

### F-PRIV-004 — Potential Unmasked Aadhaar Collection Without Masking or Validation (H-51)
Severity: P1 · Type: Legal-reg question · Confidence: High · Pilot-OK: Y (with manual SOP)  
Hypothesis: H-51 → CONFIRMED  
Evidence:
- `src/frontend/components/admin/AdminCreateUserForm.tsx:497,510,516`: prompts `"Aadhar, PAN, or shop license photo"` and `"Aadhar / PAN number (optional)"`.
- `src/app/admin/users/[id]/page.tsx:127`: renders `Aadhar/PAN: ${user.idProof}`.
- `src/app/api/admin/users/route.ts:33-39`: `gstNumber`, `idProof`, `idProofPhoto` are optional strings with no format validation, masking, or external GSTIN/PAN verification.  
Impact: Storing full 12-digit Aadhaar numbers or unmasked Aadhaar card photos creates regulatory exposure under the Aadhaar Act, 2016 (UIDAI restrictions on storing Aadhaar numbers) and increases breach impact. Optional/unverified KYC also weakens dealer trust (H-51).  
Fix (concept): Do not collect Aadhaar numbers or unmasked Aadhaar photos; restrict KYC to GSTIN / PAN / Shop & Establishment License, add server-side GSTIN/PAN regex + API verification, and if Aadhaar is ever used, accept only UIDAI Offline e-KYC / Masked Aadhaar with 8 digits redacted.  
Verify by: Input validation rejects 12-digit Aadhaar patterns in `idProof`; onboarding SOP/UI explicitly prohibits unmasked Aadhaar uploads.

---

### F-PRIV-005 — Missing Data-Principal Rights: Export, Full Correction, Erasure, and Grievance Redressal
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: Y (manual email/support SOP for pilot)  
Hypothesis: H-06 → CONFIRMED  
Evidence:
- `src/app/account/page.tsx`: only allows updating shop location (`ShopLocationEditor`) and Portal PIN.
- `src/app/delivery/profile/page.tsx` & `src/app/api/delivery/profile/route.ts:6-9`: only allows updating `name` and `phone`.
- Codebase search for `grievance`, `erasure`, `export` across `src/` returned zero implementations.  
Impact: Non-compliant with DPDP Act s.11–13 and Rules (no mechanism to access/export personal data, correct email/address/KYC/bloodGroup, request erasure, or contact a Grievance Officer within the 90-day statutory SLA).  
Fix (concept): Add `GET /api/account/export` (JSON download of user profile, orders, ledger), expand correction endpoints, add an account-erasure request workflow (anonymising PII while preserving statutory tax/ledger records), and publish Grievance Officer contact details + intake form.  
Verify by: Integration tests for data export JSON and erasure/anonymisation request; `/privacy` and `/account` display Grievance Officer contact.

---

### F-PRIV-006 — No Data Retention Limits or Automated Erasure / Anonymisation Jobs
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: Y (with manual quarterly purge for pilot)  
Hypothesis: H-06 → CONFIRMED  
Evidence:
- `src/app/api/cron/subscriptions/route.ts:34-64`: only marks overdue subscriptions `EXPIRED`.
- `prisma/schema.prisma:285-299`: `OtpVerification` logs `ipAddress` indefinitely (`api/delivery/orders/[id]/verify/route.ts:27`).
- `src/app/api/admin/clean-inventory/route.ts`: wipes all non-owner data globally (dev/reset tool), not a per-record retention policy.  
Impact: Indefinite retention of KYC documents, rider selfies, `bloodGroup`, and `OtpVerification.ipAddress` violates DPDP s.8(7) storage limitation (must erase when purpose is no longer served or upon inactivity).  
Fix (concept): Implement a scheduled retention job (e.g., `/api/cron/retention`) that purges `OtpVerification.ipAddress` after 90 days, deletes/anonymises KYC photos and `bloodGroup` for deactivated accounts after retention window, and cleans orphaned storage objects.  
Verify by: Unit/integration test seeding expired `OtpVerification` and deactivated `User` records and verifying the retention job redacts/purges them.

---

### F-PRIV-007 — No KYC Access Audit Logging or 72-Hour Breach-Readiness Controls
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: Y (manual incident playbook for pilot)  
Hypothesis: H-06, H-18 → CONFIRMED  
Evidence:
- `src/app/admin/users/[id]/page.tsx` & `src/app/admin/delivery/[id]/page.tsx`: render KYC photos and decrypted credentials with zero audit logging.
- `prisma/schema.prisma`: no `AuditLog` or `SecurityEvent` model exists.
- `src/app/api/upload/route.ts` & `src/app/api/admin/users/route.ts`: errors logged only to `console.error`.  
Impact: In the event of an admin account compromise or data leak, TRADe cannot determine which dealer KYC records were viewed/exported or notify the Data Protection Board and affected users within the DPDP 72-hour window.  
Fix (concept): Add an append-only `AuditLog` table recording `actorId`, `action` (`VIEW_KYC`, `EXPORT_DATA`, `LOGIN_FAIL`, `RESET_CRED`), `targetUserId`, `ipAddress`, and `createdAt`; retain security logs ≥1 year; adopt the 72h breach runbook (Section 4.3).  
Verify by: Test asserting `AuditLog` row is created when an admin views `/admin/users/[id]` or requests a signed KYC URL.

---

### F-PRIV-008 — Unnecessary Health-Adjacent Data (`bloodGroup`) & Missing 18+ Age Gate
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Hypothesis: H-06 → CONFIRMED  
Evidence:
- `prisma/schema.prisma:91`: `bloodGroup String?` on `User`, collected in `DeliveryPartnerManager.tsx:30,246` and displayed in `delivery/profile/page.tsx:42-44` and `admin/delivery/[id]/page.tsx:88-92`.
- No age field or 18+ confirmation exists in `AdminCreateUserForm.tsx`, `DeliveryPartnerManager.tsx`, or `WelcomeGate.tsx`.  
Impact: `bloodGroup` is health-adjacent personal data not needed for package delivery (data minimisation gap); lack of an 18+ declaration risks onboarding minors without verifiable parental consent under DPDP s.9.  
Fix (concept): Remove `bloodGroup` (or replace with an optional emergency contact number only with explicit consent); add an 18+ age confirmation checkbox in onboarding and `/welcome`.  
Verify by: `DeliveryPartnerManager` no longer collects `bloodGroup` (or gates it behind explicit opt-in); `/welcome` and onboarding require 18+ confirmation.

---

### F-PRIV-009 — Undisclosed Third-Party Processors & Cross-Border Flows (incl. `ipapi.co` Bug)
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Hypothesis: H-06 → CONFIRMED  
Evidence:
- `src/app/api/geocode/route.ts:17`: server-side `fetch("https://ipapi.co/json/")` (sends server IP, not user IP, and leaks request metadata to `ipapi.co`).
- `src/app/api/geocode/route.ts:57,89`: sends shop coordinates and search queries to `nominatim.openstreetmap.org`.
- `src/frontend/components/admin/LeafletMapCanvas.tsx:35`: loads map tiles from `tile.openstreetmap.org` in browser.
- `src/backend/lib/turnstile.ts:23`: sends user `remoteIp` and token to `challenges.cloudflare.com`.
- `src/backend/lib/integrations.ts`: Supabase Storage & Postgres; Vercel hosting.  
Impact: Personal data (IPs, shop coordinates, addresses) is transmitted to external processors, potentially outside India, without disclosure in a Privacy Notice or DPA inventory (DPDP s.5, s.16). Additionally, `ipapi.co` called server-side returns the Vercel server's location rather than the user's.  
Fix (concept): Document all processors in the Privacy Notice and maintain DPAs; verify Supabase/Vercel region pinning (Mumbai `bom1`/`ap-south-1`); remove or fix the `ipapi.co` server-side call.  
Verify by: Privacy Notice lists all active sub-processors; `/api/geocode?mode=ip` either uses client-forwarded header with disclosure or is removed in favour of map search.

---

## 4. Draft Artefacts (**FOR COUNSEL REVIEW**)

### 4.1 Draft DPDP Section 5 Privacy Notice (**FOR COUNSEL REVIEW**)
> **FOR COUNSEL REVIEW — NOT LEGAL ADVICE**
>
> **TRADe Privacy Notice (India — DPDP Act, 2023)**
> **Who we are:** [Legal Entity Name], operating the TRADe B2B used-mobile marketplace ("TRADe", "we").  
> **Data we collect & why:**
> 1. **Dealer Account & KYC Data:** Owner name, shop name, mobile number, email, shop address, GPS coordinates, GSTIN, PAN/Shop License number & photo, shop photos — used to verify business identity, operate listings/orders, and prevent fraud.
> 2. **Delivery Partner Data:** Name, mobile/alternate number, email, address, live selfie — used for rider identity verification, order pickup/handover, and COD accountability.
> 3. **Transaction & Security Data:** Order history, COD/fee ledger, OTP verification logs (including IP address), and session cookies (`ms_delivery_session`, `ms_admin_session`, dealer session) — used for fulfilment, dispute resolution, and security.
>
> **Who we share data with:** Counterparty dealers (post-pickup order fulfilment), assigned delivery partners, and infrastructure processors (Vercel, Supabase, Cloudflare Turnstile, OpenStreetMap). We do not sell personal data.  
> **Retention:** Active account data is retained while your account is active; financial/tax ledgers are retained for [8 years] as required by Indian tax law; KYC photos and security IP logs are deleted/anonymised within [90 days] of account closure or purpose completion.  
> **Your Rights:** You may request access/summary, correction, or erasure of your personal data, or withdraw consent (which may require closing your account) by contacting our Grievance Officer.  
> **Age Requirement:** TRADe is strictly for business users aged **18 years or older**.  
> **Grievance Officer:** [Name], [Email: privacy@…], [Address], [Phone]. Response SLA: within 90 days (or shorter statutory period). If unresolved, you may complain to the **Data Protection Board of India**.

---

### 4.2 Draft Retention & Erasure Matrix (**FOR COUNSEL REVIEW**)

| Data Category | Tables / Storage | Proposed Retention | Action on Expiry / Erasure Request | Statutory Override |
|---|---|---|---|---|
| Dealer KYC (`idProof`, `idProofPhoto`, shop photos) | `User`, `kyc-private` bucket | Active account + **90 days** post-deactivation | Hard-delete storage object + null DB fields | Hold if active dispute/fraud investigation |
| Rider KYC (`livePhoto`, `altPhone`, `bloodGroup`) | `User`, `kyc-private` bucket | Active + **90 days** post-deactivation (drop `bloodGroup` immediately) | Hard-delete storage object + null DB fields | Hold if active COD shortfall/dispute |
| OTP & IP Forensics | `OtpVerification.ipAddress` | **90 days** from `createdAt` | Set `ipAddress = NULL` via cron | None |
| Order & Financial Ledger | `Order`, `LedgerEntry`, `SubscriptionRenewal` | **8 years** (Indian GST/Income-tax baseline — CA to confirm) | Anonymise `buyerPhone`/`notes` after return window; retain legal/tax invoice fields | Income-tax & GST retention rules |
| Return Dispute Photos | `Order.returnPhotoUrl`, `returnConditionPhotoUrl` | **180 days** post-order completion/closure | Hard-delete storage object + null URL | Hold if chargeback/legal dispute open |
| Notifications | `Notification` | **90 days** | Hard-delete | None |

---

### 4.3 Draft 72-Hour Breach Readiness Drill & Checklist (**FOR COUNSEL REVIEW**)

1. **T+0 to T+4h (Detect & Contain):** Revoke compromised admin/service keys, increment `tokenVersion` to invalidate sessions, snapshot `AuditLog` and DB state, block leaked storage paths.
2. **T+4h to T+24h (Scope):** Identify affected `User` rows (especially KYC `idProofPhoto`, `livePhoto`, `phone`, `email`), determine data categories exposed and root cause.
3. **T+24h to T+48h (Draft Notices):** Counsel approves intimation to the **Data Protection Board of India (DPB)** and affected **Data Principals** (plain-language summary: what happened, data affected, mitigation steps, Grievance Officer contact).
4. **T+48h to T+72h (Notify & Remediate):** Send DPB intimation (without delay; detailed report within **72 hours** per DPDP Rules 2025), notify affected dealers/riders, force credential/PIN resets.
5. **Quarterly Drill:** Run a 60-minute tabletop exercise simulating a leaked Supabase key or compromised admin account; record time-to-scope and gaps.

---

## 5. Questions for Counsel

1. **DPDP Scope for B2B Sole Proprietors:** Since many Indian mobile-shop dealers operate as sole proprietors (where shop phone/owner name/PAN are personal data of a natural person), confirm that TRADe will treat all dealer and rider records as DPDP-covered personal data.
2. **Aadhaar Prohibition / KYC Standard:** Confirm whether `idProof` and `idProofPhoto` must strictly prohibit 12-digit Aadhaar numbers and unmasked Aadhaar card images under the Aadhaar Act, 2016, and whether GSTIN + PAN + Shop License is sufficient for dealer KYC.
3. **Statutory Retention Periods:** Confirm the exact retention period (e.g., 8 years under GST/Income-tax law) for `Order` and `LedgerEntry` records when a dealer exercises their DPDP s.12 Right to Erasure.
4. **Cross-Border Transfers (DPDP s.16):** Confirm whether using Vercel (US/global edge), Cloudflare Turnstile, and OpenStreetMap Nominatim/Tiles requires specific contractual clauses or user notice disclosures under DPDP s.16.
5. **Grievance Officer & Timelines:** Designate the named Grievance Officer and confirm SLA alignment (90 days under DPDP Rules 2025 vs any MeitY-proposed shorter timelines).
6. **Consent for Existing Onboarded Users:** Confirm whether existing dealers whose `acceptedTermsAt` was recorded via the blank `/welcome` screen must be re-prompted (`acceptedTermsAt = NULL` reset) once the DPDP s.5 Privacy Notice is live.
