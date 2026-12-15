# TRADe user flows and screen review

Implementation update: The shop Account now includes setup guidance, recent orders and listing status; sign-in offers support guidance; admin has queue filters and return inspection actions; riders have a getting-started guide and issue guidance. Authenticated flows still require end-to-end verification. The review below records the earlier baseline.

Review date: 15 December 2026. This is a reference to the current implementation and the supplied local captures, not a promise that every path was exercised. A shop owner can be a seller, buyer, or both. “Owner” under admin means the privileged platform role, not a shop owner.

## Shop owner

```mermaid
flowchart TD
 A[Admin creates shop account] --> B[Sign in /login]
 B -->|First acceptance outstanding| C[Welcome: terms, privacy, age]
 B -->|Already accepted| D[Customer View]
 C --> D
 D --> E[Browse customer catalog and device details]
 D --> F[Set up or enter Portal PIN]
 F --> G[Dealer portal: Buy, Sell, Rewards, Account]
 G --> H[Buy: review device, fees and COD; place order]
 G --> I[Sell: enter device details and photos]
 I --> J[Pending verification; admin reviews listing]
 J -->|Approved| K[Published in marketplace]
 J -->|Rejected| L[Rejected listing]
 H --> M[Account: buy orders and handover OTP]
 K --> N[Account: sell orders and pickup OTP]
 M --> O[Track delivery; cancel before pickup]
 O --> P[After delivery: request eligible return]
 G --> Q[Account: location, email, PIN and subscription]
 B -->|Inactive account or subscription| R[Sign-in blocked; contact admin]
```

1. Admin onboards the shop and supplies credentials. Sign in with user ID and password; bot verification may be required. An inactive account or subscription blocks sign-in (`src/app/api/auth/login/route.ts`).
2. If terms have not been accepted, `/welcome` asks for terms and policies, privacy consent and confirmation of age/authority. Continue opens Customer View. This is an existing consent gate, not a product walkthrough (`src/frontend/components/WelcomeGate.tsx`).
3. Customer View lets a shop show devices without dealer prices. Use Dealer Portal to set up or enter a 4–6 digit PIN; Account also provides PIN and shop location controls (`PortalSwitchButton.tsx`, `PortalPinSetupCard.tsx`). PIN use in listing and order APIs is conditional on a configured PIN. Admin can reset a PIN; repeated wrong PIN attempts can temporarily lock it.
4. For buying, browse `/mobiles`, open `/product/[slug]`, review condition, charges and COD total, and place the order. Account links to buy-order details, tracking and buyer handover OTP. Cancellation is offered before pickup; eligible completed orders can request a return within seven days of verified handover. The buyer supplies a reason and may add notes and a photo.
5. For selling, complete `/sell`, provide device details and media, and submit. The seller listing API creates `PENDING_VERIFICATION`; admin can verify and publish or reject it. Account shows listings and sell orders; seller shares the pickup OTP with the rider. Some listings can be edited or removed depending on status.
6. Account shows the subscription status, expiry and shop details. The screen instructs users to contact admin for renewal; the login API blocks an inactive subscription, so the account-page renewal notice is not necessarily accessible after a fresh blocked sign-in. Admin manages renewal. Exact recovery contact and experience need verification.

**Screen review:** `mobile-login.png` and `desktop-login.png` show clear fields but no visible recovery or help action. `mobile-home.png` distinguishes Customer View and offers Dealer Portal, though several device images are blank or broken in this capture. `mobile-product.png` and `desktop-product.png` show price and COD breakdown before ordering; the mobile form is far below the gallery and the long placeholder is clipped. `mobile-sell.png` is a long single-column form and says published listings are immediately visible; this does not explain that submission starts in verification. `mobile-account.png` combines setup, orders and listings on a very long page, and some thumbnails show broken-image text. `mobile-order-detail.png` provides a stepper and timeline, but its narrow timeline shows an internal evidence URL split across lines and a timestamp at the edge. These are observations of captures, not proof of production image failures.

## Admin and platform owner

