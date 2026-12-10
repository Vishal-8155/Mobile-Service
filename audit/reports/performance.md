# Performance & Scalability Audit — TRADe (`Mobile-Service`)

**Target persona:** 3–4 GB RAM Android on 4G with 1–2 bars, in a shop with flaky Wi-Fi.  
**Audit date:** 2026-12-10  
**Scope & safety:** Read-only code/artifact audit; production Supabase/Vercel untouched (G2).

---

## 1. Measured Baseline & Proposed Budgets

Bundle sizes below were measured directly from the existing production build artifacts in `.next/static/chunks/` and `.next/server/app/*/page_client-reference-manifest.js` (built `2026-12-04`). Live Lighthouse CWV, `EXPLAIN ANALYZE` on a 50k-listing DB, and live `k6` runs were **not executed** in this pass (no local server started; prod untouched) and are marked **UNMEASURED**.

| Surface / Metric | Proposed Budget (4G, 4× CPU) | Measured Baseline | Status | Source |
|---|---:|---:|---|---|
| Total static chunks (all routes) | — | 27 files · 914.2 KB raw · **290.2 KB gzip** | Measured | `.next/static/chunks/` |
| Shared `rootMainFiles` (React 19 + Next runtime) | ≤ 130 KB gz | 432.7 KB raw · **128.4 KB gzip** | Measured (tight) | `.next/build-manifest.json` |
| `/` (Customer Display) route JS+CSS | ≤ 170 KB gz total | 128.4 + 20.7 = **149.1 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| `/mobiles` (Dealer Catalog) route JS+CSS | ≤ 170 KB gz total | 128.4 + 21.2 = **149.6 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| `/sell` (Listing Form) route JS+CSS | ≤ 170 KB gz total | 128.4 + 24.6 = **153.0 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| `/product/[slug]` route JS+CSS | ≤ 170 KB gz total | 128.4 + 26.4 = **154.8 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| `/delivery` (Rider Home) route JS+CSS | ≤ 170 KB gz total | 128.4 + 19.2 = **147.6 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| `/delivery/orders/[id]` route JS+CSS | ≤ 170 KB gz total | 128.4 + 22.4 = **150.8 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| `/admin` route JS+CSS | ≤ 170 KB gz total | 128.4 + 19.2 = **147.6 KB gzip** | Measured (Pass) | `page_client-reference-manifest.js` |
| Largest single chunk (`39_j1bdzreq0m.js`) | — | 223.9 KB raw · **70.1 KB gzip** | Measured | `.next/static/chunks/` |
| LCP (`/mobiles`, `/delivery`) | ≤ 2.5 s / ≤ 2.0 s | **UNMEASURED** (needs Lighthouse 4G) | Pending local run | — |
| INP / TBT / CLS | INP ≤ 200 ms, CLS ≤ 0.1 | **UNMEASURED** (needs Lighthouse 4G) | Pending local run | — |
| Catalog search p95 at 50k listings | ≤ 300 ms | **UNMEASURED** (needs `EXPLAIN ANALYZE`) | Code shows full-table scan risk | `src/backend/lib/catalog.ts` |
| Photo upload size after compression | ≤ 1.5 MB | ~300–600 KB when `createImageBitmap` succeeds; **up to 5 MB / OOM fallback** if it throws | Code-verified | `src/frontend/lib/image-compress.ts` |

---

## 2. Bottleneck Ranking (Highest Risk First)

