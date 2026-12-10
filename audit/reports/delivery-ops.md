# Delivery Operations & Rider UX Audit — TRADe (`e:\Mobile-Service`)

**Auditor:** `delivery-ops-ux-auditor` (Hyperlocal Logistics Ops Lead)  
**Date:** 2026-12-10  
**Scope:** Rider portal (`src/app/delivery/**`, `src/frontend/components/delivery/**`, `src/app/api/delivery/**`), Admin delivery/dispatch (`src/app/admin/delivery/**`, `src/app/admin/orders/**`, `src/app/admin/tracking/**`, `src/app/api/admin/**`), shared upload/maps/notifications (`src/app/api/upload/route.ts`, `src/backend/lib/maps.ts`, `src/frontend/components/NotificationBell.tsx`, `src/frontend/lib/sound.ts`), and schema (`prisma/schema.prisma`).  
**Owned Hypotheses:** H-02 (ops), H-08 (ops), H-45, H-46, H-50, H-55, H-61 (plus H-17 OTP delivery ops).

---

## 1. Rider Journey Map (Code-Backed)

| Step | Screen / Route | Network Call(s) | Min Taps | Sunlight / One-Handed / Low-End Android Assessment | Failure Modes Observed in Code |
|---|---|---|---|---|---|
| 1. Sign In | `/delivery/login` (`src/app/delivery/login/page.tsx`) | `POST /api/auth/login` (`LoginForm`) | 4 | Standard form; no biometric/OTP login; rider relies on admin-issued username + password. | No self-service "Forgot Password" — rider must call admin; admin sees decryptable password (`src/app/admin/delivery/[id]/page.tsx:95`). |
| 2. Dashboard & Availability | `/delivery` (`src/app/delivery/page.tsx`, `DeliveryDashboardClient.tsx`) | SSR load; `POST /api/delivery/status` | 1 | Good light-mode contrast on hero card (`from-emerald-600 to-teal-700`); large Online/Offline switch (`DeliveryDashboardClient.tsx:114-144`). Quick tiles are 2-col on mobile (`grid-cols-2`). | **No `<NotificationBell />`** in `DeliveryShell.tsx:1-99` (riders never see or hear in-app alerts). **Return pickups (`returnDeliveryPartnerId`) are fetched (`page.tsx:28`) but not filtered into `ASSIGNED` or a `RETURNS` tab** (`DeliveryDashboardClient.tsx:86-95`), hiding active returns under `Delivered`. |
| 3. Accept Job | `/delivery` or `/delivery/orders/[id]` (`DeliveryAcceptSheet.tsx`, `SlideToConfirm.tsx`) | `POST /api/delivery/orders/[id]/accept` | 2 (tap + slide) | `SlideToConfirm` (`h-14`, `knobSize = 48`, `touch-none`) prevents accidental pocket-taps. Good! | No reject/decline button; no SLA countdown timer; if `isOnline` is `false`, admin can still assign (`src/app/api/admin/orders/[id]/route.ts:94-107`). |
| 4. Navigate to Seller | Card / Order Detail (`DeliveryDashboardClient.tsx:333`, `orders/[id]/page.tsx:161`) | External link (`maps.google.com`) | 1 | Opens Google Maps directions in new tab (`target="_blank"`). | No fallback if `latitude`/`longitude` and `googleMapsUrl` are both null (uses raw `address` text, which fails in dense Indian mobile markets). Raw `tel:` exposes rider's personal number. |
| 5. Pickup Verification | `/delivery/orders/[id]` (`DeliveryOtpForm.tsx` `step="PICKUP"`) | `POST /api/delivery/orders/[id]/verify` | 3 (tap input, type 6 digits, tap Verify) | `inputMode="numeric"`, `maxLength={6}`. **Small input (`!w-48 text-base`)**, no `autocomplete="one-time-code"`, no confirmation of device model/IMEI. | **No IMEI check, no condition checklist, no pickup photo.** Duplicate/wrong-order OTP risk via dashboard "OTP Verification" tile (`DeliveryDashboardClient.tsx:186` blindly links to `assignedList[0] ?? inProgressList[0]`). 5 wrong tries locks order (`429`) requiring admin call. |
| 6. Buyer Unlock & Navigate | `/delivery` or `/delivery/orders/[id]` (`page.tsx:71-88`) | SSR refresh (`router.refresh()`) | 1 | Buyer shop, address, phone, Maps link are **server-side gated** behind `pickupVerifiedAt` / `COLLECTED` (`page.tsx:71-80`, `orders/[id]/page.tsx:71-80`). **GOOD.** | Once `COMPLETED`, buyer & seller details remain visible indefinitely in `Delivered` tab (harvesting risk). |
| 7. COD Collection & Handover | `/delivery/orders/[id]` (`DeliveryOtpForm.tsx` `step="HANDOVER"`) | `POST /api/delivery/orders/[id]/verify` | 3 | Shows `Collect COD: ₹...` (`orders/[id]/page.tsx:123-128`). | **CRITICAL BUG:** Rider `verify` route (`src/app/api/delivery/orders/[id]/verify/route.ts:283-298`) marks `status: "COMPLETED"` **without setting `paymentStatus: "COLLECTED"`** (unlike admin `verify_handover` at `src/app/api/admin/orders/[id]/route.ts:445`). No cash-vs-UPI split, no cash custody update, no handover photo. |
| 8. Return Pickup | `/delivery/orders/[id]` (`DeliveryReturnPickupForm.tsx`) | `POST /api/upload`, `POST /api/delivery/orders/[id]/return-pickup` | 5+ | Enforces live camera photo + 6-digit Return OTP. | `CameraSelfieCapture` `<input type="file" capture>` allows gallery upload on many Android browsers and has **no client-side compression** (camera photos >4.5 MB fail on Vercel or `/api/upload` 5 MB limit). |
| 9. Profile / Support | `/delivery/profile`, Support tile (`DeliveryDashboardClient.tsx:228-235`) | `PATCH /api/delivery/profile` | 2 | Clean profile form. | Support tile has **no phone number, no WhatsApp link, no SOS button** — static text only. |

