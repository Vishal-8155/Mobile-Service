# TRADe — Simple Deployment Setup & Data Flow

> **Branch:** `audit/pre-launch` (commit `2e93046`)  
> **Last Updated:** 2026-12-11

---

## 1. What Runs Where (At a Glance)

| Component | Where It Lives | Environment | Purpose |
|-----------|----------------|-------------|---------|
| **Frontend (3 Portals)** | Vercel `bom1` (Mumbai) | 3 separate projects | Customer, Admin, Rider UIs |
| **Database** | Supabase (Mumbai, `ap-south-1`) | Pool port 6543 | Users, orders, products, OTPs, ledger |
| **File Storage** | AWS S3 `ap-southeast-2` (Sydney) | `TradeBackendStack` bucket | Photos, KYC, evidence (direct browser upload) |
| **Image Cleaner** | AWS Lambda `ap-southeast-2` | `TradeImageWorker` | Strips EXIF/GPS from catalog uploads |
| **Backend API** | AWS API Gateway + Lambda `ap-southeast-2` | `TradeBackendStack` | `/api/health`, `/api/catalog/search`, `/api/upload/*` |
| **Cron Jobs** | AWS EventBridge + Lambda `ap-southeast-2` | `TradeCronFunction` | 12h: expire subscriptions, purge 90d OTP IPs |
| **CDN (Optional)** | CloudFront (Global) | `-c enableCdn=true` | Edge cache for `catalog/*` images only |

---

