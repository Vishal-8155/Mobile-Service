# TRADe Mobile Marketplace — Simple Architecture Guide

A plain-English, visual guide to how **TRADe** works today, every room inside it (Storefront, Dealer Portal, **Delivery Portal**, and Admin Control Room), and which pieces can be deployed separately as you grow.

---

## 1. The Big Picture (How Everything Connects)

Today, **one main web app** serves all 4 portals, while **external helpers** handle saved data, photos, maps, bot protection, and scheduled checks.

```mermaid
flowchart LR
    Users["Users (Shop Owners, Walk-in Customers, Delivery Partners, Admins)"] --> WebApp["Main Web App (Vercel)"]

    WebApp --> DB["Saved Records Database (Supabase Mumbai)"]
    WebApp --> Photos["Photo Storage Vault (Supabase Storage)"]
    WebApp --> Maps["Map and Pin Lookup (Leaflet + OpenStreetMap + IP Area)"]
    WebApp --> Bot["Bot Shield (Cloudflare Turnstile)"]

    Clock["12-Hour Timer Worker (Cloudflare Keepalive)"] -->|"Keeps app awake and expires overdue plans"| WebApp
```

### What lives outside the main app
- **Saved Records Database (Supabase):** Stores users/shops, delivery partners, phones, pre-filled phone specs, orders, OTP logs, returns, notifications, money ledger entries, and yearly subscriptions.
- **Photo Storage Vault (Supabase Bucket `trade-uploads`):** Stores phone photos, shop/ID verification photos, delivery partner live selfies, and return condition photos (automatically strips hidden EXIF/camera/GPS data before saving). Falls back to local folder storage in development.
- **Map and Pin Lookup:** Shops drop a map pin on their address using OpenStreetMap search + IP-based area detection so delivery partners get accurate Google Maps directions.
- **12-Hour Timer Worker (Cloudflare Worker):** Runs independently every 12 hours, pings `/api/health` to prevent cold/paused state, and calls `/api/cron/subscriptions` to mark expired yearly memberships.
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
    Admin -->|"Owner role only"| Super["Owner Controls (/admin/reports & /admin/super-admins)"]