```mermaid
flowchart TD
 A[Admin sign-in /admin/login] --> B[Operations overview and queues]
 B --> C[Shop owners: create, manage credentials, PIN, location and subscription]
 B --> D[Delivery partners: create, manage and review availability]
 B --> E[Listings: review, verify and publish or reject]
 B --> F[Orders: open order, assign or reassign rider]
 F --> G[Track pickup, OTPs, handover and timeline]
 G --> H[Review reported issues; resolve or recover failed order]
 G --> I[Review return request]
 I -->|Approve and assign rider| J[Return pickup and subsequent completion]
 I -->|Reject| K[Buyer sees return status]
 B --> L[Activity and reports]
 L --> M[Owner-only controls where authorized]
```

1. Sign in to `/admin/login` with an authorized Owner or Super Admin account. Overview links to orders, users, listings, delivery, activity and reports.
2. Create/manage shop owners in `/admin/users`; individual records include subscription renewal, account activation, location, admin password generation and PIN controls. Create/manage riders in `/admin/delivery`, including credentials, availability and rider details.
3. Review pending listings in `/admin/listings`; verification publishes an approved listing. Review or reject as appropriate. Admin inventory creation also exists.
4. Open an order in `/admin/orders`, assign or reassign a rider, monitor status and OTP verification, and inspect the timeline. `/admin/tracking` provides OTP tracking. Order actions also expose admin verification and recovery controls; available actions depend on order status.
5. Review delivery issues and their resolution on order details. Review return requests on the order, approve or reject them, and assign a return rider where applicable. The return pickup and completion steps should be confirmed with a fully populated test order before relying on the operational sequence.
6. Activity, reports and super-admin management are present. Owner-only restrictions apply to sensitive controls; verify role-specific access against the current route/API guards before delegating tasks.

**Screen review:** `desktop-admin-dashboard.png` provides clear work queues and next actions; `mobile-admin-dashboard.png` stacks these below metrics and a chart, making the actionable queue much farther down. `mobile-admin-listings.png` includes review and verification controls, but many similar cards make the pending item hard to find. `desktop-admin-order-detail.png` puts assignment, OTP and cancellation on one screen, with explicit pending/attempt state; the combination of operational and destructive actions deserves clearer grouping. `mobile-admin-user-detail.png` exposes subscription and credential controls but requires substantial scrolling. `mobile-admin-delivery.png` puts a long create form ahead of the rider list. These screens are functional evidence only for the captured data and role.

## Rider

```mermaid
flowchart TD
 A[Admin creates rider account] --> B[Sign in /delivery/login]
 B --> C[Dashboard: online/offline and assigned deliveries]
 C --> D[Profile and notification settings]
 C --> E[Open assigned pickup and accept]
 E --> F[Travel to seller; inspect device and take photo]
 F --> G[Enter seller pickup OTP]
 G --> H[Buyer details unlocked; mark in transit]
 H --> I[Collect COD and enter buyer handover OTP]
 I --> J[Delivery completed]
 E --> K[Report issue; optionally mark failed]
 F --> K
 H --> K
 K --> L[Admin reviews and resolves or recovers]
 C --> M[Assigned return: condition photo and return pickup OTP]
 M --> N[Return pickup recorded; admin follows return through completion]
```

1. The rider signs in with delivery credentials, checks profile, opts into alerts if desired, and changes online/offline availability on `/delivery`. Assigned, in-transit, returns and history tabs organize work.
2. Open an assigned order and accept it. The seller's pickup address/contact and directions are visible. Buyer contact and directions are locked until seller pickup OTP is verified.
3. At pickup, check that device locks are off, it powers on and charges, condition matches, and IMEI matches; capture a pickup photo and enter the seller's six-digit OTP. The form requires all checks and the photo before submission.
4. After pickup, mark the order in transit when leaving, collect COD at the buyer, and enter the buyer's handover OTP to complete delivery. The handover form is also rendered for `COLLECTED` as well as `HANDOVER_PENDING`, so a mandatory separate in-transit step should not be assumed.
5. Report closed shop, unavailable party, wrong address, mismatch, damage, OTP or other issue on the order; optionally mark delivery failed for admin review. For an assigned return, capture the device condition and verify the buyer's return pickup OTP. An admin completion API exists, but no interface calling it was found in the reviewed source; the final operational handoff and completion path need confirmation.