## 2. The Three Vercel Projects (One Repo, Three `PORTAL_MODE`s)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SINGLE CODEBASE (audit/pre-launch)                  │
├──────────────────────┬──────────────────────────┬──────────────────────────┤
│  PORTAL_MODE         │  Vercel Project          │  Live URL                │
├──────────────────────┼──────────────────────────┼──────────────────────────┤
│  marketplace         │  trade-mobiles           │  https://trade-mobiles.vercel.app     │
│  (customer + dealer) │  prj_KcqR6u2qQrBLp2qd... │  Preview: ...git-audit-pre-launch...  │
├──────────────────────┼──────────────────────────┼──────────────────────────┤
│  admin               │  trade-admin             │  https://trade-mobiles-admin.vercel.app│
│  (back-office)       │  prj_IAOipgeI2RZ2V7PT... │  Preview: ...git-audit-pre-launch...  │
├──────────────────────┼──────────────────────────┼──────────────────────────┤
│  delivery            │  trade-rider             │  https://trade-mobiles-rider.vercel.app│
│  (rider PWA)         │  prj_5jsiRwyN83ps6MAG... │  Preview: ...git-audit-pre-launch...  │
└──────────────────────┴──────────────────────────┴──────────────────────────┘
```

**All three share:**
- Same Supabase database (Mumbai, ~2ms latency)
- Same AWS S3 bucket + Lambda stack (Sydney)
- Same 21 environment variables
- Same `scripts/vercel-ignore.mjs` (skips build for docs/audit/aws/tests changes)
- **CORS on AWS** allows all 6 origins (3 prod + 3 preview)

---

## 3. Visual Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                                    USERS                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐                                 │
│  │  Shop Owner  │    │   Admin      │    │  Rider       │                                 │
│  │  & Buyer     │    │  (Owner/SA)  │    │  (Delivery)  │                                 │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘                                 │
└─────────│───────────────────│───────────────────│──────────────────────────────────────────┘
          │                   │                   │
          ▼                   ▼                   ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                              VERCEL (bom1, Mumbai)                                       │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐               │
│  │  trade-mobiles      │  │  trade-admin        │  │  trade-rider        │               │
│  │  PORTAL_MODE=       │  │  PORTAL_MODE=       │  │  PORTAL_MODE=       │               │
│  │  marketplace        │  │  admin              │  │  delivery           │               │
│  │                     │  │                     │  │                     │               │
│  │  /                  │  │  /admin             │  │  /delivery          │               │
│  │  /mobiles           │  │  /admin/*           │  │  /delivery/*        │               │
│  │  /sell              │  │                     │  │                     │               │
│  │  /orders            │  │  Cookies:           │  │  Cookies:           │               │
│  │  /account           │  │  ms_admin_session   │  │  ms_delivery_session│               │
│  │  Cookies:           │  │                     │  │                     │               │
│  │  ms_session         │  │                     │  │                     │               │
│  └──────────┬──────────┘  └──────────┬──────────┘  └──────────┬──────────┘               │
│             │                        │                        │                          │
│             │    ┌───────────────────┼────────────────────────┼──────────┐              │
│             │    │                   │                        │          │              │
│             ▼    ▼                   ▼                        ▼          ▼              │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                        SHARED MIDDLEWARE (src/proxy.ts)                          │   │
│  │  • Route isolation per PORTAL_MODE                                               │   │
│  │  • Cookie validation (ms_session / ms_admin_session / ms_delivery_session)       │   │
│  │  • API routes pass through (JSON 401/403, never HTML redirect)                   │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
          │                        │                        │
          │                        │                        │
          ▼                        ▼                        ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                              BACKEND SERVICES                                             │
│                                                                                           │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                         SUPABASE (Mumbai, ap-south-1)                              │  │
│  │  postgresql://...pooler.supabase.com:6543                                          │  │
│  │                                                                                     │  │
│  │  Tables: User, Product, Order, Subscription, LedgerEntry,                          │  │
│  │          OtpVerification, Notification, AdminAuditLog,                             │  │
│  │          PushSubscription, ConsentLog, ImeiCheckLog,                               │  │
│  │          SellerPayout, RiderCashSettlement, SubscriptionRenewal                    │  │
│  │                                                                                     │  │
│  │  Features: RLS enabled, pg_trgm indexes, PITR (on Pro), Daily backups (on Pro)     │  │
│  └────────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                           │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                    AWS ap-southeast-2 (Sydney) — TradeBackendStack                 │  │
│  │                                                                                     │  │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  ┌───────────────┐  │  │
│  │  │  S3 Bucket      │  │  API Gateway    │  │  Lambda:        │  │  Lambda:      │  │  │
│  │  │  (Private,      │  │  HTTP API       │  │  TradeApiFn     │  │  TradeImage   │  │  │
│  │  │   Encrypted)    │  │  (CORS: 6 URLs) │  │  (arm64, 512MB) │  │  Worker       │  │  │
│  │  │                 │  │                 │  │                 │  │  (arm64, 512MB)│  │  │
│  │  │  catalog/       │  │  /api/health    │  │  /api/catalog/  │  │               │  │  │
│  │  │  kyc/           │  │  /api/catalog/  │  │    search       │  │  Trigger:     │  │  │
│  │  │  evidence/      │  │  /api/upload/*  │  │  /api/upload/*  │  │  S3 PUT       │  │  │
│  │  │                 │  │                 │  │                 │  │  catalog/*    │  │  │
│  │  │  CORS: PUT/GET  │  │  Throttle:      │  │  DB: Supabase   │  │  Action:      │  │  │
│  │  │  from 6 origins │  │  100 req/s      │  │  (pooler)       │  │  Strip EXIF,  │  │  │
│  │  │                 │  │  Burst: 200     │  │                 │  │  re-write     │  │  │
│  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘  └───────┬───────┘  │  │
│  │           │                    │                    │                    │          │  │
│  │           │                    │                    │                    │          │  │
│  │           ▼                    ▼                    ▼                    ▼          │  │
│  │  ┌─────────────────────────────────────────────────────────────────────────────┐  │  │
│  │  │                    Lambda: TradeCronFunction (arm64, 256MB)                  │  │  │
│  │  │  Trigger: EventBridge every 12 hours                                       │  │  │
│  │  │  Tasks: Expire subscriptions, Purge OTP IPs older than 90 days             │  │  │
│  │  └─────────────────────────────────────────────────────────────────────────────┘  │  │
│  │                                                                                     │  │
│  │  ┌─────────────────────────────────────────────────────────────────────────────┐  │  │
│  │  │              OPTIONAL: CloudFront CDN (-c enableCdn=true)                    │  │  │
│  │  │  Origin: S3 via OAC (Origin Access Control)                                 │  │  │
│  │  │  Cache: ONLY catalog/* (public, immutable, 1yr)                             │  │  │
│  │  │  Blocked: kyc/*, evidence/* (stay gated behind /api/upload/[...path])       │  │  │
│  │  └─────────────────────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                           │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                         SUPABASE STORAGE (Fallback)                                │  │
│  │  Bucket: trade-uploads (private)                                                   │  │
│  │  Used when: AWS_S3_BUCKET not set or S3 upload fails                               │  │
│  └────────────────────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Data Flow Examples (Request → Response)

### 4.1 Customer Browses Catalog (Marketplace Portal)

```
Shop Owner (browser)
       │
       ▼ GET https://trade-mobiles.vercel.app/mobiles
       │
       ▼ Vercel Edge (bom1) → Middleware (proxy.ts)
       │   • PORTAL_MODE=marketplace ✓
       │   • Route /mobiles allowed ✓
       │   • No auth required for browsing ✓
       ▼
       ▼ Next.js Server Component (src/app/mobiles/page.tsx)
       │   • Calls Prisma: Product.findMany({ where: { status: 'PUBLISHED' } })
       │   • Direct to Supabase Mumbai (~2ms)
       ▼
       ▼ Rendered HTML + Product images
       │   • Image URLs: /api/upload/catalog/uuid.jpg (proxied) OR
       │   • If CloudFront: https://xxx.cloudfront.net/catalog/uuid.jpg
       ▼
