# TRADe — Frontend, UX, Accessibility & Localisation Audit

**Auditor:** `frontend-ux-a11y-auditor`  
**Date:** 2026-12-10  
**Scope:** `src/app/**`, `src/frontend/**`, `src/proxy.ts`, and UI-adjacent APIs (`/api/catalog/search`, `/api/auth/portal-pin`, `/api/notifications`) evaluated for low-end Android (360×800) on patchy 4G and first-time smartphone-commerce shop owners/riders in India.

---

## 1. Top-10 UX Fixes (Ranked by Impact / Effort)

| Rank | Fix | Impact | Effort | Related Findings |
|---|---|---|---|---|
| 1 | **Enforce `trade_dealer_unlocked` server-side & strip `price` from Display RSC/API** (clear cookie on "Customer View" click; omit `price` in `/` & `/display/[slug]` & `/api/catalog/search?mode=display`) | Prevents walk-in customers from seeing wholesale prices via Back button, `/mobiles`, or RSC payload | S (<1d) | `F-UX-001` |
| 2 | **Add global `error.tsx`, `not-found.tsx`, offline banner, and route `loading.tsx` skeletons** | Eliminates blank/raw Next.js error screens on patchy 4G | S (<1d) | `F-UX-003` |
| 3 | **Fix `SellForm` fee copy bug (`-₹199 Delivery` shown to seller) & add `localStorage` draft autosave** | Stops seller distrust from wrong payout math and prevents losing 16+ fields on app switch/4G drop | S (<1d) | `F-UX-002`, `F-UX-005` |
| 4 | **Add explicit "Enable Sound & Alerts" user-gesture button + `navigator.vibrate` + quiet hours + Web Push path** | Prevents missed pickups when Android suspends `AudioContext` or locks screen | M (1–3d) | `F-UX-004` |
| 5 | **Make `SlideToConfirm` keyboard-accessible (`onKeyDown` Enter/ArrowRight) & add `role="dialog"` + Escape to modals** | Fixes WCAG 2.1.1 Level A blocker on rider pickup acceptance | S (<1d) | `F-UX-006` |
| 6 | **Fix `CameraSelfieCapture` 50ms `setTimeout` race (`videoRef` callback ref) & add `OverconstrainedError` fallback** | Prevents black camera preview on slow Android devices at physical handoff | S (<1d) | `F-UX-007` |
| 7 | **Fix expired-subscription dead end (`/account?expired=1`) with clear renewal CTA, WhatsApp/call support link, and fix `₹1,999 / 30 days` vs `/yr` copy** | Unblocks locked-out dealers with a non-punitive renewal path | S (<1d) | `F-UX-008` |
| 8 | **Add Privacy Policy & Terms links on `/login`, remove `PasswordRevealCell` plaintext reveal in Admin, and add confirmation dialogs to destructive Admin actions** | Closes trust/legal dark-pattern gap and prevents accidental admin cancellations | S (<1d) | `F-UX-009`, `F-UX-010` |
| 9 | **Break `/sell` into a 3-step mobile wizard with Indian digit-grouped INR input, bill photo upload, and IMEI input** | Cuts seller drop-off on 360×800 screens and enables IMEI capture | M (1–3d) | `F-UX-005`, `F-UX-011` |
| 10 | **Externalise UI strings (`next-intl`), add English + Hindi + launch-state language, and instrument funnel analytics** | Unlocks non-English shop owners/riders and pilot conversion visibility | L (>3d) | `F-UX-012`, `F-UX-013` |

---

## 2. Mobile Journey Review (360×800 Viewport)

### Buyer Path
`Login (/login, 2 fields + submit)` → `Welcome (/welcome, 1 tap)` → `Display Mode (/, 0-price catalog)` → `Setup/Enter Portal PIN (modal, 4–6 digits)` → `Buy Mobiles (/mobiles)` → `Product Detail (/product/[slug])` → `BuyButton (3 fields: phone, notes, Portal PIN + submit)` → `Order Detail (/orders/[id])` → `Cancel / 7-day Return` → `Account (/account)` → `Rewards (/rewards)`.