```

### What each portal does
1. **Customer Display Portal (`/` and `/display`):** Safe walk-in mode so a shop owner can show phones to customers without exposing wholesale costs, seller tools, or private orders.
2. **Dealer Portal (`/mobiles`, `/sell`, `/orders`, `/account`, `/rewards`):** Protected by a **Portal PIN** and an active **yearly subscription** (`Rs. 1,999`). Lets verified shops search live catalog inventory (`/api/catalog/search`), buy/sell phones (using pre-filled device specs + optional bill number), pin their shop location on a map, track buys/sales with placed/delivered durations, request cancellations/returns, receive live bell + sound alerts, and track progress toward **Rewards** (e.g., 100 completed buys unlocks a Business Tablet). Use mobile-compact cards, real vector brand logos, and a bottom navigation bar on phones.
3. **Delivery Portal (`/delivery`, `/delivery/orders/[id]`, `/delivery/profile`):** Mobile-friendly workspace where delivery partners toggle **Online / Offline**, accept assigned pickups, navigate to Seller and Buyer shops, collect Cash on Delivery (COD), verify **Pickup / Handover / Return OTPs**, capture live camera condition photos, and see elapsed pickup/delivery times.
4. **Admin Control Room (`/admin`):** Forest-green sidebar on desktop and mobile bottom navigation/card layouts for managing shops & subscriptions, onboarding/tracking delivery partners (including live selfie & blood group), approving/creating/editing phone listings, assigning drivers, reviewing returns, and tracking live OTP orders (`/admin/tracking`). **Super Admins (`OWNER`)** also get revenue/profit split reports (`/admin/reports`), admin account management (`/admin/super-admins`), and an Owner-only **Clean Inventory** reset tool (`/api/admin/clean-inventory`) for clearing test data before going live.

### Behind-the-Scenes Helpers
- **First-Time Legal & Consent (`/welcome`, `/privacy`, `/terms`, `/policies/*`):** New shop owners review draft Terms, Privacy Notice (DPDP), Return Policy, and IMEI Policy with unbundled consent + 18+ confirmation logged in `ConsentLog`.
- **IMEI & Rewards Anti-Abuse:** Listings validate 15-digit Luhn IMEIs (`imeiHash` partial unique index + `ImeiCheckLog`), and `/rewards` counts only completed, non-returned orders `>= ₹3,000`.
- **Auto DB Sync Script (`scripts/ensure-db.mjs`) & Versioned Migrations (`prisma/migrations/`):** Schema changes are tracked via versioned Prisma migrations (`0001_init` through `0008_product_bill_number`) with default-deny Postgres RLS enabled.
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
    D5 --> D6["Rider Delivers to Buyer, Collects COD & Enters 6-Digit Handover OTP"]
    D6 --> D7["Order Completed & Ledger Recorded"]

    D7 -->|"If Buyer requests return & Admin approves"| R1["Return Assigned to Rider"]
    R1 --> R2["Rider Captures Live Camera Photo + Return Pickup OTP"]
    R2 --> R3["Return Picked Up & Logged"]
```

### Delivery Portal features inside this workspace
- **On-Duty Toggle & Push Alerts (`/delivery`, `/sw.js`, `/api/push/*`):** Riders switch **Online / Offline** so Admins know who is available before assigning pickups, and can enable Web Push (VAPID) alerts stored in `PushSubscription` for instant assignment notifications.
- **4-Point Pickup Inspection + Live Photo (`/delivery/orders/[id]`):** Before verifying Seller Pickup OTP, riders confirm 4 device-lock & condition checks (iCloud/FRP/MDM/EMI off, powers on, condition match, IMEI last-4 match) and upload a live pickup photo.
- **3 Active Tabs (+ Returns):** **Assigned** (new pickups awaiting accept/OTP), **In Progress** (picked up, heading to buyer), **Returns** (assigned return pickups), and **Delivered** (completed history).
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
    subgraph SharedCore ["Shared Foundation (Already Separate)"]
        DB["Database (Supabase Mumbai)"]
        Bucket["Photo Storage (Supabase Bucket)"]
        Cron["12h Timer Worker (Cloudflare)"]
    end

    subgraph WebApps ["Web Portals (Currently 1 Vercel App)"]
        PublicAndDealer["Storefront + Dealer Portal"]
        DeliveryApp["Delivery Partner Portal (/delivery)"]
        AdminApp["Admin Control Room (/admin)"]
    end

    PublicAndDealer --> SharedCore
    DeliveryApp -.->|"Split #1: Own mobile subdomain or PWA"| SharedCore
    AdminApp -.->|"Split #2: Private internal admin domain"| SharedCore
    Cron -.->|"Expand: WhatsApp, Email & Payment jobs"| DB
```

### Plain-English Deployment Options

| Module | Today | If Deployed Separately | Effort & Best Reason to Split |
| :--- | :--- | :--- | :--- |
| **Database (`Supabase`)** | Separate (Mumbai) | Keep as single shared source of truth | Already done; ensures stock, orders, and OTPs never go out of sync |
| **Photo Vault (`Supabase Storage`)** | Separate bucket, uploads pass through `/api/upload` | Keep on Supabase; optionally switch to direct browser upload | Prevents large photo uploads from slowing down the main web server |
| **Timer Worker (`Cloudflare Keepalive`)** | Separate Cloudflare Worker | Expand with background queues for WhatsApp, Email, Razorpay | Keeps notifications/invoices fast without slowing down user clicks |
| **Customer + Dealer Portals** | Inside Main Vercel App | Keep together on Vercel | Same catalog, same login, fast shared page cache |
| **Delivery Partner Portal** | Inside Main Vercel App (`/delivery` + `/api/delivery/*`) | Own subdomain (e.g. `delivery.yourdomain.com`) or mobile app/PWA | **Easiest & highest payoff split:** lighter mobile app for riders with separate cookie (`ms_delivery_session`) |
| **Admin Control Room** | Inside Main Vercel App (`/admin` + `/api/admin/*`) | Private subdomain (e.g. `admin.yourdomain.com`) | Stronger staff security—isolates back-office tools and reports away from customer traffic |

---

## 6. Recommended Next Improvements (When Ready)

1. **First Split — Delivery Portal (`delivery.yourdomain.com`):** Because `/delivery`, `/api/delivery/*`, and `ms_delivery_session` are already cleanly separated, moving Delivery into its own lightweight mobile app or subdomain is straightforward while keeping the same Supabase database.
2. **Second Split — Notification & Payment Worker:** When enabling Razorpay, WhatsApp, or Email SMTP (currently placeholders in `.env.example`), trigger them from a background worker rather than blocking checkout.
3. **Private Admin Subdomain:** Put `/admin` behind its own domain/access rule so staff tools (`OWNER` reports, user passwords, return approvals) are isolated from public traffic.
4. **Direct-to-Storage Uploads:** Right now `/api/upload` strips image metadata on the Vercel server before forwarding to Supabase; direct signed uploads would scale better under heavy traffic.
