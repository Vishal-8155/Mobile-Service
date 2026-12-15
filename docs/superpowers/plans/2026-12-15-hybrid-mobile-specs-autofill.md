# Implementation Plan: Hybrid Verified Mobile Specification & Auto-Fill Engine

> **Status:** Saved for Future Implementation (Created 2026-12-15)  
> **Companion Design Spec:** `docs/superpowers/specs/2026-12-15-hybrid-mobile-specs-design.md`  
> **Stitch Mockup:** Project `projects/9682405508859792154` / Design System `assets/12812281849570701067` / Screen `screens/96da0793242e41fa8edb97ff3e1d231a` (`TRADe - List Mobile for Sale`)

## Goal Description
Enable Shop Owners and Admins in `src/frontend/components/SellForm.tsx` (and Edit Listing flows) to pick a **Brand → Phone Model** and immediately auto-fill verified factory hardware details (`networkType` `3G`/`4G`/`5G`, clickable official `Color` swatch pills, verified `RAM` & `Storage` variant chips, `Model Number` codes like `A3090`, and formatted `Specifications`), while leaving unit-specific attributes (`Condition`, `Usage Duration`, `Buying Date`, `Billing`, `IMEI`, `Price`, `Photos`) editable per device.

Currently, `src/app/api/specs/route.ts` only falls back to 13 static phones in `src/backend/lib/mobile-specs.ts` after the seller manually types a title—with no color list, no `4G/5G` detection, no model picker UI, no external lookup fallback, and a strict duplicate `modelName` block across active listings.

This plan implements a **zero-runtime-scraping, high-speed Hybrid Architecture** combining:
1. **Batch Seed Tier (`₹0/mo`, 0 API credits):** One-time local importer seeding normalized 2019–2026 Indian smartphones across our 9 brands from verified open datasets into Supabase `MobileSpec`.
2. **1-Call Write-Through Cache Tier (`MobileAPI.dev`):** When a dealer searches an uncached model/SKU, `/api/specs` queries `MobileAPI.dev /devices/search/` once (1 credit), strips base64 thumbnails (`image_b64`) cleanly, normalizes & caches the phone permanently in Supabase `MobileSpec` so subsequent lookups take `< 5ms` and `0` credits forever.

---

## Decisions Pending Before Implementation

1. **Relax Duplicate `modelName` Check in Active Listings:**
   - Currently `src/app/api/seller/listings/route.ts`, `src/app/api/admin/listings/route.ts`, and `src/app/api/admin/listings/[id]/route.ts` return `409 Conflict` if two active listings share the same `modelName`. Once two dealers both auto-select `iPhone 15` / `A3090`, that check blocks the second shop.
   - Planned behavior: Remove the strict duplicate `modelName` block on create/edit and rely on duplicate **`imeiHash`** enforcement (`seller/listings`) to prevent duplicate physical units. Confirm whether IMEI should stay optional or become required on seller submission.
2. **`Product.color` & Variant Lock Mode:**
   - Plan adds nullable `Product.color` (`String?`) shown alongside `RAM`/`Storage` pills.
   - Verified `Color`/`RAM`/`Storage` pills render first, with a one-tap `"Other / Custom"` fallback input for rare regional variants.
3. **`MOBILEAPI_KEY` & `image_b64` Discard Rule:**
   - Tested live against `MobileAPI.dev` (`limit=50` max per page, 50 free req/mo, 48 remaining; `Apple` alone spans 329 items mixed with Macs/Watches across 7 pages).
   - Store `MOBILEAPI_KEY` in `.env` + Vercel (server-side only). Always **discard `image_b64` / `image_url`** (`2.5–4+ KB` bloat per row) so Supabase stays lean.

---

## Source Evaluation: All 5 Websites & Scraper Architecture

### Comparison of the 5 Evaluated Phone-Spec Sources