### Seller Path
`Dealer Portal (/mobiles)` → `Profile menu or nav -> Sell Phone (/sell)` → `SellForm (16+ fields on a single scrolling page + up to 10 photo uploads)` → `Submit` → `Redirect to /account` → `Published immediately (no admin approval step in UI)` → `Order Detail (/orders/[id]) for Pickup OTP`.

### 3 Biggest Drop-off Risks
1. **16-field single-page `/sell` form with zero draft persistence (`SellForm.tsx:36-583`):** On a ₹8,000 Android phone, switching to Gallery/WhatsApp to check specs or losing 4G wipes the entire form. Plus, `billingPhoto` asks for a text URL (`SellForm.tsx:419-425`) instead of a file upload, and `SellForm.tsx:445` erroneously tells sellers `-₹199 Delivery` is deducted from their payout.
2. **Broken/dead-end Expired Subscription & Onboarding (`AccountPage` + `WelcomeGate`):** Dealers with expired subscriptions land on `/account?expired=1` (`src/app/account/page.tsx:89-99`) with no phone number, no WhatsApp link, and no payment/renewal button—only *"Please contact TRADe admin to renew (₹1,999 / 30 days)"*. Meanwhile, `/login` (`src/app/login/page.tsx:30-32`) claims agreement to a Privacy Policy and Terms of Service that are unlinked and non-existent.
3. **Rider/Dealer Missed Alerts & Camera Failure (`NotificationBell.tsx`, `CameraSelfieCapture.tsx`):** `NotificationBell` stops polling when the tab is backgrounded (`document.hidden`, `NotificationBell.tsx:72`) and plays audio without a prior user gesture (`sound.ts:12-18`), while `CameraSelfieCapture` uses a `setTimeout(..., 50)` race to attach `srcObject` (`CameraSelfieCapture.tsx:52-56`).

---

## 3. Screen-by-Screen State Gaps

| Route | Loading | Empty | Error | Offline | Expired Session / Sub | Permission Denied |
|---|---|---|---|---|---|---|
| `/` (Display) | `app/loading.tsx` | Handled in `PortalCatalog` | **Missing** (`error.tsx` absent) | **Missing** | Redirects `/login` or `/account?expired=1` | N/A |
| `/display/[slug]` | **Missing** | `notFound()` (no custom `not-found.tsx`) | **Missing** | **Missing** | Redirects | N/A |
| `/mobiles` | `mobiles/loading.tsx` | Handled in `PortalCatalog` | **Missing** | **Missing** | Redirects; **no Portal PIN check** | N/A |
| `/product/[slug]` | **Missing** | `notFound()` | **Missing** | **Missing** | Redirects; **no Portal PIN check** | N/A |
| `/sell` & `/sell/[id]/edit` | **Missing** | N/A | Inline form error only | **Missing** (draft lost) | Redirects; **no Portal PIN check on page** | N/A |
| `/orders/[id]` | **Missing** | `notFound()` | **Missing** (inline for cancel/return) | **Missing** | Redirects | Returns `404` (`notFound()`) |
| `/account` | `account/loading.tsx` | Basic empty text per tab | **Missing** | **Missing** | Shows dead-end banner (`expired=1`) | N/A |
| `/rewards` | **Missing** | Shows `0 / 100` | **Missing** | **Missing** | Redirects | N/A |
| `/delivery` & `/delivery/orders/[id]` | **Missing** | Tab empty states exist | **Missing** (inline on OTP/accept) | **Missing** | Redirects `/delivery/login` | **Camera/location error is generic** |
| `/admin/*` | `admin/loading.tsx` only | Basic table empty states | **Missing** | **Missing** | Redirects `/admin/login` | Role check in layout/page |

---

## 4. Accessibility (WCAG 2.2 AA) Checklist Results

*Note: Static code inspection of `src/app/**` and `src/frontend/**`; live `axe`/Lighthouse browser run was not executed in this read-only audit.*