---

## 2. Edge-Case Matrix (42 Scenarios)

| # | Situation | Who's Affected | What System Does Today (Code Citation) | What It Should Do | Owner | SLA |
|---|---|---|---|---|---|---|
| 1 | **Seller shop closed / unreachable** | Buyer, Rider, Admin | Rider has no "Shop Closed / Wait" button; order stays `PICKUP_ASSIGNED` or `PICKUP_VERIFICATION_PENDING` indefinitely. | Rider taps "Report Issue → Shop Closed" + uploads storefront photo with timestamp; notifies admin + buyer; auto-reschedule or cancel after 2 attempts. | Rider → Admin | 15 min |
| 2 | **Seller refuses to release phone** | Buyer, Rider, Admin | No refusal flow; rider must call admin; admin cancels via `POST /api/admin/orders/[id]` (`action: "cancel"`). | Rider logs "Seller Refused"; admin verifies via call; order cancelled, seller reliability score penalized. | Rider → Admin | 15 min |
| 3 | **Phone ≠ listing (wrong model / RAM / storage / cracked screen)** | Buyer, Rider | **Nothing.** `DeliveryOtpForm` (`DeliveryOtpForm.tsx:54-101`) only asks for 6-digit OTP; no spec/condition check. | Rider runs 4-point check (Model/RAM/Storage, Screen/Body, IMEI last 4, Power-on) + 2 photos before entering Pickup OTP; mismatch triggers "Hold & Call Admin". | Rider | 10 min |
| 4 | **IMEI mismatch or blacklisted / iCloud / FRP locked phone** | Buyer, Platform | No IMEI field in `Order` (`prisma/schema.prisma:201-271`) or `DeliveryOtpForm`. | Capture/scan IMEI at listing & verify last-4/full IMEI + FMI/FRP off at pickup; block pickup if locked/mismatched. | Rider / Automatic | At pickup |
| 5 | **Seller/Buyer didn't receive OTP (no SMS/WhatsApp)** | Seller, Buyer, Rider | OTPs are only visible inside web portal (`RevealOtp.tsx` / `GET /api/orders/[id]/otp`). WhatsApp/SMS inactive. | Send OTP via WhatsApp/DLT SMS + in-app; keep portal reveal as fallback. | Automatic | Instant |
| 6 | **Pickup/Handover OTP wrong ×5 lockout** | Rider, Seller/Buyer, Admin | `verify/route.ts:69-77, 192-200` returns `429` after 5 failed tries; rider must call admin to run `regenerate_otp`. | Show clear "Locked — Call Ops" button with one-tap `tel:` and auto-alert admin queue when `attempts >= 3`. | Admin | 5 min |
| 7 | **OTP expired (>48h)** | Rider, Admin | `verify/route.ts:78-87, 201-210` returns `410`; requires admin `regenerate_otp`. | Auto-alert admin 4h before expiry; allow 1-tap "Request New OTP" from rider screen. | Automatic / Admin | 5 min |
| 8 | **Buyer shop closed at handover** | Rider, Buyer, Seller | No "Buyer Closed" state; rider holds phone + no custody log. | Rider marks "Delivery Attempted (Closed)" + photo; phone stays in rider custody with 2nd attempt next morning or return to seller. | Rider → Admin | 15 min |
| 9 | **Buyer refuses phone after inspection at doorstep** | Buyer, Seller, Rider | No doorstep-rejection flow; buyer cannot cancel once `pickupVerifiedAt` is set (`src/app/api/orders/[id]/cancel/route.ts:64-72`). | Rider selects "Doorstep Rejection" + reason + photo; admin approves reverse trip to seller; Handover OTP not entered. | Rider → Admin | 15 min |
| 10 | **Buyer short on COD cash** | Buyer, Rider | No partial/shortfall handling; `DeliveryOtpForm` has no amount field. | Strict rule: **never hand over without 100% payment** (cash or verified company UPI QR). Log "Payment Shortfall" & hold device. | Rider | Immediate |
| 11 | **Counterfeit / torn / soiled currency notes** | Rider, Platform | No cash guidelines or UPI fallback. | Equip riders with UV/marker check for ₹500 notes; allow company-UPI QR fallback for >₹10,000 COD. | Rider / Ops | Immediate |
| 12 | **Partial payment (part cash + part UPI)** | Rider, Finance | `Order.paymentMethod` is single string `"COD"` (`schema.prisma:223`). | Support split recording (`cashCollectedPaise` + `upiRef`) or disallow split in pilot (100% cash OR 100% company UPI). | Automatic / Finance | Pilot rule |
| 13 | **Buyer tries to pay via rider's personal UPI** | Platform, Rider | No policy or QR check in app. | **Prohibited.** Show dynamic/static Company UPI QR on handover screen; personal UPI = immediate suspension. | Ops / Rider | Immediate |
| 14 | **Rider handover sets COMPLETED but leaves `paymentStatus = "PENDING"`** | Finance, Ops | `src/app/api/delivery/orders/[id]/verify/route.ts:283-298` omits `paymentStatus: "COLLECTED"`! | Fix `verify/route.ts` to atomically set `paymentStatus: "COLLECTED"` + create cash-custody ledger entry. | Automatic (Bug fix) | P0 fix |
| 15 | **Rider phone dies / loses data mid-order** | Rider, Admin | Rider cannot log in without password; no offline cache. | Admin keeps standby phone/powerbank policy; rider calls Ops hotline; admin can verify OTP on rider's behalf (`admin/orders/[id]/route.ts:220-461`) after voice check. | Admin | 15 min |
| 16 | **Rider accident / SOS / medical emergency** | Rider, Admin | Profile stores `bloodGroup` (`schema.prisma:91`), no emergency contact name, no SOS button. | Add 1-tap SOS button calling Ops + sharing GPS; store Emergency Contact Name & Phone; group accident insurance. | Rider → Admin | <2 min |
| 17 | **Rider goes silent (no accept / no movement)** | Buyer, Seller, Admin | No SLA timer or auto-escalation; order sits in `PICKUP_ASSIGNED` forever. | T+3 min unaccepted → alert admin + re-offer; T+30 min no pickup → admin calls rider & reassigns. | Automatic → Admin | 3 min / 30 min |
| 18 | **Rider vehicle breakdown mid-transit (after pickup)** | Buyer, Seller, Rider | `reassign_delivery` (`admin/orders/[id]/route.ts:162-195`) silently swaps `deliveryPartnerId` with **no custody handover**, **no notification**, and locks Rider A out! | Require **Rider-to-Rider Custody Handover OTP** + photo when reassigning after `COLLECTED`. | Admin + Riders | 20 min |
| 19 | **Rider has 2+ orders & enters wrong order's OTP** | Rider, Buyer/Seller | Dashboard "OTP Verification" tile (`DeliveryDashboardClient.tsx:186`) links blindly to `assignedList[0] ?? inProgressList[0]`. | Remove blind shortcut or require explicit order card tap; display `#orderNumber`, `productTitle`, and `shopName` prominently above OTP box. | Automatic (UX fix) | P1 fix |
| 20 | **Rider cancels / refuses after accepting** | Admin, Buyer, Seller | Rider has **no cancel/unassign button** after `accept`. | Allow "Release Job (Before Pickup)" with reason; auto-alerts admin for immediate reassignment. | Rider → Admin | 5 min |
| 21 | **No riders online when order is placed** | Buyer, Seller, Admin | Order stays `RECEIVED`; admin sees no alert; `assign_pickup` even allows assigning `isOnline: false` riders (`admin/orders/[id]/route.ts:94-107`). | Ops console shows "0 Riders Online" red banner; block assigning offline riders unless admin overrides with confirmation. | Admin / Automatic | 10 min |
| 22 | **Order stuck in any state > N min** | Buyer, Seller, Ops | `admin/tracking/page.tsx` lists active orders with `updatedAt`, no SLA highlight or alert. | Highlight orders exceeding SLA (`RECEIVED >15m`, `PICKUP_ASSIGNED >3m`, `COLLECTED >120m`) in red on Ops Board. | Automatic → Admin | Real-time |
| 23 | **GPS off / inaccurate / shop inside basement market** | Rider | `buildGoogleMapsDirectionsUrl` (`src/backend/lib/maps.ts:5-45`) uses lat/lng or raw address; no landmark/floor field. | Add `shopLandmark` / `floorNumber` to dealer profile; show "Call Shop for Landmark" button prominently. | Dealer / Rider | At pickup |
| 24 | **Camera permission denied or `getUserMedia` fails** | Rider | `CameraSelfieCapture.tsx:42-59` shows generic text error and offers `<input type="file" capture>` (which may open gallery). | Show step-by-step "Enable Camera in Chrome Settings" visual; block gallery selection on return/condition photos where possible. | Rider / UX | Immediate |
| 25 | **Photo > 4.5 MB on 12MP–48MP Android camera** | Rider | `CameraSelfieCapture.tsx` `<input type="file">` uploads raw file; `/api/upload/route.ts:12` rejects >5 MB, Vercel rejects >4.5 MB (`413`). | Client-side canvas resize/compress to max 1280px JPEG (~250 KB) before upload. | Automatic (UX fix) | P1 fix |
| 26 | **No 4G / patchy network at handoff** | Rider | `fetch()` fails with `"Network error while verifying OTP"` (`DeliveryOtpForm.tsx:46-47`); photos not queued. | Queue photos in IndexedDB with retry; for OTP (requires server), show "Weak Signal — Retry / Call Admin for Voice Verify". | Automatic / Admin | 5 min |
| 27 | **Duplicate tap on Accept or OTP Verify** | Rider | `DeliveryOtpForm` disables button while `loading`; `SlideToConfirm` sets `busy`; `accept` returns `409` on second call (`accept/route.ts:25-30`). | Keep idempotent/optimistic lock; handle `409` gracefully by refreshing UI instead of showing scary red error. | Automatic | Immediate |
| 28 | **Order cancelled by buyer/admin while rider is en route** | Rider | `cancel/route.ts:109-116` creates `Notification` row, **but `DeliveryShell` has no `NotificationBell`**! Rider arrives at seller for a cancelled order! | Render `NotificationBell` + push/WhatsApp alert to rider immediately; block pickup OTP; pay rider dry-run allowance if already en route. | Automatic + Admin | Immediate |
| 29 | **Admin reassigns order without notifying old/new rider** | Riders, Admin | `reassign_delivery` (`admin/orders/[id]/route.ts:162-195`) creates **zero notifications**! | Send notification + push/WhatsApp to BOTH old rider ("Job Reassigned") and new rider ("New Job Assigned"). | Automatic (Bug fix) | P1 fix |
| 30 | **Return pickup assigned to rider, hidden in UI** | Rider, Buyer | `DeliveryDashboardClient.tsx:86-95` has no `RETURNS` tab; `COMPLETED` orders with `returnStatus: "PICKUP_ASSIGNED"` stay in `Delivered` tab! | Add dedicated `Returns` badge/tab in `DeliveryDashboardClient` whenever `returnStatus === "PICKUP_ASSIGNED"`. | Automatic (Bug fix) | P0 fix |
| 31 | **Return pickup: buyer denies return or refuses to hand over phone** | Rider, Buyer, Admin | `DeliveryReturnPickupForm.tsx` only has Photo + OTP; no "Buyer Refused Return" action. | Rider logs "Return Cancelled at Doorstep"; admin closes return request (`RETURN_REJECTED`/`CANCELLED`). | Rider → Admin | 15 min |
| 32 | **Return pickup: buyer hands over swapped/damaged phone** | Seller, Platform | Rider takes 1 photo (`DeliveryReturnPickupForm.tsx:66-72`); no IMEI comparison against original pickup. | Rider verifies IMEI matches original order + captures front/back/screen-on photos; if damaged/swapped, **reject pickup at doorstep** & call admin. | Rider → Admin | 10 min |
| 33 | **Heavy rain / bandh / local market holiday** | All | No city/zone pause or holiday calendar; orders still placed. | Ops toggle "Zone Pause / Rain Delay" banner on checkout; extend OTP expiry from 48h or auto-notify buyers of +1 day SLA. | Admin | 30 min |
| 34 | **High-value phone (>₹40,000) theft / snatching risk** | Rider, Platform | No order-value cap, no transit insurance, no dual-rider/escort rule. | Pilot cap ₹25,000/order; require tamper-evident security bag + goods-in-transit insurance above ₹25k. | Ops | Before launch |
| 35 | **Rider holds excessive COD cash (>₹50,000)** | Platform, Rider | **No cash-in-hand tracking or cap** in DB (`prisma/schema.prisma`) or UI. | Track `riderCashBalancePaise`; block new COD assignments above ₹50,000 until bank/office deposit is verified. | Automatic / Admin | Daily EOD |
| 36 | **Rider deposits cash with shortfall** | Finance, Rider | No daily cash reconciliation or shortfall workflow. | Daily EOD cash settlement sheet; shortfall logged as `RIDER_SHORTFALL` ledger entry, deducted from payout / escalated if >₹500. | Admin / Finance | Daily EOD |
| 37 | **Rider harvests dealer phone numbers/addresses from history** | Dealers (Privacy) | `src/app/delivery/page.tsx:84-88` shows buyer & seller phone/address for **all** `COMPLETED` orders forever. | Mask phone & exact address on `COMPLETED` orders >24h old; show only Shop Name + Order # in history. | Automatic | P1 fix |
| 38 | **Manual runner assigned without rider account (`pickupPersonName`)** | Ops, Security | `assign_pickup` (`admin/orders/[id]/route.ts:91-114`) allows typing any name string without `deliveryPartnerId`. | Disallow unauthenticated runners in production; every rider must have a verified `DELIVERY` account. | Admin / Policy | Before launch |
| 39 | **Admin pauses/deactivates rider who has active `COLLECTED` order** | Ops, Seller, Buyer | `PATCH /api/admin/delivery-partners` (`route.ts:183-189`) increments `tokenVersion` (logs rider out immediately!) even if they hold a phone/cash! | Warn admin if rider has `activeTrips > 0` or `cashInHand > 0`; force reassignment/settlement before deactivation. | Admin / Automatic | Immediate |
| 40 | **Rider browser tab closed / backgrounded when job assigned** | Rider | `NotificationBell` polls every 8s only when `!document.hidden` (`NotificationBell.tsx:71-75`); Web Audio fails without gesture (`sound.ts:43-45`). | Implement Web Push (VAPID) + WhatsApp Business template + 3-min admin call fallback. | Automatic → Admin | 3 min |
| 41 | **Seller/Buyer asks rider to wait >15 min ("chai/customer busy")** | Rider, Other Orders | No wait-time tracking. | 10-min free wait timer; at 10 min rider taps "Customer Delay", triggering automated WhatsApp/call to dealer; at 20 min rider may leave & reschedule. | Rider → Admin | 20 min |
| 42 | **Admin assigns Pickup OTP & Handover OTP generated at order creation (`orders/route.ts:140-145`)** | Security, Ops | Both OTPs expire in 48h from order creation; if pickup takes >48h, OTP is expired before rider arrives. | Generate Pickup OTP on `assign_pickup` (24h TTL) and Handover OTP on `PICKUP_VERIFIED` (24h TTL). | Automatic | At state change |