**Screen review:** `mobile-rider-dashboard.png` shows duty state, alert toggle and an understandable empty deliveries state; the Support card says to contact company admin but shows no contact details. `mobile-rider-order-detail.png` gives the next action and explicitly explains why buyer details are locked. `mobile-rider-profile.png` offers name and phone editing. Pickup inspection, OTP failure, return pickup and issue-submission states are implemented in components but were not visually exercised in the supplied screenshots. The rider login capture says “Sign in with Admin credentials,” although the login API requires a Delivery Partner account; clarify whether this means credentials *issued by* admin.

## Shared order lifecycle

```mermaid
sequenceDiagram
 participant S as Seller shop
 participant A as Admin
 participant B as Buyer shop
 participant R as Rider
 S->>A: Submit listing for verification
 A->>B: Publish approved listing
 B->>A: Place COD order (listing reserved)
 A->>R: Assign pickup
 R->>S: Accept, inspect and collect with seller OTP
 R->>B: Deliver, collect COD and verify buyer OTP
 B->>A: Optional return request within eligible window
 A->>R: Approve and assign return pickup, or reject
 R->>B: Record condition photo and verify return pickup OTP
 A->>A: Follow return to completion
```

The order state machine includes `RECEIVED`, `PICKUP_ASSIGNED`, `PICKUP_VERIFICATION_PENDING`, `COLLECTED`, `HANDOVER_PENDING`, `COMPLETED`, `FAILED` and `CANCELLED`. Some transitions can skip `HANDOVER_PENDING`; failure can be recovered or cancelled in allowed states. Returns have a separate status (`NONE`, `REQUESTED`, `APPROVED`, `REJECTED`, `PICKUP_ASSIGNED`, `PICKED_UP`, `COMPLETED`). Seller payout is held for a seven-day return window in the ledger rules; this reference does not assert that money movement was tested. See `src/backend/lib/order-ledger.ts` and `prisma/schema.prisma`.

## Prioritized implementation backlog

Priority reflects user impact, not completed work. Each item needs product/security decisions and targeted verification before implementation.