| Criterion | Status | Evidence & Fix-in-a-Day Items |
|---|---|---|
| **2.1.1 Keyboard (A)** | **FAIL** | `SlideToConfirm.tsx:92-113` has `role="slider"` + `tabIndex={0}` with **no `onKeyDown`**; keyboard users cannot confirm pickup. **Fix-in-a-day:** Add ArrowRight/Enter/Space handler + fallback button. |
| **2.5.8 Target Size (AA, ≥24px / 44px mobile)** | **FAIL** | `NotificationBell.tsx:107` (`p-2` = 32×32px), `SellForm.tsx:553` image remove `X` (~20×20px), `PasswordRevealCell.tsx:35-54` (`p-1` = 22×22px), `HeaderSearchBar.tsx:183` (`p-0.5` = 18×18px). **Fix-in-a-day:** Expand to `min-h-11 min-w-11` or `h-10 w-10` on mobile. |
| **4.1.2 Name, Role, Value (A)** | **FAIL** | `PortalSwitchButton.tsx:122` and `DeliveryAcceptSheet.tsx:67` modals lack `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and Escape/focus trap. `SellForm.tsx:553` remove button lacks `aria-label`. |
| **1.4.3 Contrast ≥ 4.5:1 (AA)** | **FAIL** | `ProductCard.tsx:76` (`text-zinc-400` `#a1a1aa` on `#ffffff` = 2.54:1), `DeliveryAcceptSheet.tsx:107` (`text-zinc-400`), `globals.css:56` placeholder `#a1a1aa`. Outdoor shop/rider usage needs `text-zinc-600` (`#52525b`, 7.4:1). |
| **1.3.1 Info & Relationships (A)** | **PARTIAL** | Inputs in `LoginForm.tsx`, `SellForm.tsx`, `BuyButton.tsx` use `<label>` without `htmlFor`/`id` association. |
| **2.3.3 / 2.2.2 Motion (AA)** | **FAIL** | `PortalSwitchButton.tsx:103-104` (`animate-bounce`, `animate-pulse`) and `NotificationBell.tsx:115` (`animate-pulse`) have **zero `prefers-reduced-motion` support** anywhere in `src/`. |
| **1.4.1 Use of Color (A)** | **PASS** | Status badges (`status.ts`, `ProductCard.tsx`) pair colour with text labels (`Published`, `5G`, `4G`). |
| **3.1.1 Language of Page (A)** | **PASS (EN only)** | `src/app/layout.tsx:35` sets `<html lang="en">`; must update dynamically when Hindi/regional locales are added. |

---

## 5. Localisation Plan (H-60)

- **Current State:** Zero i18n library (`next-intl` / `i18next` absent). All UI copy is hardcoded English in JSX. Currency (`formatINR` in `src/backend/lib/format.ts:33-39`) uses `en-IN` lakh/crore grouping (`₹1,00,000`) — **GOOD**. Dates (`formatIST`, `formatDateIST` in `src/backend/lib/time.ts:25-46`) use `Asia/Kolkata` — **GOOD**.
- **Target Launch Languages:**
  1. **Phase 1 (Pre-launch / Rider-first):** **English + Hindi (`hi`)** across `/delivery/*`, `/login`, `/orders/[id]` (OTP screens), and `/sell`. Use icon-led rider cards (Call Shop, Open Maps, Enter 6-Digit OTP, Live Photo) with short Hindi labels.
  2. **Phase 2 (City Expansion):** Add launch-state language (**Marathi `mr` / Kannada `kn` / Tamil `ta` / Telugu `te` / Malayalam `ml`**) based on pilot city.
- **Technical Steps:**
  1. Install `next-intl` and extract all strings from `src/frontend/components/**` and `src/app/**` into `messages/en.json` and `messages/hi.json`.
  2. Add Noto Sans Devanagari (and regional Noto Sans) fallback in `src/app/layout.tsx` alongside `Plus_Jakarta_Sans` so Hindi matras render cleanly on low-end Android.
  3. Design buttons/badges with `min-w-0` and `leading-snug` to handle ~25–35% Hindi text expansion without clipping on 360px viewports.

---

## 6. Trust Design & Dark Patterns Check