1. **Full-table `stockSummary` fetch + 2 MB `unstable_cache` cliff in `getCatalogData`** (`F-PERF-001`) — At ~15k–20k listings, `unstable_cache` silently drops the >2 MB entry and every `/`, `/mobiles`, `/display` SSR request pulls all rows into Node memory.
2. **Unindexed `ILIKE '%q%'` across 5–6 columns + joined `Brand.name`** (`F-PERF-002`) — Sequential scan on `Product` at 50k listings; `/api/catalog/search` has no min-length guard, no rate limit, and no `Cache-Control`.
3. **Unoptimized full-resolution images (`images: { unoptimized: true }` + `<img>` tags)** (`F-PERF-003`) — Catalog grids download 12× full-size 1280px images (~3–5 MB per page) on 4G instead of 400px thumbnails (~300 KB).
4. **8-second notification polling (`NotificationBell.tsx`) + silent audio autoplay failure + no Web Push** (`F-PERF-004`, H-45) — 1,000 visible tabs generate 125 req/s (375 DB queries/s); backgrounded rider tabs stop polling and miss pickups.
5. **Upload 4.5 MB Vercel Function limit vs 5 MB `MAX_BYTES` + low-RAM OOM fallback** (`F-PERF-005`, H-19) — Decoding 48–108 MP camera photos via `createImageBitmap` can OOM on 3 GB Android and silently fall back to uploading the raw >4.5 MB file, hitting Vercel 413.
6. **11 concurrent DB queries on `/admin` vs `connection_limit=5` pooler** (`F-PERF-006`, H-43) — Pool queuing on SSR + unbounded `findMany` on `/delivery` and `/api/orders`.
7. **No offline/PWA resilience for riders in low-signal areas** (`F-PERF-007`, H-60) — Flaky Wi-Fi/1-bar 4G drops OTP submission and `/delivery` navigation with no Service Worker shell or retry queue.
8. **Bcrypt cost-12 Portal PIN check before checkout transaction** (`F-PERF-008`) — ~250–350 ms CPU burn per contending `POST /api/orders` request before hitting the DB lock.

---

## 3. Verified Good Patterns (Do Not Break)

- **Function-to-DB colocation:** `vercel.json:4` pins functions to `"regions": ["bom1"]` (Mumbai), matching Supabase Mumbai (`ap-south-1` in `.env.example:9`), avoiding cross-region RTT.
- **Map lazy-loading:** `src/frontend/components/admin/LocationPickerModal.tsx:8-13` loads `LeafletMapCanvas` (`leaflet` + CSS) via `next/dynamic(..., { ssr: false })`, keeping ~40+ KB gz of Leaflet out of `/`, `/mobiles`, `/delivery`, and `/admin`.
- **Client-side image resize:** `src/frontend/lib/image-compress.ts:7-62` already resizes to max 1280px at 0.78 quality (WebP/JPEG) before upload on `SellForm`, `BuyerOrderCancelAndReturn`, and `AdminCreateUserForm`.
- **CLS prevention on cards:** `src/frontend/components/ProductCard.tsx:43-50` sets explicit `width={400} height={400}`, `loading="lazy"`, and `decoding="async"`.
- **Single-render auth deduplication:** `src/backend/lib/auth.ts:164-189` wraps `getVerifiedSession` and `getCurrentUser` in React `cache()`.

---

## 4. Findings