| # | Site / Source | Access Type & URL | Coverage & India Relevance | Data Shape & Gotchas | Free Limit & Cost | Role in TRADe Hybrid |
|---|---|---|---|---|---|---|
| **1** | **GSMArena Static Dataset (`bytecharts/device_specs_gsmarena`)** | Open GitHub JSON repo (https://github.com/bytecharts/device_specs_gsmarena) | **4,766+ phones** (`Apple 146`, `Samsung 1,455`, `Xiaomi 528`, `Vivo 602`, `Oppo 420`, `Motorola 703`, `OnePlus 113`, `Google 40`) | Per-model `details.json` with specs, **colors**, memory variants; **0 scraping blocks** | **₹0** (one-time clone/parse) | **Primary Base Seed** for Supabase `MobileSpec` |
| **2** | **Smartprix & Global Smartphone Kaggle Datasets** | CSV / JSON (https://www.kaggle.com/datasets/muiztakey/smartprix-mobile-phones-dataset-2026 & https://www.kaggle.com/datasets/rajibdab/global-smartphone-database-2025) | **1,020 Indian SKUs** (Smartprix, CC BY-SA 4.0) + **4,144 global devices** (2012–2025, Apache 2.0) | India-specific `5G`, India RAM/storage trims (`Redmi Note 12`, `Moto G54`, `Vivo T2`), INR MRP; Smartprix CSV lacks `colors[]` | **₹0** (static files) | **India Variant Enricher** during local seed script |
| **3** | **MobileAPI.dev** | Live REST JSON API (https://mobileapi.dev/) | **32,435+ devices / 575+ brands**; updates 2–6h after launch | Search by `name` or `model_number` (`A3090`); returns `colors`, `storage`, `hardware`, `model_numbers`, `camera`, `battery_capacity`, **`image_b64` bloat** | **50 free req/mo** (`5 req/min`), 48 left on key | **Live 1-Call Write-Through Fallback** (`MOBILEAPI_KEY`) for brand-new models |
| **4** | **API.SH GSMArena & DeviceSpecs API** | Hosted GSMArena APIs (https://api.sh/gsmarena-api & https://ds.gtgroup.dev/) | Full GSMArena (`12,480+` on DeviceSpecs) | `DeviceSpecs` exposes clean `colors[]`, `availableRamGb[]`, `availableStorageGb[]`, `variants[{ modelNumber }]`; `API.SH` gives raw/normalized JSON | `API.SH`: **1,000 free/mo** (`$1/1k`); `DeviceSpecs`: RapidAPI free sandbox | **Optional Secondary Provider** if `MobileAPI.dev` 50/mo limit is reached |
| **5** | **Direct Scrapers (`GSMArena.com`, `91Mobiles.com`, `Smartprix.com`)** | Custom scraper / `RevengerNick/mobile-specs-api` / `BssMsi/mobile-specs-webscraper` | Highest India SKU freshness (`91Mobiles` covers 13k+ Indian listings) | **Live scraping breaks on Vercel** (`429`, Cloudflare/bot blocks, `48h+` crawl times, raw strings like `"4 GB + 32 GB ExpandableDual SIM"`, ToS risk) | Infra / proxy cost + maintenance | **Offline Batch CLI Only** (run manually on dev PC with 3s delay if ever needed — **never live on Vercel**) |

### Scraper Analysis: Live vs. Offline Batch

```mermaid
flowchart LR
    subgraph Bad["NEVER Live in Serverless (Vercel)"]
        V["User types model"] --> S1["Scrape GSMArena / 91Mobiles"]
        S1 --> B["HTTP 429 / Bot Block / >10s Timeout / Layout Breakage"]
    end

    subgraph Good["TRADe Hybrid Pipeline (Fast & Resilient)"]
        L["Local Batch Importer CLI\n(bytecharts + Smartprix CSV + optional polite scraper)"] -->|"Runs offline once / monthly\nStrips images -> ~550B/row"| DB[("Supabase PostgreSQL\nMobileSpec (Indexed)")]
        U["SellForm: Brand -> Model"] -->|"GET /api/specs (<5ms)"| DB
        DB -->|"Cache Miss + Explicit Fetch"| M["1-Call MobileAPI.dev /devices/search/\n(2.5s timeout, strips image_b64)"]
        M -->|"Write-through upsert"| DB
    end
```

1. **Zero runtime HTML scraping:** Next.js route handlers on Vercel never scrape HTML from GSMArena/91Mobiles/Smartprix.
2. **Offline Batch Importer CLI (`scripts/sync-mobile-specs.ts`):**
   - `--source=dataset`: Parses static `bytecharts/device_specs_gsmarena` + optional Smartprix CSV, filtered to TRADe's 9 active `Brand.slug`s (`apple`, `samsung`, `oneplus`, `google-pixel`, `xiaomi`, `vivo`, `oppo`, `realme`, `motorola`) and models `>= 2019` (`~600–800` Indian-relevant smartphones).
   - `--source=gsmarena-polite` (optional): 1 request per `3,500ms` skipping already-synced slugs so GSMArena never rate-limits (`429`).

---

## Database Performance & Storage Analysis (Measured Baseline)

| Metric | Live Supabase Baseline (2026-12-15) | After Seeding 800 Phones (Normalized) | After 2,000 Phones Cached |
|---|---|---|---|
| **Total DB Size** | `13 MB` (`13,440,691` bytes) | **~`13.5 MB`** (`+0.55 MB`) | **~`14.5 MB`** (`+1.4 MB`) |
| **`MobileSpec` Row Payload** | ~280 bytes (`13` rows) | ~550 bytes (no `image_b64`) | ~550 bytes (no `image_b64`) |
| **Lookup Query Speed** | `< 3ms` (`@@index([brandSlug])`) | **`< 5ms`** (`brandSlug` + `releaseYear`) | **`< 8ms`** (`take: 30` capped results) |
| **`/mobiles` & `/product` Impact** | `184 kB` `Product` (`6` rows) | **Zero impact** (storefront never joins `MobileSpec`) | **Zero impact** |

Performance guardrails:
- Hard `AbortSignal.timeout(2500)` on `MobileAPI.dev` HTTP requests.
- 15-minute negative-cache / dedup TTL for misses so repeated typos don't burn API credits.
- Explicit field projection & `take: 30` max rows on `GET /api/specs`.

---

## Proposed Changes

### 1. Environment & Database Layer
- **[MODIFY] `.env` & `.env.example` (+ Vercel `trad-e` Env):** Add server-only `MOBILEAPI_KEY`.
- **[MODIFY] `prisma/schema.prisma` + new migration `0012_mobile_spec_autofill`:**
  - Add `color String?` to `Product`.
  - Add `modelNumbers String[] @default([])`, `colors String[] @default([])`, `networkType String @default("5G")`, `source String @default("SEED")`, `releaseYear Int?`, and `@@index([brandSlug, releaseYear])` to `MobileSpec`.

### 2. Two-Tier Specs Engine & Normalization Library
- **[NEW] `src/backend/lib/mobileapi-client.ts`:** `MobileAPI.dev` `/devices/search/` client (`2.5s` timeout), `image_b64` stripper, variant/color/network parser, and idempotent `prisma.mobileSpec.upsert`.
- **[MODIFY] `src/backend/lib/mobile-specs.ts`:** Enrich the 13 baseline `MOBILE_SPECS` entries with `colors`, `networkType`, and `modelNumbers`.
- **[NEW] `scripts/sync-mobile-specs.ts`:** Local batch importer CLI (`bytecharts/device_specs_gsmarena` + Smartprix enricher -> Supabase `MobileSpec`).
- **[MODIFY] `src/app/api/specs/route.ts`:** Support `brandId`, `q`, and `remote=1` (explicit lookup button on cache miss) with private 300s response caching.

### 3. Validation & Listing APIs
- **[MODIFY] `src/backend/lib/listing-validation.ts`:** Add optional `color: z.string().trim().max(40).optional().nullable()`.
- **[MODIFY] `src/app/api/seller/listings/route.ts`, `src/app/api/seller/listings/[id]/route.ts`, `src/app/api/admin/listings/route.ts`, `src/app/api/admin/listings/[id]/route.ts`:** Persist `color` and remove strict active `duplicateModel` block while preserving `imeiHash` duplicate protection.

### 4. Seller & Product Display UI
- **[MODIFY] `src/frontend/components/SellForm.tsx`:** Implement Brand → searchable Phone Model picker → auto-filled `Title`, `Model Number` chips, `Network` (`3G`/`4G`/`5G`), clickable `Color`/`RAM`/`Storage` pills (with `"Custom"` fallback), and `"Not listed? Fetch specs from MobileAPI"` trigger button + editable Verified Factory Specifications card.
- **[MODIFY] `src/frontend/components/ProductCard.tsx`, `src/app/product/[slug]/page.tsx`, `src/app/display/[slug]/page.tsx`:** Display optional `product.color` chip cleanly alongside specs.

---

## Verification Plan
- **Unit tests (`tests/unit/mobileapi-specs.test.ts`):** Payload normalization (`image_b64` stripped, variants/colors/5G parsed), timeout/401/429 error resilience, and `listingSchema` `color` checks.
- **Full suite & build:** `npx tsc --noEmit`, `npx eslint`, `npx tsx --test tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts tests/concurrency/*.test.ts`, and `npm run build`.
- **Supabase SQL telemetry:** Verify post-seed `MobileSpec` row count, table size (`< 2 MB`), and query execution time (`< 10ms`).
- **Manual E2E walkthrough:** Test `/sell` auto-fill (`Apple -> iPhone 15`), live `MobileAPI.dev` cache miss (`Pixel 9 Pro`), and multi-seller same-model listing submission.