---

## 3. Dispatch & Admin Ops Console Spec (H-46)

Manual admin assignment (`src/app/admin/orders/[id]/page.tsx`) is acceptable **only** for a capped pilot (<30 orders/day). Beyond that, `/admin/orders` + `/admin/tracking` lack the operational controls needed to prevent founder-phone-call chaos:

### Minimum Viable Ops Console (`/admin/ops`)
1. **Live Kanban / 5-Lane Board:**
   - `Unassigned (RECEIVED)` — sorted oldest first, red SLA badge if >15 min.
   - `Awaiting Accept (PICKUP_ASSIGNED)` — countdown timer from assignment; red at >3 min.
   - `En Route to Seller (PICKUP_VERIFICATION_PENDING)` — red at >45 min.
   - `In Transit / COD (COLLECTED / HANDOVER_PENDING)` — shows COD amount held; red at >120 min.
   - `Returns & Exceptions` — pending return approvals, return pickups, doorstep disputes, 5× OTP lockouts.
2. **Smart Assignment Dropdown (on each `RECEIVED` card):**
   - Filter to `isActive = true` AND `isOnline = true` riders first (show `Offline` riders disabled with override warning).
   - Display per rider: **Active Trips**, **Cash-in-Hand (₹)** vs Cap (₹50,000), and **Zone/City** match.