| Priority | Type | Scope and acceptance criteria | Evidence / dependency |
| --- | --- | --- | --- |
| P0 | Existing screen | Correct seller submission copy and confirmation to explain pending verification, expected next action and rejection visibility. Verify the actual transitions for seller and admin. | `/sell` capture versus `src/app/api/seller/listings/route.ts`; admin listings capture. |
| P0 | Existing screen + investigation | Diagnose blank/broken catalog and account images using representative local and deployed data. Show a clear accessible fallback when an image cannot load; verify responsive images and no leaked broken alt text. Do not assume the captures prove a production outage. | `mobile-home.png`, `mobile-account.png`, `desktop-account.png`, `mobile-product.png`. |
| P0 | New functionality / existing login | Design a safe blocked-sign-in and recovery path for expired subscriptions, deactivated accounts and forgotten credentials, with a real support destination and no account enumeration. Admin password reset already exists; self-service recovery was not found in the reviewed routes. Confirm policy and support ownership first. | Login API blocks these cases; login captures show no recovery action; admin credential components exist. |
| P1 | Existing screen | Replace rider login's “Admin credentials” wording with unambiguous admin-issued rider credentials; test incorrect role, disabled account and bot-verification feedback. | `mobile-rider-login.png`; `src/app/api/auth/login/route.ts`. |
| P1 | New functionality / operational gap | Confirm and implement a usable admin return quality-check and completion path. The completion API accepts a picked-up return and can complete or reject it, but no UI call to that endpoint was found. Verify authorization, outcomes and the physical handoff with operations. | Admin return completion API; no matching UI call found. |
| P1 | New functionality building on existing consent | Add a resumable first-use checklist or walkthrough for PIN, location, alerts and Customer versus Dealer View, with clear completion/skip states. Preserve existing welcome consent; distinguish optional from required setup and test new and returning accounts. | `WelcomeGate.tsx`, `PortalSwitchButton.tsx`, Account. Consent exists; walkthrough was not found in reviewed routes. |
| P1 | Existing screens | Give mobile users faster access to order actions and queues: promote actionable admin queues, add filtering or jump links for pending listings, and make account order sections easier to reach. Preserve navigation and verify at mobile and desktop sizes. | `mobile-admin-dashboard.png`, `mobile-admin-listings.png`, `mobile-account.png`. |
| P1 | Existing screens | Make OTP, failed inspection, upload failure, locked and issue-recovery guidance explicit; show who to contact, what to do next, and preserve inputs on retry. Exercise real pickup, handover and return states with test data. | Existing `DeliveryOtpForm`, `DeliveryStatusAndIssueCard`, `DeliveryReturnPickupForm`; states not visually verified. |
| P1 | Existing screen | Improve order timeline formatting: readable timestamps and a labeled evidence link rather than raw long paths; make cancellation and verification actions distinct and confirm destructive actions. | `mobile-order-detail.png`, `desktop-admin-order-detail.png`. |
| P2 | Existing screens | Reduce friction in the long mobile sell and rider-create forms with section headings, clear required fields, upload feedback and error focus; check keyboard, screen reader, touch targets and contrast. | `mobile-sell.png`, `mobile-admin-delivery.png`; static captures alone cannot establish accessibility compliance. |
| P2 | New or expanded states | Design informative empty, loading, offline, permission-denied and pending-setup states with a next action for all roles. Retain the existing rider empty state and existing loading/error components; inventory actual gaps through interactive testing. | Rider dashboard capture; `loading.tsx`, `error.tsx`, form error handlers. |
| P2 | Policy/content | Complete legal review of terms and privacy content before relying on consent copy. | `src/app/terms/page.tsx` and `src/app/privacy/page.tsx` identify the documents as draft templates. |

## Verification coverage and limitations

- Reviewed selected existing desktop and mobile Playwright images from `screenshots/local-screens` for shop, admin and rider entry, catalog, account, listing, order, dashboard, rider detail and profile. The directory contains further route captures; this review is not a pixel-by-pixel audit of every image or every scroll position.
- `report.json` records `/display` redirecting to `/`, and `/welcome` redirecting to `/`; the report explicitly says no active local test user was available for welcome. Do not treat those redirected images as a welcome screen capture. A fresh local Playwright visit on desktop and mobile also redirected unauthenticated `/welcome` to `/login`. The actual first-time consent page, checkbox errors and subsequent transition were reviewed in source only.
- Captured order details represent particular seeded states; no authenticated end-to-end mutation was performed in this review. Pickup inspection, wrong/expired OTP, payment, issues, approval/rejection, return pickup/completion, onboarding, expired subscription, locked PIN, account recovery and role-specific denied states were not visually verified. Confirm with isolated test accounts and representative data, without using production orders.
- Screenshots are static and may reflect stale data, missing local assets or earlier code. They cannot establish keyboard access, focus order, color contrast, responsive behavior across all widths, actual notification delivery, accessibility conformance or backend correctness. Perform interactive accessibility and workflow checks before implementation acceptance.
- Principal source anchors: `src/app/api/auth/login/route.ts`, `src/app/welcome/page.tsx`, `src/frontend/components/WelcomeGate.tsx`, `src/frontend/components/PortalSwitchButton.tsx`, `src/app/account/page.tsx`, `src/app/api/seller/listings/route.ts`, `src/app/orders/[id]/page.tsx`, `src/frontend/components/BuyerOrderCancelAndReturn.tsx`, `src/app/admin/orders/[id]/page.tsx`, `src/app/delivery/orders/[id]/page.tsx`, `src/frontend/components/delivery/DeliveryOtpForm.tsx` and `src/backend/lib/order-ledger.ts`.
