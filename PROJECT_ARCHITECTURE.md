# TRADe Mobile Marketplace — Simple Architecture Guide

A plain-English, visual guide to how **TRADe** works today, every room inside it (Storefront, Dealer Portal, **Delivery Portal**, and Admin Control Room), and which pieces run in Vercel, Supabase, and AWS.

> **Current Status (`2026-12-13`):**
> - **Codebase & 4-Portal Split (`PORTAL_MODE`):** Supports isolating **Customer/Dealer Marketplace (`marketplace`)**, **Admin Ops (`admin`)**, **Delivery Rider PWA (`delivery`)**, and **Company Shop (`shop` at `https://trade-mobiles-shop.vercel.app`)** as 4 separate Vercel projects from this single repo (`PORTAL_MODE=all` remains default locally), backed by dual-layer guards (`src/proxy.ts` + `src/backend/lib/auth.ts`), per-portal CSP (`worker-src 'none'` on Admin), dynamic PWA `manifest.ts`, and `scripts/vercel-ignore.mjs`.
> - **AWS Backend (`ap-southeast-2`, Account `872738227504`):** `TradeBackendStack` is **live** (`https://bzv33v4qf8.execute-api.ap-southeast-2.amazonaws.com` + S3 bucket `tradebackendstack-trademediabucketcde3075a-yj6ai1asdkqn` + 3 `arm64` Lambdas + EventBridge 12h scheduler), configured for comma-separated `appOrigins` CORS. Interactive DB APIs stay on **Vercel `bom1` (Mumbai)** next to Supabase Mumbai (`~2 ms`) rather than bouncing through Sydney (`~153 ms/RTT`).
> - **Local Workspace (`localhost:3000`):** Synced with the 4 active phone listings (`27` photos) from Supabase on offline PGlite (`127.0.0.1:5432`).
> - **Live 3-Portal Vercel Deployment (`vishals-projects-55e6dc64`, Mumbai `bom1`):** All 3 Vercel projects (`trade-mobiles` / `marketplace` at `trade-mobiles.vercel.app`, `trade-admin` / `admin` at `trade-mobiles-admin.vercel.app`, `trade-rider` / `delivery` at `trade-mobiles-rider.vercel.app`) are configured with all 21 env vars, `scripts/vercel-ignore.mjs`, and live on `main`; AWS `TradeBackendStack` S3, HTTP API, and Lambda CORS origins are live for all portal and preview domains; Supabase additive schema updates (`0008`/`0009`) are applied.
> - **✅ Prisma Baseline & Migrations Complete:** All 11 migrations (`0001_init`..`0011_product_videos`) are applied to Supabase. Database schema up to date. `Product_title_trgm_idx` / `Product_modelName_trgm_idx` preserved (not dropped).
> - **✅ E2E & Upload Verification Complete:** All 55 unit/integration/security/concurrency tests pass. Local smoke test (6/6), [trade.e2e.mjs](file:///e:/Mobile-Service/tests/e2e/trade.e2e.mjs), and expanded multi-portal Playwright specs (`tests/e2e/*.spec.ts`) are typechecked; browser presigned S3 upload flow verified (`PUT` → `TradeImageWorker` Lambda EXIF strip → signed `GET`).
> - **CI Status:** GitHub Actions CI (`.github/workflows/ci.yml`) configured for lint, typecheck, unit tests, build, and E2E against local PostgreSQL. Nightly QA (`.github/workflows/nightly-qa.yml`) runs strict known-bug tracking.
> - **Edge Hardening Status:** Security headers (HSTS, CSP, Permissions-Policy) in `next.config.ts`. Rate limiter with Upstash Redis REST fallback (not yet configured). CloudFront CDN available via `-c enableCdn=true` (awaits AWS Support verification). Vercel WAF rules pending manual config.
> - **Pending for Production Cutover:** Configure Vercel WAF block/rate-limit rules on `trade-mobiles`/`trade-admin` (manual in Vercel Dashboard), optionally add custom domains, then merge `audit/pre-launch` → `main` to promote all 3 portals to production.

---

## 1. The Big Picture (How Everything Connects)

One codebase deploys into **three isolated Vercel `bom1` portals**, sharing one **Supabase Mumbai database** and **AWS `ap-southeast-2` S3 media + 12h cron stack**:

```mermaid
flowchart LR
    ShopUsers["Shop Owners & Walk-in Buyers"] --> WebShop["Site 1: Marketplace (PORTAL_MODE=marketplace)"]
    AdminUsers["Owner & Super Admins"] --> WebAdmin["Site 2: Admin Ops (PORTAL_MODE=admin)"]
    RiderUsers["Delivery Partners"] --> WebRider["Site 3: Rider PWA (PORTAL_MODE=delivery)"]
    AdminUsers --> WebCompanyShop["Site 4: Company Shop (PORTAL_MODE=shop)"]

    WebShop --> DB["Saved Records Database (Supabase Mumbai ~2ms)"]
    WebAdmin --> DB
    WebRider --> DB
    WebCompanyShop --> DB

    ShopUsers -->|"Direct Presigned Upload"| S3["Photo Vault (AWS S3 ap-southeast-2)"]
    AdminUsers -->|"Direct Presigned Upload"| S3
    RiderUsers -->|"Direct Presigned Upload"| S3
    S3 -->|"Auto EXIF Stripper (Lambda)"| S3
    S3 -.->|"Fallback Storage"| SupaStorage["Supabase Bucket (trade-uploads)"]

    WebShop --> Maps["Maps (Leaflet + OpenStreetMap)"]
    WebShop --> Bot["Bot Shield (Cloudflare Turnstile)"]
    WebAdmin --> Bot
    WebRider --> Bot

    AwsCron["12-Hour Timer Worker (AWS EventBridge + Lambda)"] -->|"Expires plans & clears 90d OTP IPs"| DB
```

### What lives outside the main app
- **Saved Records Database (Supabase):** Stores users/shops, delivery partners, phones, pre-filled phone specs, orders, OTP logs, returns, notifications, money ledger entries, and yearly subscriptions.
- **Photo Storage Vault (AWS S3 `ap-southeast-2` + optional CloudFront CDN, or Supabase Bucket `trade-uploads`):** Stores phone photos, shop/ID verification photos, delivery partner live selfies, and return condition photos via direct browser presigned uploads (async S3 worker strips EXIF/GPS metadata on catalog images). Falls back to Supabase Storage or local folder storage cleanly.
- **Map and Pin Lookup:** Shops drop a map pin on their address using OpenStreetMap search + IP-based area detection so delivery partners get accurate Google Maps directions.
- **AWS Hybrid Backend (`backend/` + `aws/` CDK stack deployed in `ap-southeast-2`):** API Gateway HTTP API + Node.js `arm64` Lambda handlers (`/api/health`, `/api/catalog/search`, `/api/upload/*`), S3 EXIF worker, and EventBridge 12-hour maintenance scheduler (routes via `BACKEND_API_URL` rewrites while keeping Vercel as the frontend).
- **Optional Future Connectors (placeholders in `.env.example`, not active yet):** Razorpay payments, WhatsApp Business alerts, Email SMTP, and Cloudinary media storage.

---

## 2. The 4 Portals & Access Locks

Even though everything runs inside one codebase today, the app behaves like **4 separate portals**, each with its own door check:

```mermaid
flowchart TD
    Login["Sign In (/login, /delivery/login, /admin/login)"] --> Gate["Door & Role Check"]

    Gate -->|"New shop first login"| Welcome["Welcome Agreement (/welcome)"]
    Welcome --> Display

    Gate -->|"Shop Owner (Default safe mode)"| Display["1. Customer Display Portal (/ & /display) — Hides dealer buying tools"]
    Display -->|"Unlock 4-6 digit Portal PIN"| Dealer["2. Dealer Portal (/mobiles, /sell, /orders, /account, /rewards)"]

    Gate -->|"Delivery Partner (ms_delivery_session)"| Delivery["3. Delivery Portal (/delivery, /delivery/orders, /delivery/profile)"]

    Gate -->|"Admin / Super Admin (ms_admin_session)"| Admin["4. Admin Control Room (/admin)"]
    Gate -->|"Admin / Super Admin (ms_shop_session)"| CompanyShop["5. Company Shop (/shop — Inventory & Pickup OTPs)"]
    Admin -->|"Owner role only"| Super["Owner Controls (/admin/reports & /admin/super-admins)"]
```

### What each portal does
1. **Customer Display Portal (`/` and `/display`):** Safe walk-in mode so a shop owner can show phones to customers without exposing wholesale costs, seller tools, or private orders.
2. **Dealer Portal (`/mobiles`, `/sell`, `/orders`, `/account`, `/rewards`):** Protected by a **Portal PIN** and an active **yearly subscription** (`Rs. 1,999`). Lets verified shops search live catalog inventory (`/api/catalog/search`), buy/sell phones (using pre-filled device specs, up to 10 photos + up to 2 device inspection videos, and optional bill number), pin their shop location on a map, track buys/sales with placed/delivered durations, request cancellations/returns, receive live bell + sound alerts, and track progress toward **Rewards** (e.g., 100 completed buys unlocks a Business Tablet). Use mobile-compact cards, real vector brand logos, and a bottom navigation bar on phones.
3. **Delivery Portal (`/delivery`, `/delivery/orders/[id]`, `/delivery/profile`):** Mobile-friendly workspace with KPI counters (**Assigned**, **Pending Pickups**, **In Transit**, **Completed**, **Failed**) where riders toggle **Online / Offline**, accept assigned pickups, mark **In Transit**, report **Delivery Issues** (and optionally mark Failed), navigate to Seller and Buyer shops, collect COD, verify **Pickup / Handover / Return OTPs**, and manage KYC profiles.
4. **Admin Control Room (`/admin`):** Forest-green sidebar on desktop and mobile bottom navigation/card layouts for managing shops & subscriptions, monitoring **Rider Fleet Statistics** & onboarding/editing/deactivating/resetting credentials for delivery partners (`/admin/delivery`), viewing **Recent Admin Activity** (`/admin/activity`), viewing rider-wise status tabs, resolving reported delivery issues, recovering/reassigning failed deliveries, approving/creating/editing phone listings (photos + videos), reviewing returns, and tracking live OTP orders (`/admin/tracking`). **Super Admins (`OWNER`)** also get revenue/profit split reports (`/admin/reports`), admin account management (`/admin/super-admins`), and an Owner-only **Clean Inventory** reset tool (`/api/admin/clean-inventory`) for clearing test data before going live.
5. **Company Shop Portal (`/shop`, `https://trade-mobiles-shop.vercel.app`):** Dedicated storefront for Admins & Super Admins (`ms_shop_session`) backed by the shared `trade_company_shop` store identity. Lists company-owned phones (photos + videos) directly into the main Marketplace, manages pickup address/phone/Google Maps location (`/shop/profile`), and displays the **6-digit Seller Pickup OTP** (`/shop` and `/shop/orders/[id]`) when a Delivery Partner arrives to collect a sold company phone.

### Behind-the-Scenes Helpers
- **First-Time Legal & Consent (`/welcome`, `/privacy`, `/terms`, `/policies/*`):** New shop owners review draft Terms, Privacy Notice (DPDP), Return Policy, and IMEI Policy with unbundled consent + 18+ confirmation logged in `ConsentLog`.
- **IMEI & Rewards Anti-Abuse:** Listings validate 15-digit Luhn IMEIs (`imeiHash` partial unique index + `ImeiCheckLog`), and `/rewards` counts only completed, non-returned orders `>= ₹3,000`.
- **Auto DB Sync Script (`scripts/ensure-db.mjs`) & Versioned Migrations (`prisma/migrations/`):** Schema changes are tracked via versioned Prisma migrations (`0001_init` through `0011_product_videos`) with default-deny Postgres RLS enabled.
- **Offline Local Database (`scripts/local-pg.ts`):** Built-in local PostgreSQL mode for offline testing without touching live Supabase data.
- **Rate Limits, Security Headers & Health/Retention (`/api/health`, `/api/cron/retention`, `/api/account/export`, `/api/openapi.json`):** Protects login/OTP forms against spam, enforces HSTS/CSP headers, gates `/api/openapi.json` to admins in production, supports user DPDP data export + 90-day OTP IP redaction, and logs admin mutations to `AdminAuditLog`.

---

## 3. Complete Delivery Portal Flow (Pickup, Handover & Return)

The Delivery Portal protects shop privacy until pickup is verified and enforces **6-digit OTP + photo proof** at every physical handoff:

```mermaid
flowchart TD
    D1["Admin Assigns Delivery Partner (PICKUP_ASSIGNED)"] --> D2["Rider Sees Seller Address & Map (Buyer Details LOCKED)"]
    D2 --> D3["Rider Taps Accept / Out for Pickup (Alerts Seller & Buyer)"]
    D3 --> D4["Rider Visits Seller & Enters 6-Digit Pickup OTP (Max 5 Tries)"]
    D4 --> D5["Buyer Address, Phone & Google Maps UNLOCK (COLLECTED)"]
    D5 --> D5b["Rider Taps Mark In Transit (HANDOVER_PENDING)"]
    D5b --> D6["Rider Delivers to Buyer, Collects COD & Enters 6-Digit Handover OTP"]
    D6 --> D7["Order Completed & Ledger Recorded"]
    D3 -.->|"If blocked or damaged"| F1["Rider Reports Delivery Issue (Optional FAILED -> Admin Notified)"]
    D5b -.->|"If blocked or unavailable"| F1
    F1 -->|"Admin resolves issue & reassigns"| D2

    D7 -->|"If Buyer requests return & Admin approves"| R1["Return Assigned to Rider"]
    R1 --> R2["Rider Captures Live Camera Photo + Return Pickup OTP"]
    R2 --> R3["Return Picked Up & Logged"]
```

### Delivery Portal features inside this workspace
- **On-Duty Toggle & Push Alerts (`/delivery`, `/sw.js`, `/api/push/*`):** Riders switch **Online / Offline** so Admins know who is available before assigning pickups, and can enable Web Push (VAPID) alerts stored in `PushSubscription` for instant assignment notifications.
- **4-Point Pickup Inspection + Live Photo (`/delivery/orders/[id]`):** Before verifying Seller Pickup OTP, riders confirm 4 device-lock & condition checks (iCloud/FRP/MDM/EMI off, powers on, condition match, IMEI last-4 match) and upload a live pickup photo.
- **4 Active Tabs (+ Returns):** **Pending Pickups** (awaiting accept/pickup OTP), **In Transit** (picked up & heading to buyer), **Returns** (assigned return pickups), and **History** (Completed, Failed, Cancelled deliveries).
- **Issue Reporting & Failure Recovery:** Riders can log structured delivery issues (`SHOP_CLOSED`, `CUSTOMER_UNAVAILABLE`, `WRONG_ADDRESS`, `DEVICE_MISMATCH`, `DEVICE_DAMAGED`, `OTP_ISSUE`, `OTHER`), optionally mark a delivery **Failed**, and Admins can resolve issues or reassign/resume failed deliveries from `/admin/delivery/[id]` or `/admin/orders/[id]`.
- **Privacy Lock Until Pickup:** Buyer shop name, phone, and map directions stay hidden until the rider verifies the **Seller Pickup OTP**.
- **COD Collection Calculation:** Shows the exact Cash on Delivery amount (`Phone Price + Rs. 199 Delivery Fee + Rs. 250 Platform Fee - Promo Discount`).
- **Profile & Onboarding (`/delivery/profile` & `/admin/delivery`):** Stores rider contact, alternate phone, blood group, and live camera selfie.

---

## 4. End-to-End Phone & Money Lifecycle

How listings, orders, fees, and returns stay connected across all portals:

```mermaid
flowchart LR
    L1["Shop Submits Phone (/sell)"] --> L2["Admin Approves (Published)"]
    L2 --> O1["Buyer Orders (Idempotent Checkout Locks Phone)"]
    O1 -->|"Before pickup"| O2["Buyer/Admin Cancels (Phone Re-published)"]
    O1 --> O3["Delivery Pickup + Handover Complete"]
    O3 --> M1["Ledger Records Revenue (Delivery Fee + Buyer/Seller Platform Fees)"]
    O3 --> R1["Optional Return Window (Buyer Photo Request -> Admin Review -> Rider Pickup)"]
```

- **Safe Double-Click Checkout:** Orders use an `Idempotency-Key` so tapping "Buy" twice never places two duplicate orders for the same phone.
- **Revenue & Fee Structure (Owner Reports):** Subscription renewals (`Rs. 1,999`), Delivery Fee (`Rs. 199` per order from buyer), and Platform Fee (`Rs. 250` charged on both buyer and seller).

---

## 5. What Is Separate Today vs. What Can Be Deployed Differently

Think of the system as **1 Shared Brain (Database + Photos)** and **4 Rooms** that you can separate cleanly whenever needed:

```mermaid
flowchart TD
    subgraph SharedCore ["Shared Cloud Foundation (Live)"]
        DB["Database (Supabase Mumbai)"]
        S3["Photo Storage (AWS S3 ap-southeast-2 + S3 EXIF Lambda)"]
        AwsApi["AWS Backend API (HTTP API + arm64 Lambda)"]
        Cron["12h Maintenance Worker (AWS EventBridge + Lambda)"]
        CDN["Optional CDN (CloudFront OAC via enableCdn=true)"]
    end

    subgraph WebApps ["Frontend Web Portals (Vercel bom1)"]
        PublicAndDealer["Storefront + Dealer Portal"]
        DeliveryApp["Delivery Partner Portal (/delivery)"]
        AdminApp["Admin Control Room (/admin)"]
    end

    PublicAndDealer --> AwsApi
    PublicAndDealer --> DB
    AwsApi --> DB
    AwsApi --> S3
    S3 -.-> CDN
    Cron --> DB
    DeliveryApp -.->|"Future Split: Own mobile subdomain or PWA"| SharedCore
    AdminApp -.->|"Future Split: Private internal admin domain"| SharedCore
```

### Plain-English Deployment Options

| Module | Today | If Deployed Separately | Effort & Best Reason to Split |
| :--- | :--- | :--- | :--- |
| **Database (`Supabase`)** | Separate (Mumbai) | Keep as single shared source of truth | Already done; ensures stock, orders, and OTPs never go out of sync |
| **Photo Vault (`AWS S3` + optional `CloudFront` / `Supabase`)** | Live in `ap-southeast-2` (`TradeBackendStack`); direct presigned PUT + S3 fallback | Add `-c enableCdn=true` once AWS Support unlocks CloudFront | Zero Vercel bandwidth/4.5 MB cap on uploads; async EXIF cleaning; fast edge image caching |
| **AWS Backend & Crons (`backend/` + `aws/`)** | Live in `ap-southeast-2` (`TradeBackendStack`) | Enable proxy routing via `BACKEND_API_URL` + `BACKEND_PROXY_PATHS` on Vercel | Gradually shifts API & 12h maintenance load to AWS Graviton Lambda while keeping Vercel frontend |
| **Customer + Dealer Portals** | Inside Main Vercel App | Keep together on Vercel | Same catalog, same login, fast shared page cache |
| **Delivery Partner Portal** | Inside Main Vercel App (`/delivery` + `/api/delivery/*`) | Own subdomain (e.g. `delivery.yourdomain.com`) or mobile app/PWA | **Easiest & highest payoff split:** lighter mobile app for riders with separate cookie (`ms_delivery_session`) |
| **Admin Control Room** | Inside Main Vercel App (`/admin` + `/api/admin/*`) | Private subdomain (e.g. `admin.yourdomain.com`) | Stronger staff security—isolates back-office tools and reports away from customer traffic |

---

## 6. Recommended Next Improvements (When Ready)

1. **Enable CloudFront CDN (`-c enableCdn=true`):** Request CloudFront account verification from AWS Support (one-time for new accounts), then redeploy `TradeBackendStack` with `-c enableCdn=true` and add `CLOUDFRONT_MEDIA_URL` in Vercel.
2. **Notification & Payment Worker:** When enabling Razorpay, WhatsApp, or Email SMTP (or replacing polling with Upstash Redis + Web Push), run them from AWS SQS + Event Functions rather than blocking checkout.
3. **Decouple Remaining 23 SSR Pages (Option B Phase 3):** Migrate `src/app/**/page.tsx` off direct Prisma imports toward backend fetches if you ever want pure static/edge hosting independent of direct DB access from Next.js.