3. **One-Click Reassign with Guardrails:**
   - Mandatory `reason` dropdown (`Rider Unavailable`, `Breakdown`, `SLA Breach`, `Zone Change`).
   - If order is `COLLECTED` / `HANDOVER_PENDING`, require **Custody Handover OTP** between Rider A and Rider B.
   - Auto-notify both old and new rider.
4. **Rider Cash Outstanding Widget:**
   - Table of riders with `COD Collected Today`, `Deposited`, `Pending Cash-in-Hand`, and 1-click "Mark Cash Deposited" with UTR/receipt reference.

### Scaling Threshold for Auto-Dispatch
- **Trigger:** When daily volume exceeds **30 orders/day** OR active fleet exceeds **10 riders** (or 2+ zones).
- **Design:** Offer-based auto-dispatch to top 2 nearest online riders (with `cashInHand < cap` and `activeTrips < 3`), 90-second accept window with loud Web Push/WhatsApp ring, falling back to next rider, and escalating to Admin Exception Queue at T+3 min.

---

## 4. Notification Plan (H-45)

### Current State (Confirmed Broken for Riders)
1. `DeliveryShell.tsx:1-99` **does not render `<NotificationBell />`**, so riders get **zero** in-app notifications or chimes even when `assign_pickup` (`admin/orders/[id]/route.ts:146-155`), `return/route.ts:134-138`, or `cancel/route.ts:110-115` inserts `Notification` rows.
2. Even where `NotificationBell.tsx` is rendered, it polls `/api/notifications` every 8s **only while `!document.hidden`** (`NotificationBell.tsx:71-75`), and `playNotificationChime()` (`src/frontend/lib/sound.ts:21-46`) is silently swallowed by browser autoplay policies until a user gesture.
3. WhatsApp Business and SMS are inactive placeholders (Brief §2).