- **Good (verified):** `BuyButton.tsx:89-139` itemises Mobile Price, Monthly Sale Discount, Delivery Fee, Platform Fee, and Total Payable (COD) *before* order submission — no hidden late fees.
- **Gaps:**
  - No **Verified Dealer** criteria tooltip, **Seller Rating**, or **IMEI-Checked** badge on `/product/[slug]`.
  - `/login` (`src/app/login/page.tsx:30-32`) states *"By signing in, you agree to our Privacy Policy and Terms of Service"* with **no links** and neither page exists.
  - No support phone/WhatsApp/grievance contact on `/account`, `/orders/[id]`, or `/product/[slug]`.

---

## 7. Admin Console UX

- `AdminShell.tsx:38-43` hides `Reports` and `Admins` for non-`OWNER` roles (UI-only hiding; server enforcement is separate).
- `AdminListingDeleteButton.tsx:20` uses browser `window.confirm()` / `window.alert()`.
- `AdminOrderActions.tsx:322-335` executes order cancellation (which restores inventory to `PUBLISHED`) on a single click without a confirmation modal, and `AdminOrderActions.tsx:276-292` verifies Handover OTP without confirming COD cash collection amount.
- `AdminReturnReviewCard.tsx:43-67` approves/rejects 7-day returns without a confirmation step or mandatory rejection reason.
- `PasswordRevealCell.tsx:30-55` exposes a reveal/copy button for user passwords in the Admin Users table (flagging UI side; `appsec` owns H-14).

---

## 8. Analytics Spec (H-62)

**Current State:** Zero analytics SDK or event tracking exists in `src/`.

### Privacy-Safe Event Schema (No PII: no phone, name, address, IMEI, or IP)
Common properties on every event: `{ event_name, timestamp_ist, session_id_hash, user_role: "dealer"|"rider"|"admin", portal_mode: "display"|"dealer"|"delivery"|"admin", city, device_class: "low_android"|"mid_android"|"ios"|"desktop", network_type: "2g"|"3g"|"4g"|"wifi" }`.

| Event | Trigger | Key Properties |
|---|---|---|
| `signup_started` / `signup_completed` | Login / WelcomeGate accept | `is_first_login` |
| `portal_pin_setup` / `portal_unlocked` | Portal PIN modal submit | `pin_length`, `success` |
| `first_search` / `catalog_filtered` | `HeaderSearchBar` / `PortalCatalog` | `portal_mode`, `brand`, `network_type`, `price_band`, `result_count` |
| `listing_started` / `listing_submitted` / `listing_approved` | `/sell` wizard & publish | `brand`, `price_band`, `condition`, `photo_count`, `has_billing` |
| `order_placed` | `BuyButton` success | `price_band`, `promo_applied`, `cod_total_band` |
| `pickup_accepted` / `pickup_done` | `DeliveryAcceptSheet` / `DeliveryOtpForm` | `time_since_assigned_sec` |
| `handover_done` | `DeliveryOtpForm` (HANDOVER) | `time_since_pickup_sec`, `otp_attempts` |
| `return_requested` | `BuyerOrderCancelAndReturn` | `reason_code`, `has_photo`, `days_since_delivery` |
| `subscription_renewed` | Renewal completion | `plan_days`, `amount_inr` |

*Consent:* Gate non-essential analytics behind DPDP notice/consent once implemented by privacy/legal.

---

## 9. Findings (Brief §4 Format)