### F-PERF-001 — `getCachedStockSummary` fetches every PUBLISHED product into memory and breaks Next.js 2 MB cache limit
Severity: **P1** · Type: **Design gap** · Confidence: **High** · Pilot-OK: **Y** (breaks at ~15k+ listings)  
Evidence: `src/backend/lib/catalog.ts:12-23`, `src/backend/lib/catalog.ts:67-79`, `src/backend/lib/catalog.ts:175-205`  
Impact: Every `/`, `/mobiles`, `/display` page load calls `getCachedStockSummary(excludeSellerId ?? "")`, which runs `prisma.product.findMany` for **all** `PUBLISHED` rows (`select: { price, brandId, storage, ram, networkType }`). At 50,000 listings, each cache entry is ~5 MB JSON—exceeding Next.js `unstable_cache`'s 2 MB per-item limit—so caching silently fails and every page load pulls 50k rows over the pooler and loops over them 5+ times in JS. Keying by `excludeSellerId` also multiplies cache entries by active dealer count.  
Fix (concept): Replace `findMany` + JS aggregation with SQL `GROUP BY` / `COUNT(*) FILTER` queries (cached globally without `excludeSellerId`, or subtracting the current seller's own few listings in a separate tiny query).  
Verify by: Seed 50k synthetic products locally; measure `/mobiles` SSR DB bytes transferred (< 50 KB) and p95 < 300 ms.

---

### F-PERF-002 — Catalog search uses unindexed `ILIKE '%q%'` across 5–6 columns and lacks caching/min-length
Severity: **P1** · Type: **Design gap** · Confidence: **High** · Pilot-OK: **Y**  
Evidence: `src/app/api/catalog/search/route.ts:10-46`, `src/backend/lib/catalog.ts:108-118`, `prisma/schema.prisma:184-187`  
Impact: Both `/api/catalog/search` and `getCatalogData` compile `contains: q, mode: "insensitive"` to `ILIKE '%q%'` across `title`, `modelName`, `ram`, `storage`, `networkType`, and joined `brand.name`. `prisma/schema.prisma` has no `pg_trgm` GIN index or `tsvector` FTS index, forcing sequential/full-index scans at 50k listings. `/api/catalog/search` also accepts 1-character queries (`if (!q)` only) and sets no `Cache-Control` header. `getCatalogData` uses `skip`/`take` offset pagination (`src/backend/lib/catalog.ts:147`), which degrades linearly on deep pages.  
Fix (concept): Add a `pg_trgm` GIN index (or `tsvector` generated column) on `Product(title, modelName)`, enforce `q.length >= 2` on `/api/catalog/search`, add `Cache-Control: private, max-age=15, stale-while-revalidate=30`, and switch catalog pagination to keyset/cursor pagination.  
Verify by: Run `EXPLAIN (ANALYZE, BUFFERS)` on 50k synthetic rows; confirm index scan and p95 < 300 ms in `k6` script `01-dealer-browse-search.js`.

---

### F-PERF-003 — `images: { unoptimized: true }` forces 4G devices to download full 1280px photos in catalog grids
Severity: **P1** · Type: **Design gap** · Confidence: **High** · Pilot-OK: **Y**  
Evidence: `next.config.ts:6-13`, `src/frontend/components/ProductCard.tsx:43-51`  
Impact: `next.config.ts` sets `images: { unoptimized: true }` and `ProductCard` renders raw `<img>` tags pointing to the full uploaded file (up to 1280px). On `/mobiles` and `/display` (12 cards/page), a dealer on 1–2 bar 4G downloads ~3–5 MB of images per page instead of ~250–350 KB of 400px WebP/AVIF thumbnails, directly inflating LCP and mobile data cost.  
Fix (concept): Remove `unoptimized: true` (or use Supabase Image Transformations `/render/image/public/...?width=400&quality=75` for thumbnails) and use `next/image` with `sizes="(max-width: 640px) 50vw, 25vw"`.  
Verify by: Inspect network waterfall on `/mobiles` in DevTools (4G throttle); confirm card image transfer ≤ 35 KB/image.

---

### F-PERF-004 — 8-second polling for notifications wastes battery/DB and fails when rider tabs background
Severity: **P1** · Type: **Design gap** · Confidence: **High** · Pilot-OK: **N** (riders miss pickups)  
Hypothesis: H-45 → **CONFIRMED**  
Evidence: `src/frontend/components/NotificationBell.tsx:71-81`, `src/app/api/notifications/route.ts:5-21`, `src/frontend/lib/sound.ts:5-45`  
Impact: `NotificationBell` polls `/api/notifications` every 8,000 ms while the tab is visible (`!document.hidden`). At 1,000 open tabs, this generates **125 req/s** and **375 DB queries/s** (`requireUserApi` + `findMany` + `count`). When a rider switches to Google Maps or locks their Android phone, `document.hidden` becomes `true`, polling stops completely, and there is no Web Push / Service Worker / WhatsApp fallback—so riders miss pickup assignments. Additionally, `sound.ts` creates `AudioContext` inside the polling callback without a user-gesture unlock listener, so mobile browsers leave it `"suspended"` and drop chimes silently.  
Fix (concept): Replace 8s polling with Supabase Realtime (`postgres_changes` on `Notification` filtered by `userId`) + Web Push (VAPID via Service Worker) for backgrounded riders; unlock `AudioContext` on first pointer/key event.  
Verify by: Background `/delivery` tab on Android Chrome and trigger a test assignment; confirm OS push notification arrives within 5s and `03-rider-polling-otp.js` polling load is eliminated.

---

### F-PERF-005 — Upload endpoint allows 5 MB (> Vercel 4.5 MB cap) and client compression silently falls back to raw file on low-RAM OOM
Severity: **P1** · Type: **Bug** · Confidence: **High** · Pilot-OK: **N** (413 failures on modern phones)  
Hypothesis: H-19 (perf side) → **PARTIAL** (client compression exists, but has a 4.5 MB / OOM cliff)  
Evidence: `src/app/api/upload/route.ts:12`, `src/frontend/lib/image-compress.ts:16-61`, `PRE_AUDIT_BRIEF.md` §6 F2  
Impact: `MAX_BYTES` in `/api/upload` is `5 * 1024 * 1024` (5 MB), which exceeds Vercel Functions' 4.5 MB request-body cap (HTTP 413 `FUNCTION_PAYLOAD_TOO_LARGE`). While `compressImageFile` resizes to 1280px, `createImageBitmap(file)` decodes full-resolution 48–108 MP Android photos into ~200–430 MB of RGBA memory—frequently throwing OOM on 3–4 GB RAM Androids—and its `catch` block (`image-compress.ts:59-61`) silently returns the uncompressed >4.5 MB original `file`, causing a 413 error. Note: `CameraSelfieCapture.tsx:93` uses `canvas.toBlob` directly (safe, bounded by video stream).  
Fix (concept): Upload directly to Supabase Storage via short-lived signed upload URLs (`createSignedUploadUrl`) bypassing the 4.5 MB Vercel function limit; lower `MAX_BYTES` on `/api/upload` to 4 MB if kept as fallback; pass `resizeWidth`/`resizeHeight` options to `createImageBitmap` where supported and surface a clear error instead of uploading raw >4 MB files.  
Verify by: Test uploading a 10 MB 48 MP JPEG on a 3 GB Android Chrome device; confirm direct upload succeeds in < 3 s on 4G.

---

### F-PERF-006 — Pool queuing on `/admin` (11 concurrent queries vs `connection_limit=5`) and unbounded `findMany` on `/delivery` & `/api/orders`
Severity: **P2** · Type: **Design gap** · Confidence: **High** · Pilot-OK: **Y**  
Hypothesis: H-43 → **PARTIAL** (region `bom1` + pooler port `6543` are configured, but per-request concurrency & unbounded queries risk pool queuing)  
Evidence: `.env.example:9`, `src/app/admin/page.tsx:21-77`, `src/app/delivery/page.tsx:26-55`, `src/app/api/orders/route.ts:21-43`  
Impact: `.env.example:9` sets `connection_limit=5` on port `6543` (PgBouncer transaction mode). `AdminDashboardPage` fires 9 parallel Prisma queries inside `Promise.all` (plus 2 inside `requireAdminPage()` = 11 concurrent queries), queuing behind the 5-connection limit and also fetching all `Subscription` rows into JS (`admin/page.tsx:35`). Meanwhile, `DeliveryDashboardPage` and `GET /api/orders` execute `prisma.order.findMany` with **no `take` limit**, transferring an ever-growing payload on every rider/dealer visit.  
Fix (concept): Replace `subscription.findMany` on `/admin` with `count()` queries (or 1 raw `FILTER` aggregate); add `take: 50` + cursor pagination to `/delivery` and `GET /api/orders`, and filter `/delivery` active orders vs history tab.  
Verify by: Run `04-admin-dashboard.js` at 50 VUs; confirm zero `P2024` Prisma pool timeout errors and p95 < 800 ms.

---

### F-PERF-007 — No Service Worker / offline-tolerant shell for riders on 1–2 bar 4G
Severity: **P2** · Type: **Missing capability** · Confidence: **High** · Pilot-OK: **Y**  
Hypothesis: H-60 → **CONFIRMED**  
Evidence: `src/app/layout.tsx`, `public/` (no `sw.js` or `manifest.json` referenced)  
Impact: Riders operate in basements/markets with 1–2 bar 4G. Without a lightweight PWA Service Worker caching static app shell assets (`/_next/static/*`) and last-fetched `/delivery/orders/[id]` details, navigating between orders or refreshing during a handoff hangs or fails completely.  
Fix (concept): Add a minimal PWA manifest + Service Worker (`CacheFirst` for `/_next/static/*`, `NetworkFirst` with short timeout for `/delivery/*` HTML) and retry-with-backoff on OTP submit.  
Verify by: Toggle "Offline" in DevTools on `/delivery/orders/[id]` after loading; confirm shell and cached order details remain visible.

---

### F-PERF-008 — `bcryptjs` cost-12 PIN verification runs before checkout DB check
Severity: **P3** · Type: **Design gap** · Confidence: **Med** · Pilot-OK: **Y**  
Evidence: `src/backend/lib/auth.ts:82-91`, `src/app/api/orders/route.ts:93-104`  
Impact: On a hot-phone checkout spike, every contending request runs `bcrypt.compare` (cost 12, ~250–350 ms JS CPU) before checking whether `product.status === "PUBLISHED"`. Under 50+ concurrent buyers, this saturates serverless CPU.  
Fix (concept): Check `product.status === "PUBLISHED"` (cheap indexed read) before `verifyPassword(portalPin, ...)`, or use fast-reject rate limiting per user+product.  
Verify by: Run `02-checkout-contention.js` at 50 VUs; confirm p95 < 500 ms and `orders_created == 1`.

---

## 5. Remediation Roadmap: Quick Wins (≤ 1 Day) vs Structural Changes

| Bucket | Action | Effort | Addresses |
|---|---|---|---|
| **Quick Win** | Add `q.length >= 2` + `Cache-Control: private, max-age=15` to `/api/catalog/search` | ≤ 0.5d | F-PERF-002 |
| **Quick Win** | Add `take: 50` to `/delivery/page.tsx` and `GET /api/orders`; replace `subscription.findMany` on `/admin` with `count()` | ≤ 0.5d | F-PERF-006 |
| **Quick Win** | Remove `images: { unoptimized: true }` (or use Supabase `/render/image/` 400px thumbnails in `ProductCard`) | ≤ 1d | F-PERF-003 |
| **Quick Win** | Unlock `AudioContext` on first user gesture in `sound.ts`; surface OOM/size error in `image-compress.ts` instead of raw fallback | ≤ 0.5d | F-PERF-004, F-PERF-005 |
| **Structural** | Rewrite `getCachedStockSummary` to SQL `GROUP BY` / `COUNT FILTER` + add `pg_trgm` GIN indexes + cursor pagination | 1–2d | F-PERF-001, F-PERF-002 |
| **Structural** | Direct-to-Supabase signed upload URLs (`createSignedUploadUrl`) | 1–2d | F-PERF-005 (H-19) |
| **Structural** | Replace 8s polling with Supabase Realtime + Web Push (VAPID Service Worker) + offline rider shell | 2–3d | F-PERF-004 (H-45), F-PERF-007 (H-60) |

---

## 6. Load Test Scripts (`k6`) & How to Run

Four `k6` scripts are saved in `audit/reports/perf/`. **Run only against local (`npm run db:local` + `npm run dev`) or a staging environment—never production.**

| Script | Scenario | Ramp | Pass Criteria |
|---|---|---|---|
| `audit/reports/perf/01-dealer-browse-search.js` | `/mobiles` SSR + `/api/catalog/search` | 50 → 250 → 500 VUs | `p(95) < 300ms` search, `< 800ms` SSR, `< 1%` errors |
| `audit/reports/perf/02-checkout-contention.js` | 50 VUs buying same `PRODUCT_ID` | 50 VUs burst | `p(95) < 500ms`, `orders_created == 1` |
| `audit/reports/perf/03-rider-polling-otp.js` | `/delivery` + 8s `/api/notifications` poll | 50 → 250 → 500 VUs | `p(95) < 300ms` poll, `< 600ms` home |
| `audit/reports/perf/04-admin-dashboard.js` | `/admin` + `/admin/orders` | 10 → 50 VUs | `p(95) < 800ms`, `< 1%` errors |

Example (PowerShell, local target):
```powershell
k6 run -e BASE_URL=http://localhost:3000 -e SESSION_COOKIE="ms_session=..." audit/reports/perf/01-dealer-browse-search.js
```