### Channel Evaluation
| Channel | Android Chrome | iOS Safari | Works When Browser Closed? | India Compliance / Cost | Verdict |
|---|---|---|---|---|---|
| **PWA Web Push (VAPID + Service Worker)** | Excellent (background push + vibration + sound) | Requires iOS 16.4+ **and** user must "Add to Home Screen" | **Yes** (Android); Yes if installed PWA (iOS) | Free; no DLT needed | **Primary** for Android riders |
| **WhatsApp Business API** | Excellent | Excellent | **Yes** | Pre-approved utility templates + user opt-in; ~₹0.12–0.80/msg | **Primary** for OTPs & backup for riders |
| **Transactional SMS** | Excellent | Excellent | **Yes** | **TRAI TCCCPR 2018 DLT mandatory:** PE ID + 6-char Header + Content Template (`{#numeric#}`/`{#alphanumeric#}`) + PE-TM chain binding + URL whitelisting; ~₹0.15–0.25/SMS | **Required** for DLT-compliant OTP fallback |
| **Admin Phone Call** | N/A | N/A | **Yes** | Manual ops time | **Escalation fallback** |

### Escalation Ladder (Assignment & Critical Alerts)
- **T+0s:** Send **PWA Web Push** (high priority, vibration) + **WhatsApp utility message** (`New Pickup #TRD-... at <Seller Shop>. Tap to accept: <link>`).
- **T+3 min (Unaccepted):** Re-ping rider + flash red alert on Admin Ops Board.
- **T+5 min (Still Unaccepted):** Admin calls rider (`tel:`) or reassigns to next online rider.

---

## 5. Camera, GPS, OTP & Doorstep Privacy (H-61)

### Camera & Photo Upload (`CameraSelfieCapture.tsx`, `src/app/api/upload/route.ts`)
- **Gallery bypass:** `CameraSelfieCapture.tsx:128-137` renders `<input type="file" accept="image/*" capture={facingMode}>`. On several Android OEM browsers, this opens a file picker allowing pre-saved gallery photos instead of a live photo. Add a `liveOnly` prop on rider condition/return captures that hides gallery fallback when `getUserMedia` is available.
- **4.5 MB / 5 MB failure:** `src/app/api/upload/route.ts:12, 61-66` caps at 5 MB, and Vercel Functions cap request bodies at **4.5 MB** (Brief F2). Modern 12MP–48MP Android cameras produce 6–12 MB JPEGs, causing `413 FUNCTION_PAYLOAD_TOO_LARGE` when uploaded via `<input type="file">`. **Fix:** Compress/resize client-side on a `<canvas>` (max 1280px, JPEG quality 0.8 → ~200–350 KB) before `POST /api/upload`.
- **Permission-denied recovery:** `CameraSelfieCapture.tsx:57-59` shows a single-line error. Add an inline 2-step guide ("Tap 🔒 in address bar → Permissions → Camera → Allow → Reload").