### F-UX-001 — Customer Display mode leaks wholesale prices in RSC payload, API search, and unprotected Dealer routes
Severity: P0 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-10 → CONFIRMED  
Evidence: `src/app/api/auth/portal-pin/route.ts:54,77` sets `trade_dealer_unlocked` cookie, but a recursive search across `src/` shows it is never read anywhere. `src/app/mobiles/page.tsx:25`, `src/app/product/[slug]/page.tsx:37`, and `src/app/sell/page.tsx:12` only call `requireActivePageUser()`. `src/app/api/catalog/search/route.ts:42,57` always returns `price: p.price`. `src/app/display/[slug]/page.tsx:52,208-211` passes `currentPrice={product.price}` and `phones={otherPhones}` (with `price: true`) to `<SimilarPhonesTabs>`, serializing wholesale prices into the HTML RSC payload.  
Impact: Walk-in customers handed a shop tablet in Customer Display mode can tap Browser Back to `/mobiles` or `/product/...` and see wholesale prices, or inspect `/display/[slug]` RSC payload / `/api/catalog/search`.  
Failure/exploit path: 1. Dealer unlocks `/mobiles` and views a phone. 2. Dealer taps "Customer View" (`/`) and hands phone to customer. 3. Customer taps Browser Back → lands on `/mobiles` with full wholesale prices and Buy button.  
Fix (concept): Enforce `trade_dealer_unlocked` cookie in `src/proxy.ts` / `requireDealerUnlockedPage()`, clear it when entering `/` or `/display/*`, and omit `price` from DB queries and RSC props on `/`, `/display/[slug]`, and `/api/catalog/search` when locked.  
Verify by: Automated Playwright test: visit `/`, assert no `price` in RSC/HTML; navigate directly to `/mobiles` without `trade_dealer_unlocked` cookie and assert redirect to `/` or PIN prompt.

### F-UX-002 — `SellForm` misleads sellers with `-₹199 Delivery` deduction in Seller Receivable preview
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: N  
Evidence: `src/frontend/components/SellForm.tsx:445-448` displays `Seller Receivable after deductions (-₹199 Delivery, -₹250 Platform): price - DELIVERY_FEE - PLATFORM_FEE`, whereas `src/backend/lib/format.ts:21` computes `sellerPayout = Math.max(0, productPrice - PLATFORM_FEE)` (buyer pays delivery fee, not seller).  
Impact: Every seller sees ₹199 less than their actual payout when listing a phone, causing pricing distortion and support disputes.  
Fix (concept): Import and use `calculateOrderFees(Number(price)).sellerPayout` in `SellForm.tsx:445-448` and update the label to `(-₹250 Platform Fee)`.  
Verify by: Unit/component test rendering `SellForm` with `price=10000` and asserting receivable displays `₹9,750`.

### F-UX-003 — Zero `error.tsx`, `not-found.tsx`, or offline handling across the entire app
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: N  
Hypothesis: H-60 → CONFIRMED  
Evidence: Directory listing of `src/app/**` shows 0 `error.tsx`, 0 `global-error.tsx`, 0 `not-found.tsx` files, and only 4 `loading.tsx` files (`/`, `/account`, `/admin`, `/mobiles`). No `navigator.onLine` / offline banner exists in `src/frontend/`.  
Impact: Any transient 4G failure or unhandled server error during checkout, listing, or rider delivery shows a raw Next.js error page with no retry button, causing drop-offs on low-end Android.  
Fix (concept): Add `src/app/error.tsx`, `src/app/not-found.tsx`, `loading.tsx` for `/sell`, `/orders/[id]`, `/product/[slug]`, `/delivery/*`, and a lightweight offline banner in `RootLayout`.  
Verify by: Simulate offline / 500 error in Playwright and confirm human-readable error UI with working Retry button renders.

### F-UX-004 — Sound alerts rely on ungestured `AudioContext` and polling stops when tab is backgrounded
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-45 → CONFIRMED  
Evidence: `src/frontend/components/NotificationBell.tsx:71-75` polls `/api/notifications` every 8s only when `!document.hidden`. `src/frontend/lib/sound.ts:12-18,48-56` creates/resumes `AudioContext` inside `playNotificationChime()` from the async `fetch` callback (not a user gesture). No "Enable Sound & Alerts" button, `navigator.vibrate`, quiet hours, or Web Push exists.  
Impact: Android Chrome blocks `AudioContext` without a user gesture, and backgrounding/locking the phone stops polling completely—riders and dealers miss time-sensitive pickups and orders.  
Fix (concept): Add an explicit "Enable Sound & Alerts" toggle (unlocking `AudioContext` on click + persisting preference), add `navigator.vibrate([200,100,200])` fallback, and add Web Push / Service Worker notifications for riders.  
Verify by: Test on Android Chrome: tap Enable Alerts, background tab, trigger notification, verify vibration/push/chime fires.