Shop Owner sees phone listings
```

### 4.2 Dealer Uploads Phone Photo (Presigned S3 Upload)

```
Dealer (browser) — after Portal PIN unlock
       │
       ▼ 1. POST /api/upload/signed-url { ext: "jpg", scope: "catalog" }
       │   • Auth: ms_session cookie → requireActiveUserApi()
       ▼
       ▼ 2. Vercel → createSignedStorageUploadUrl()
       │   • Returns: { signedUrl, readUrl, provider: "s3", path: "catalog/uuid.jpg" }
       ▼
       ▼ 3. Browser PUT directly to S3 (NO Vercel bandwidth)
       │   PUT https://bucket.s3.ap-southeast-2.amazonaws.com/catalog/uuid.jpg
       │   Headers: Content-Type: image/jpeg
       │   Body: image bytes (with EXIF/GPS)
       ▼
       ▼ 4. S3 returns 200 OK
       ▼
       ▼ 5. S3 Event Notification → Lambda: TradeImageWorker
       │   • Trigger: ObjectCreated on catalog/*
       │   • Downloads image, strips EXIF/GPS via stripImageMetadata()
       │   • Re-uploads cleaned image with Metadata: { "exif-stripped": "true" }
       ▼
       ▼ 6. Dealer gets readUrl (signed GET URL, 60s expiry)
       │   GET https://bucket.s3.ap-southeast-2.amazonaws.com/catalog/uuid.jpg?sig=...
       │   Returns: CLEAN image (no EXIF, no GPS)
       ▼
Dealer sees clean photo in listing
```

### 4.3 Rider Verifies Pickup OTP (Delivery Portal)

```
Rider (mobile PWA)
       │
       ▼ GET /delivery/orders/abc123
       │   • Middleware: PORTAL_MODE=delivery, cookie ms_delivery_session ✓
       ▼
       ▼ Page loads: Seller address + map visible, BUYER details HIDDEN
       │   (Privacy lock until pickup OTP verified)
       ▼
       ▼ Rider taps "Verify Pickup OTP" → enters 6-digit code
       ▼
       ▼ POST /api/delivery/orders/abc123/verify
       │   { type: "PICKUP", otp: "123456" }
       │   • Auth: requireDeliveryApi() → ms_delivery_session
       │   • Atomic: updateMany where orderId AND pickupOtpEnc matches AND attempts < 5
       ▼
       ▼ Success → order status: PICKUP_VERIFICATION_PENDING → COLLECTED
       │   • Buyer address, phone, Google Maps UNLOCKED
       │   • OtpVerification record created (success=true)
       ▼
Rider now sees buyer details + navigation
```

### 4.4 Admin Reviews Return Request (Admin Portal)

```
Admin (desktop)
       │
       ▼ GET /admin/returns
       │   • Middleware: PORTAL_MODE=admin, cookie ms_admin_session ✓
       │   • CSP: worker-src 'none' (stricter)
       ▼
       ▼ Page loads: Returns table (status=REQUESTED, APPROVED, PICKUP_ASSIGNED...)
       │   • Server component: Prisma Return.findMany()
       ▼
       ▼ Admin clicks "Approve Return" → assigns Rider
       ▼
       ▼ PATCH /api/admin/returns/xyz789
       │   { action: "APPROVE", returnDeliveryPartnerId: "rider-id" }
       │   • Auth: requireAdminApi() → ms_admin_session
       │   • Atomic: updateMany where returnStatus=REQUESTED
       │   • Creates OrderEvent, Notification to rider
       ▼
       ▼ Rider sees return in /delivery → Returns tab
       ▼
       ▼ Rider picks up → enters Return Pickup OTP + live photo
       ▼
       ▼ POST /api/delivery/orders/abc123/verify
       │   { type: "RETURN_PICKUP", otp: "654321" }
       │   • returnStatus: PICKUP_ASSIGNED → PICKED_UP → COMPLETED
       │   • Triggers seller payout clawback, buyer refund
       ▼
Return completed, ledger balanced
```

### 4.5 Nightly Cron (AWS EventBridge → Lambda → Supabase)

```
AWS EventBridge (every 12 hours, ap-southeast-2)
       │
       ▼ Trigger: TradeCronFunction Lambda
       │   Input: { "task": "all" }
       ▼
       ▼ Lambda connects to Supabase (DATABASE_URL from stack param)
       │
       ├─► Task 1: Expire subscriptions
       │   UPDATE Subscription SET status='EXPIRED'
       │   WHERE expiryDate < now() AND status='ACTIVE'
       │
       ├─► Task 2: Purge OTP IPs older than 90 days
       │   UPDATE OtpVerification SET ipAddress=NULL
       │   WHERE createdAt < now() - interval '90 days'
       │
       └─► Task 3: (Future) Clean up stale PICKUP_ASSIGNED orders
       
       ▼ Returns: { ok: true, expiredSubscriptions: 3, purgedIps: 47 }
       ▼ CloudWatch Logs: /aws/lambda/TradeCronFunction
```

---

## 5. Environment Variables (21 Total — Same for All 3 Vercel Projects)

| Variable | Example | Purpose |
|----------|---------|---------|
| `DATABASE_URL` | `postgresql://...pooler.supabase.com:6543` | Supabase pooler (transaction mode) |
| `DIRECT_URL` | `postgresql://...supabase.com:5432` | Direct connection (migrations) |
| `AUTH_SECRET` | `...` | JWT signing for session cookies |
| `NEXT_PUBLIC_APP_URL` | `https://trade-mobiles.vercel.app` | Canonical URL for this portal |
| `NEXT_PUBLIC_APP_URLS` | `https://trade-mobiles.vercel.app,https://trade-mobiles-admin.vercel.app,https://trade-mobiles-rider.vercel.app` | Comma-separated all portal origins (CORS) |
| `PORTAL_MODE` | `marketplace` \| `admin` \| `delivery` | **Different per project** |
| `AWS_REGION` | `ap-southeast-2` | S3 / Lambda region |
| `AWS_S3_BUCKET` | `tradebackendstack-trademediabucketcde3075a-yj6ai1asdkqn` | S3 bucket name |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | `AKIA...` / `...` | S3/Lambda credentials |
| `TURNSTILE_SECRET_KEY` | `...` | Cloudflare Turnstile (bot shield) |
| `TURNSTILE_SITE_KEY` | `...` | Turnstile site key (client) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | `...` | Web Push notifications |
| `VAPID_SUBJECT` | `mailto:admin@trade.com` | VAPID contact |
| `CRON_SECRET` | `...` | Protects /api/cron/* endpoints |
| `BACKEND_API_URL` | `https://bzv33v4qf8.execute-api.ap-southeast-2.amazonaws.com` | AWS HTTP API (optional proxy) |
| `BACKEND_PROXY_PATHS` | `/api/health,/api/catalog/search,/api/upload` | Paths to proxy to AWS |
| `CLOUDFRONT_MEDIA_URL` | `https://xxx.cloudfront.net` | CDN URL (when enabled) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | `...` | Distributed rate limiter (optional) |
| `NODE_ENV` | `production` | Build mode |

---

## 6. Quick Commands

```bash
# Local development (all portals, PORTAL_MODE=all)
npm run dev

# Run tests
npx tsx --test tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts tests/concurrency/*.test.ts

# Smoke test against local
BASE_URL=http://127.0.0.1:3000 node scripts/smoke.mjs

# E2E test against local
BASE_URL=http://127.0.0.1:3000 npx tsx tests/e2e/trade.e2e.mjs

# Prisma migrations (local)
npx prisma migrate dev

# Prisma migrations (production Supabase)
npx prisma migrate deploy

# Deploy AWS stack (from aws/ dir)
cdk deploy                    # Standard
cdk deploy -c enableCdn=true  # With CloudFront CDN

# Vercel deploy (auto on push to audit/pre-launch)
git push origin audit/pre-launch

# Promote to production (after all gates)
git checkout main
git merge audit/pre-launch
git push origin main
```

---

## 7. Portals Cheat Sheet

| Portal | Cookie | Login Path | Main Routes | Key Features |
|--------|--------|------------|-------------|--------------|
| **Marketplace** (Customer + Dealer) | `ms_session` | `/login` | `/`, `/mobiles`, `/sell`, `/orders`, `/account`, `/rewards` | Portal PIN unlock, subscription gate, catalog search |
| **Admin** | `ms_admin_session` | `/admin/login` | `/admin`, `/admin/*` | Shop mgmt, rider onboarding, listings approval, reports, super-admin |
| **Delivery** (Rider PWA) | `ms_delivery_session` | `/delivery/login` | `/delivery`, `/delivery/orders/[id]`, `/delivery/profile` | On-duty toggle, OTP verify (pickup/handover/return), live photos, COD calc |

---

## 8. Security Boundaries

```
┌─────────────────────────────────────────────────────────────────┐
│                    REQUEST FLOW SECURITY                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Browser                                                         │
│     │                                                            │
│     ▼                                                            │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │ Vercel Edge (bom1)                                      │    │
│  │  • HSTS, CSP, X-Frame-Options, Referrer-Policy         │    │
│  │  • Permissions-Policy: camera=(self), geo=(self)       │    │
│  └─────────────────────┬───────────────────────────────────┘    │
│                        │                                          │
│                        ▼                                          │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │ Middleware (src/proxy.ts)                               │    │
│  │  • PORTAL_MODE route isolation                          │    │
│  │  • Cookie validation per portal                         │    │
│  │  • API routes: pass through (JSON 401/403 only)         │    │
│  │  • HTML routes: redirect to login if no cookie          │    │
│  └─────────────────────┬───────────────────────────────────┘    │
│                        │                                          │
│           ┌────────────┼────────────┐                            │
│           ▼            ▼            ▼                            │
│      ┌─────────┐  ┌──────────┐ ┌──────────┐                     │
│      │Market-  │  │  Admin   │ │ Delivery │                     │
│      │ place   │  │  Portal  │ │  Portal  │                     │
│      │         │  │          │ │          │                     │
│      │ Auth:   │  │ Auth:    │ │ Auth:    │                     │
│      │ require │  │ require  │ │ require  │                     │
│      │ Active  │  │ Admin    │ │ Delivery │                     │
│      │ UserApi │  │ Api      │ │ Api      │                     │
│      │ + PIN   │  │          │ │          │                     │
│      │ check   │  │ CSP:     │ │          │                     │
│      │         │  │ worker-  │ │          │                     │
│      │         │  │ src none │ │          │                     │
│      └─────────┘  └──────────┘ └──────────┘                     │
│           │            │            │                            │
│           ▼            ▼            ▼                            │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │ API Handlers (src/app/api/*/route.ts)                   │    │
│  │  • Dual auth: proxy.ts (route) + auth.ts (handler)      │    │
│  │  • Atomic operations: updateMany with WHERE guards      │    │
│  │  • Rate limit: Upstash Redis (async) → in-memory fallback│   │
│  │  • Turnstile: fail-closed in production                 │    │
│  └─────────────────────┬───────────────────────────────────┘    │
│                        │                                          │
│                        ▼                                          │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │ Database (Supabase)                                     │    │
│  │  • RLS enabled (default-deny)                           │    │
│  │  • Passwords: bcrypt cost-12 (no reversible encryption) │    │
│  │  • Portal PIN: argon2id hash + attempt lockout          │    │
│  │  • OTP: AES-GCM encrypted, 5-attempt cap, 90d IP purge │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 9. What's Not Deployed Yet (Production Gates)

| Item | Where to Configure | Status |
|------|-------------------|--------|
| Vercel Pro Plan | Vercel Dashboard → Billing | ❌ Required |
| Supabase Pro Plan | Supabase Dashboard → Billing | ❌ Required |
| Vercel WAF Rules | Vercel Dashboard → Security → WAF | ❌ Manual |
| Custom Domains | Vercel Dashboard → Domains | ❌ Manual |
| CloudFront CDN | AWS `cdk deploy -c enableCdn=true` | ⏳ Needs AWS Support |
| Upstash Redis | Upstash Console → Vercel Env Vars | ❌ Optional |
| Prisma Migrate Deploy | Run against production DB | ❌ Required |
| Legal/Compliance | Human (CA, Lawyer, DoT) | ❌ Required |

---

*This document stays in sync with `PROJECT_ARCHITECTURE.md`. Update both when topology changes.*