### OTP Ergonomics (`DeliveryOtpForm.tsx`, `DeliveryReturnPickupForm.tsx`)
- `inputMode="numeric"` and `maxLength={6}` are present (good).
- **Missing:** `autoComplete="one-time-code"`, large high-contrast digits (`text-2xl tracking-[0.4em] w-full` instead of `!w-48 text-base`), and an explicit order context header inside the OTP card (`#TRD-xxx • iPhone 15 • Seller: ABC Mobiles`) to prevent wrong-order OTP entry.

### GPS & Maps (`src/backend/lib/maps.ts`)
- `buildGoogleMapsDirectionsUrl` prioritizes `latitude`/`longitude` (good), then `googleMapsUrl` regex, then `encodeURIComponent(address)`.
- When `latitude`/`longitude` are missing, `address` alone in Indian markets (e.g., "Shop 12, Gaffar Market") often drops the pin 500m away. Make shop geo-pin (`latitude`/`longitude`) mandatory during dealer verification.

### Privacy & Trust at Doorstep
- **Confirmed GOOD:** `src/app/delivery/page.tsx:71-89` and `src/app/delivery/orders/[id]/page.tsx:71-80` withhold `buyer.shopName`, `buyer.name`, `buyer.address`, `buyer.phone`, and `buyerMapUrl` **server-side** until `pickupVerifiedAt` or `COLLECTED`/`HANDOVER_PENDING`/`COMPLETED`.
- **Gap:** Completed orders remain in `Delivered` tab with full buyer & seller phone numbers and addresses indefinitely (`delivery/page.tsx:84-88`). Mask contact details 24h after `COMPLETED`.

---

## 6. Rider Onboarding, Safety & Classification (H-08)

### Current State in Code
`DeliveryPartnerManager.tsx:190-298` and `src/app/api/admin/delivery-partners/route.ts:12-32` collect only: `name`, `phone`, `altPhone`, `email`, `address`, `bloodGroup`, `livePhoto`, `username`, `password`.

### Mandatory Pre-Launch Onboarding & Safety Checklist
1. **KYC & Verification:** Collect Government ID (Aadhaar last-4 / masked + Driving License), Vehicle RC & number, and **Police Verification Certificate** (or third-party background check — *counsel to confirm statutory requirement*).
2. **Privacy Fix:** Replace `bloodGroup` (`schema.prisma:91`) with **Emergency Contact Name, Relation & Phone** (unless explicit DPDP health-data consent is collected).
3. **Security Fix:** Remove `passwordEnc` (`admin/delivery-partners/route.ts:140`) and plaintext password display (`DeliveryPartnerManager.tsx:417`, `admin/delivery/[id]/page.tsx:95`); use reset-only passwords.
4. **Safety & Insurance:**
   - **Goods-in-Transit Insurance** (or pilot order-value cap ≤₹25,000) covering theft/damage while in rider custody.
   - **Rider Accident Insurance** + **1-tap SOS button** in `DeliveryShell`.
   - **Night-Delivery Cutoff:** Disable new assignments after **8:30 PM IST** (or high-value pickups after 7:00 PM IST).
   - **Cash-in-Hand Cap:** Hard cap ₹50,000 per rider; EOD deposit mandatory.
5. **Payouts & Agreement:** Weekly/daily payout statement view in `/delivery/profile` (trips, base pay, incentives, COD deductions) + signed Rider Agreement (`acceptedTermsAt` for `DELIVERY` accounts).
6. **Questions for Counsel (H-08):**
   - Are TRADe's delivery partners classified as **"platform workers"** and TRADe as an **"aggregator"** under the **Code on Social Security, 2020** (in force 21 Nov 2025; Central Rules 8 May 2026) and state gig-worker laws (e.g., Karnataka, Telangana)?
   - What **Rule 48 worker registration**, **1–2% turnover / 5% payout contribution**, and **police-verification / insurance** mandates apply at pilot vs public scale?

---

## 7. Capped Pilot Plan (H-55)

- **Geography:** 1 city, 1–2 dense mobile-market zones (e.g., Karol Bagh / Gaffar Market or Lamington Road / Andheri) to keep rider deadhead <20 min.
- **Participants:** 15–30 pre-vetted dealers; **2–5 dedicated riders** on fixed shift + per-trip incentive.
- **Guardrails:**
  - **Order-value cap:** ₹25,000 max per phone in Weeks 1–2.
  - **Rider cash-in-hand cap:** ₹50,000 max; daily EOD cash reconciliation.
  - **100% manual admin review** of every order, pickup photo, and COD deposit for 14 days.
  - **Daily 15-min Ops Standup** at 10:00 AM IST reviewing stuck orders, OTP lockouts, and cash variances.
- **Success Metrics (Week 2 Targets):**
  - Pickup success rate ≥ **92%** (first attempt)
  - Handover success rate ≥ **95%**
  - Median time-to-pickup ≤ **45 min**
  - Cash shortfall = **₹0** (100% reconciled EOD)
  - Disputes per 100 orders ≤ **3**
- **Kill Criteria (Pause Pilot Immediately If):**
  - Any unrecovered cash shortfall > ₹2,000 or lost/stolen device in transit.
  - >10% of orders experience IMEI/condition disputes or doorstep rejections.
  - Median pickup time > 90 min for 3 consecutive days.

---

## 8. Findings