### F-UX-005 — `/sell` packs 16+ fields onto one screen with no draft autosave, text-URL billing field, and no IMEI input
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Hypothesis: H-60, H-01 → CONFIRMED  
Evidence: `src/frontend/components/SellForm.tsx:220-581` renders 16+ inputs on one page without `localStorage` draft saving or `beforeunload` warning; `price` uses `type="number"` without Indian comma formatting (`SellForm.tsx:434`); `billingPhoto` is a plain text URL input (`SellForm.tsx:419-425`); no IMEI field exists.  
Impact: High seller drop-off on 360×800 mobile screens when switching apps or losing 4G; shop owners cannot upload paper bill photos directly.  
Fix (concept): Convert `SellForm` into a 3-step wizard (1. Device & Specs, 2. Price & Bill Upload, 3. Photos & PIN) with `localStorage` draft autosave, file upload for `billingPhoto`, and IMEI input with Luhn validation.  
Verify by: Fill step 1 on mobile, reload page, verify draft restores; upload bill image via `/api/upload`.

### F-UX-006 — `SlideToConfirm` has no keyboard support and modals lack ARIA dialog semantics
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: N  
Evidence: `src/frontend/components/delivery/SlideToConfirm.tsx:92-113` has `role="slider"` and `tabIndex={0}` without `onKeyDown`. `src/frontend/components/delivery/DeliveryAcceptSheet.tsx:67` and `src/frontend/components/PortalSwitchButton.tsx:122` lack `role="dialog"`, `aria-modal="true"`, and Escape key handling.  
Impact: Fails WCAG 2.2 Level A (2.1.1 Keyboard, 4.1.2 Name/Role/Value); keyboard and Switch Access users cannot accept deliveries.  
Fix (concept): Add `onKeyDown` (Enter/Space/ArrowRight) to `SlideToConfirm` and add `role="dialog" aria-modal="true"` + Escape handler to modals.  
Verify by: Navigate `DeliveryAcceptSheet` and `PortalSwitchButton` using keyboard Tab/Enter/Escape only.

### F-UX-007 — `CameraSelfieCapture` uses a fragile 50ms `setTimeout` race and lacks `OverconstrainedError` fallback
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: Y  
Hypothesis: H-61 → CONFIRMED  
Evidence: `src/frontend/components/admin/CameraSelfieCapture.tsx:47-56` sets `setCameraOpen(true)` and waits `setTimeout(..., 50)` before assigning `videoRef.current.srcObject = stream`. Constraints require `facingMode` directly without `{ ideal: facingMode }` or fallback to `{ video: true }`.  
Impact: On slow low-end Android phones, `<video>` may not mount within 50ms, leaving a black preview; single-camera or older devices fail with `OverconstrainedError` at physical return/rider handoff.  
Fix (concept): Attach `srcObject` via a `useEffect` / callback ref when `videoRef.current` mounts, use `facingMode: { ideal: facingMode }`, and fall back to `{ video: true }` on `OverconstrainedError`.  
Verify by: Test on throttled CPU in Chrome DevTools and single-camera device; confirm live preview renders reliably.

### F-UX-008 — Expired subscription banner is a dead end with contradictory pricing (`₹1,999 / 30 days` vs `/yr`)
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Evidence: `src/app/account/page.tsx:95` reads *"Please contact TRADe admin to renew (₹1,999 / 30 days)"* with no phone number, WhatsApp link, or renewal button, while `PRE_AUDIT_BRIEF.md:11` states `Rs 1,999/yr`.  
Impact: Expired dealers cannot renew or even contact support from the banner, and conflicting 30-day vs annual pricing erodes trust.  
Fix (concept): Align subscription term copy with business rules, add a direct WhatsApp/Call Support CTA and self-serve renewal button in the expired banner.  
Verify by: Visit `/account?expired=1` and confirm working support/renewal action.

### F-UX-009 — `/login` claims agreement to unlinked, non-existent Privacy Policy & Terms of Service
Severity: P1 · Type: Legal-reg question · Confidence: High · Pilot-OK: N  
Hypothesis: H-07 → CONFIRMED  
Evidence: `src/app/login/page.tsx:30-32` renders plain `<p>` text *"By signing in, you agree to our Privacy Policy and Terms of Service."* with no `<Link>` and no `/privacy` or `/terms` routes in `src/app/`.  
Impact: Enforces unviewable terms on users and creates DPDP / Consumer Protection compliance exposure.  
Fix (concept): Publish `/privacy` and `/terms` pages (reviewed by counsel) and link them from `/login` and `/welcome`.  
Verify by: Click Privacy Policy and Terms links on `/login` and confirm HTTP 200.

### F-UX-010 — Multiple WCAG 2.2 AA touch-target, contrast, and reduced-motion failures
Severity: P2 · Type: Bug · Confidence: High · Pilot-OK: Y  
Evidence: Touch targets <44px: `NotificationBell.tsx:107` (32×32px), `SellForm.tsx:553` (~20×20px), `PasswordRevealCell.tsx:35-54` (~22×22px), `HeaderSearchBar.tsx:183` (~18×18px). Contrast <4.5:1: `ProductCard.tsx:76` (`text-zinc-400` on white = 2.54:1). Zero `prefers-reduced-motion` rules in `src/` despite `animate-bounce`/`animate-pulse` (`PortalSwitchButton.tsx:103-104`).  
Impact: Mis-taps on 360px screens, unreadable model names in bright outdoor sunlight, and motion discomfort.  
Fix (concept): Upgrade interactive buttons to `min-h-11 min-w-11` on mobile, darken `text-zinc-400` to `text-zinc-600`, and wrap animations with `motion-safe:`.  
Verify by: Run `axe-core` / Lighthouse Accessibility audit targeting ≥95 score.

### F-UX-011 — Admin destructive actions lack confirmation dialogs and mandatory audit reasons
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Evidence: `src/frontend/components/admin/AdminOrderActions.tsx:322-335` cancels orders on single click without confirmation; `AdminReturnReviewCard.tsx:43-67` approves/rejects returns without confirmation or mandatory rejection reason; `AdminListingDeleteButton.tsx:20` uses `window.confirm`.  
Impact: Accidental clicks can cancel live orders (restoring `RESERVED` devices to `PUBLISHED`) or reject valid buyer returns without explanation.  
Fix (concept): Add an inline confirmation step with context (order #, phone title, COD amount) and require a rejection reason for returns.  
Verify by: Click Cancel Order or Reject Return in `/admin/orders/[id]` and confirm dialog/reason enforcement.

### F-UX-012 — Zero localisation/i18n infrastructure for Hindi/regional-language users
Severity: P2 · Type: Missing capability · Confidence: High · Pilot-OK: Y  
Hypothesis: H-60 → CONFIRMED  
Evidence: `src/app/layout.tsx:35` hardcodes `lang="en"`; grep for `i18n|next-intl|useTranslations` across `src/` returns 0 matches. Only `formatINR` (`en-IN`) and `formatIST` (`Asia/Kolkata`) are localised.  
Impact: Non-English-fluent riders and tier-2/3 shop owners struggle with English-only OTP, return, and listing forms.  
Fix (concept): Adopt `next-intl`, translate rider (`/delivery/*`) and core dealer flows into Hindi first, and add Noto Sans Devanagari font fallback.  
Verify by: Switch locale to `hi` and verify `/delivery` and `/sell` render translated strings without 360px overflow.

### F-UX-013 — Zero product/funnel analytics instrumentation
Severity: P2 · Type: Missing capability · Confidence: High · Pilot-OK: Y  
Hypothesis: H-62 → CONFIRMED  
Evidence: Search across `src/` for `analytics|trackEvent|gtag|posthog|mixpanel|plausible` returns 0 matches.  
Impact: Team cannot measure signup-to-listing, search-to-order, or rider OTP completion drop-offs during the pilot.  
Fix (concept): Implement the privacy-safe event schema from §8 via a thin `trackEvent()` helper gated by DPDP consent.  
Verify by: Trigger `order_placed` in staging and confirm PII-free event payload fires.