### F-OPS-001 — Rider handover completion leaves `paymentStatus` as `"PENDING"` (COD cash tracking broken)
Severity: **P0** · Type: Bug · Confidence: High · Pilot-OK: **N**  
Hypothesis: H-02 → CONFIRMED  
Evidence: `src/app/api/delivery/orders/[id]/verify/route.ts:283-298` updates `status: "COMPLETED"`, `handoverVerifiedAt`, and `handoverVerifiedBy`, but omits `paymentStatus: "COLLECTED"` (compare `src/app/api/admin/orders/[id]/route.ts:445`). `prisma/schema.prisma:67-114` has no rider cash-in-hand or deposit ledger.  
Impact: Every rider-completed COD order appears unpaid (`PENDING`) in the database, making automated rider cash-custody reconciliation impossible and creating direct cash-theft/shortfall exposure.  
Fix (concept): Atomically set `paymentStatus: "COLLECTED"` in `verify/route.ts` and record a `RIDER_CASH_CUSTODY` ledger/balance increment on `User` with EOD deposit reconciliation.  
Verify by: Integration test calling `POST /api/delivery/orders/[id]/verify` (`step: "HANDOVER"`) and asserting `order.paymentStatus === "COLLECTED"`.

### F-OPS-002 — Return pickups assigned to riders are hidden in the Rider Dashboard UI
Severity: **P0** · Type: Bug · Confidence: High · Pilot-OK: **N**  
Evidence: `src/app/delivery/page.tsx:28` fetches orders where `returnDeliveryPartnerId: user.id`, but `src/frontend/components/delivery/DeliveryDashboardClient.tsx:86-95` only filters `assignedList` (`PICKUP_ASSIGNED` / `PICKUP_VERIFICATION_PENDING`), `inProgressList`, and `deliveredList` (`COMPLETED`). Completed orders with `returnStatus: "PICKUP_ASSIGNED"` land in the `Delivered` tab with a `"View Details"` button.  
Impact: Riders will miss assigned 7-day return pickups unless they manually open the `Delivered` tab and click into each old order, breaking reverse logistics SLAs.  
Fix (concept): Pass `returnStatus` and `isReturnTask` in `DeliveryCardOrder` and surface active return pickups (`returnStatus === "PICKUP_ASSIGNED"`) in a dedicated `Returns` tab (and hero counter).  
Verify by: Component/E2E test rendering `DeliveryDashboardClient` with a `COMPLETED` order having `returnStatus: "PICKUP_ASSIGNED"` and verifying it appears in active/returns view.

### F-OPS-003 — Zero device inspection, IMEI verification, or condition photo on forward pickup/handover
Severity: **P0** · Type: Design gap · Confidence: High · Pilot-OK: **N** (requires manual ops mitigation if piloted)  
Hypothesis: H-50 → CONFIRMED  
Evidence: `src/frontend/components/delivery/DeliveryOtpForm.tsx:54-101` only collects a 6-digit OTP for `PICKUP` and `HANDOVER`; `prisma/schema.prisma:201-271` has no IMEI or forward-pickup condition photo fields (only `returnConditionPhotoUrl` at line 254).  
Impact: Riders can pick up wrong-model, cracked, iCloud/FRP-locked, or blacklisted phones; buyers/sellers can claim transit damage with zero photographic proof at pickup/handover.  
Fix (concept): Add a 4-point pickup checklist (IMEI last-4, power-on, screen/body match, lock-off) + mandatory live condition photo before enabling Pickup OTP submission.  
Verify by: E2E test verifying `POST /api/delivery/orders/[id]/verify` (`PICKUP`) rejects requests missing required condition photo/checklist confirmation.

### F-OPS-004 — Riders receive zero in-app, push, WhatsApp, or SMS alerts when assigned or cancelled
Severity: **P1** · Type: Missing capability · Confidence: High · Pilot-OK: **Y** (manual phone calls in pilot)  
Hypothesis: H-45 → CONFIRMED  
Evidence: `src/frontend/components/delivery/DeliveryShell.tsx:1-99` does not render `<NotificationBell />`. `src/frontend/components/NotificationBell.tsx:71-75` polls every 8s only while `!document.hidden`, and `src/frontend/lib/sound.ts:43-45` catches autoplay blocks. `public/` has no service worker (`sw.js`) or `manifest.json`. WhatsApp/SMS are inactive.  
Impact: Riders miss new assignments and mid-route order cancellations (`src/app/api/orders/[id]/cancel/route.ts:109-116`), causing wasted trips and missed SLAs.  
Fix (concept): Mount `NotificationBell` in `DeliveryShell`, add PWA Web Push (VAPID) + WhatsApp Business/DLT-SMS assignment & cancellation alerts, and 3-min admin escalation.  
Verify by: Manual test on Android Chrome with browser backgrounded confirming push notification receipt on `assign_pickup` and `cancel`.

### F-OPS-005 — Camera upload lacks client-side compression and allows gallery bypass
Severity: **P1** · Type: Design gap · Confidence: High · Pilot-OK: **Y** (with rider training)  
Hypothesis: H-61 → CONFIRMED  
Evidence: `src/frontend/components/admin/CameraSelfieCapture.tsx:128-137` uploads raw `<input type="file">` blobs without resizing; `src/app/api/upload/route.ts:12, 61-66` rejects files >5 MB (and Vercel Functions reject >4.5 MB with `413`).  
Impact: High-res Android camera photos (6–12 MB) fail at return pickup (`DeliveryReturnPickupForm.tsx`), stranding the rider at the buyer's shop; gallery picker also allows uploading stale photos.  
Fix (concept): Resize/compress all selected/captured images client-side via `<canvas>` to max 1280px JPEG (~250 KB) before upload, and hide gallery fallback when `getUserMedia` is available.  
Verify by: Upload test with an 8 MB JPEG verifying client-side compression produces <1 MB payload accepted by `/api/upload`.

### F-OPS-006 — Reassigning a delivery sends no notifications and lacks mid-transit custody handover
Severity: **P1** · Type: Bug / Design gap · Confidence: High · Pilot-OK: **Y** (manual admin coordination)  
Hypothesis: H-46 → CONFIRMED  
Evidence: `src/app/api/admin/orders/[id]/route.ts:162-195` (`reassign_delivery`) updates `deliveryPartnerId` with no `notification.createMany`, no `reason`, and no check for `status === "COLLECTED"` / `"HANDOVER_PENDING"`.  
Impact: If a rider's bike breaks down after pickup, reassigning locks the first rider out while the phone is still in their bag, with zero custody trail or alert to either rider.  
Fix (concept): Require a `reason`, notify both old and new riders, and require a Custody Handover OTP when `status` is `COLLECTED` or `HANDOVER_PENDING`.  
Verify by: Integration test on `reassign_delivery` asserting notifications are created for old & new riders and `COLLECTED` orders require custody confirmation.

### F-OPS-007 — Admin can assign offline riders or unauthenticated runner names; no ops SLA board
Severity: **P1** · Type: Design gap · Confidence: High · Pilot-OK: **Y** (manual ops)  
Hypothesis: H-46 → CONFIRMED  
Evidence: `src/app/api/admin/orders/[id]/route.ts:94-114` only checks `partner.isActive`, ignoring `partner.isOnline`, and permits free-text `pickupPersonName` without `deliveryPartnerId`. `src/app/admin/tracking/page.tsx` has no SLA timers or unassigned/exception queues.  
Impact: Orders get assigned to offline riders or untracked runners, causing silent pickup delays.  
Fix (concept): Block `isOnline === false` assignments by default, remove free-text runner bypass in prod, and add SLA-badged Kanban lanes to `/admin/ops`.  
Verify by: API test verifying `assign_pickup` rejects an offline `deliveryPartnerId` unless explicit `forceOffline` flag is passed.

### F-OPS-008 — Dashboard "OTP Verification" shortcut risks wrong-order OTP entry; Support tile has no contact/SOS
Severity: **P2** · Type: Design gap · Confidence: High · Pilot-OK: **Y**  
Evidence: `src/frontend/components/delivery/DeliveryDashboardClient.tsx:186` links the "OTP Verification" quick tile directly to `firstOtpOrder` (`assignedList[0] ?? inProgressList[0]`). Lines `228-235` render static support text with no `tel:` or SOS link.  
Impact: Riders juggling 2+ jobs can tap the quick tile and enter an OTP for the wrong order, burning attempts toward the 5-try lockout; riders in distress have no 1-tap Ops/SOS call.  
Fix (concept): Remove the blind `firstOtpOrder` link (scroll/filter to active OTP orders instead) and add 1-tap Ops `tel:` / WhatsApp / SOS buttons in the Support panel.  
Verify by: UI check confirming Support panel has working `tel:` link and OTP Verification tile does not jump blindly when >1 active order exists.

### F-OPS-009 — Rider onboarding lacks KYC/police verification, insurance, agreement, and exposes reversible passwords
Severity: **P1** · Type: Ops gap / Security · Confidence: High · Pilot-OK: **N** (KYC + agreement required before pilot)  
Hypothesis: H-08 → PARTIAL (onboarding exists, safety/compliance missing)  
Evidence: `src/frontend/components/admin/DeliveryPartnerManager.tsx:190-298` and `src/app/api/admin/delivery-partners/route.ts:128-143` collect `bloodGroup` and `livePhoto` only, store `passwordEnc: encryptOtp(rawPassword)`, and display plaintext passwords in admin (`DeliveryPartnerManager.tsx:417`, `src/app/admin/delivery/[id]/page.tsx:95`). No Aadhaar/DL/RC, police verification, emergency contact name, or rider agreement.  
Impact: Unvetted riders handle high-value phones and ₹50k+ COD cash; reversible passwords violate baseline credential hygiene; `bloodGroup` without consent creates DPDP exposure.  
Fix (concept): Add DL/ID/RC + police-verification status, emergency contact name/phone (replace `bloodGroup`), rider agreement acceptance, and remove `passwordEnc` (reset-only).  
Verify by: Schema + API check confirming `passwordEnc` is removed and rider activation requires KYC fields + agreement.

### F-OPS-010 — Completed order history exposes dealer phone/address indefinitely; Pickup/Handover OTPs expire from order creation
Severity: **P2** · Type: Design gap · Confidence: High · Pilot-OK: **Y**  
Evidence: `src/app/delivery/page.tsx:84-88` returns full `sellerPhone`, `sellerAddress`, `buyerPhone`, `buyerAddress` for all `COMPLETED` orders. `src/app/api/orders/route.ts:140-145` generates both `pickupOtpExpiresAt` and `handoverOtpExpiresAt` at order creation (+48h).  
Impact: Riders retain permanent contact lists of all dealers (off-platform poaching / privacy risk); slow pickups (>48h) hit expired OTPs.  
Fix (concept): Mask phone/address on `COMPLETED` orders >24h old; generate Pickup OTP on `assign_pickup` and Handover OTP on `PICKUP_VERIFIED` (already regenerated there in `verify/route.ts:127-129`).  
Verify by: Page/API test confirming `COMPLETED` orders >24h old return `null` for `sellerPhone`/`buyerPhone` to `DELIVERY` users.
