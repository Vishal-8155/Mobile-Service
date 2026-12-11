# TRADe 3-Portal Split Design (`PORTAL_MODE`)

**Date:** 2026-12-11 *(Upgraded via Deep Research)*  
**Branch:** `audit/pre-launch`  
**Status:** Proposed (Awaiting approval)

---

## 1. Intent & Why

Currently, all four TRADe interfaces (**Customer Display**, **Dealer Portal**, **Delivery Rider Portal**, and **Admin / Super Admin Control Room**) are served from a single web URL (`src/proxy.ts`). Keeping internal Admin/Super Admin routes and external Delivery Rider tools on the same public/dealer domain exposes `/admin/login` on the customer domain, couples deployment blast radius across teams, and prevents riders from installing a dedicated standalone Rider web app.

This design isolates TRADe into **three independent site deployments** from **one Next.js repository** sharing the same Supabase Postgres database and AWS `ap-southeast-2` S3 media pipeline:
1. **Marketplace Site (`PORTAL_MODE=marketplace`):** Customer Display & Dealer Portal only.
2. **Admin Ops Site (`PORTAL_MODE=admin`):** Owner & Super Admin Control Room only.
3. **Rider Site (`PORTAL_MODE=delivery`):** Delivery Partner Portal only.

---

## 2. Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Defense-in-depth portal isolation (`404 Not Found` enforced at both `src/proxy.ts` **and** server-side auth/DAL guards in `src/backend/lib/auth.ts` + login routes, per OWASP Next.js Security guidance against middleware-only bypasses such as `CVE-2025-29927`).
  - Keep interactive PostgreSQL reads/writes colocated in **Vercel `bom1` (Mumbai)** next to Supabase Mumbai (`~2 ms`), avoiding the `~153.5 ms/RTT` Mumbai ↔ AWS Sydney cross-region penalty (`ap-southeast-2` AWS handles S3 storage, async EXIF worker, and 12h EventBridge crons).
  - Deploy 3 separate Vercel projects from `Vishal-8155/Mobile-Service` with `PORTAL_MODE`, host-only `__Host-` hardened session cookies in production, per-portal CSP (`worker-src 'none'` on Admin), free Vercel WAF custom block/rate-limit rules, and smart build-skipping (`scripts/vercel-ignore.mjs`).
  - Preserve `PORTAL_MODE=all` (default when unset) for local development (`http://localhost:3000`) and CI/E2E tests.
- **Non-Goals:**
  - Splitting into 3 separate Git repositories or 3 separate Postgres databases.
  - Purchasing/configuring custom DNS domains in code (works on `.vercel.app` isolated PSL origins now and custom domains later).
- **Anti-Goals:**
  - Relying only on `proxy.ts` matchers without server-side `auth.ts` / route-level `PORTAL_MODE` checks.
  - Routing DB-heavy catalog/order HTTP APIs through AWS Sydney (`ap-southeast-2`) when Postgres is in Mumbai (`ap-south-1`).

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **1. Single Codebase + `PORTAL_MODE` Across 3 Vercel Projects (Colocated `bom1` Compute + AWS `ap-southeast-2` Media/Cron)** | One repo, dual-layer portal guard (`proxy.ts` + `auth.ts`), deployed to 3 isolated Vercel projects (`marketplace`, `admin`, `delivery`), DB calls stay in `bom1`, S3/EXIF/cron on AWS. | Env vars configured on 3 Vercel projects (`$0` extra team base fee); smart `vercel-ignore` prevents wasted builds. | **Chosen** — Strongest security, lowest DB latency (~2 ms), zero code duplication. |
| **2. Strict 2-Site Split (`Marketplace+Riders` vs `Admin`)** | Keep `/delivery` on Site 1 and isolate only `/admin` on Site 2. | One fewer Vercel project, but riders share Site 1 deploys, cookies/SW origin, and cannot install a standalone Rider PWA origin. | Not chosen. |
| **3. Host-Header Routing in 1 Vercel Project** | Route by `Host` inside one deployment. | Requires custom domains first and lacks deploy/blast-radius/WAF separation. | Not chosen. |
| **4. Three Separate Repositories / Full AWS Sydney API Proxy** | Duplicate repos or bounce DB queries through `ap-southeast-2`. | Severe maintenance drift; `~153 ms/RTT` cross-region DB penalty per sequential query. | Rejected. |

---

## 4. Architecture, Security & Latency Design

### 4.1 Portal Enforcement Matrix (`src/backend/lib/portal-mode.ts`)
Pure helper resolving `(mode, pathname)` where `mode` is `"all" | "marketplace" | "admin" | "delivery"` (defaults to `"all"` when unset; invalid values fail closed to `"marketplace"` in production or throw at boot):

| Path Group | `marketplace` | `admin` | `delivery` | Secondary Server Guard |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Allow (`Display`) | Redirect → `/admin` (or `/admin/login`) | Redirect → `/delivery` (or `/delivery/login`) | Root `src/app/page.tsx` checks `getPortalMode()` |
| `/login`, `/welcome`, `/display/*`, `/mobiles*`, `/product/*`, `/sell*`, `/orders*`, `/rewards*`, `/account*` | **Allow** | `404` | `404` | `requireUserPage` / `requireActiveUserPage` call `notFound()` if portal disabled |
| `/admin`, `/admin/*` (incl. `/admin/login`) | `404` | **Allow** | `404` | `requireAdminPage` + `/admin/login` check `assertPortalEnabled("admin")` → `notFound()` |
| `/delivery`, `/delivery/*` (incl. `/delivery/login`) | `404` | `404` | **Allow** | `requireDeliveryPage` + `/delivery/login` check `assertPortalEnabled("delivery")` → `notFound()` |
| `/privacy`, `/terms`, `/policies/*` | Allow | Allow | Allow | Public legal links rendered on all login forms |
| `/api/health`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` | Allow | Allow | Allow | `login/route.ts` rejects mismatched `portal` (`404`) |
| `/api/auth/accept-welcome`, `/api/auth/portal-pin`, `/api/catalog/*`, `/api/orders*`, `/api/seller/*`, `/api/account/*` | **Allow** | `404` | `404` | `requireUserApi` / `requireActiveUserApi` / `requireDealerUnlockedApi` return `404` if portal disabled |
| `/api/admin/*`, `/api/openapi.json` | `404` | **Allow** | `404` | `requireAdminApi` / `requireOwnerApi` return `404` if portal disabled |
| `/api/delivery/*`, `/api/push/*` | `404` | `404` | **Allow** | `requireDeliveryApi` returns `404` if portal disabled |
| `/api/notifications`, `/api/upload/*`, `/api/geocode`, `/api/specs`, `/api/cron/*` | Allow | Allow | Allow | Existing session role / `CRON_SECRET` timing-safe checks remain active |

### 4.2 Latency Rule: Keep Interactive DB Compute in Mumbai (`bom1`)
- Do **not** set `BACKEND_PROXY_PATHS` to proxy DB-heavy routes (`/api/catalog/search`, orders, auth) to `TradeBackendStack` in Sydney (`ap-southeast-2`), because cross-region Mumbai ↔ Sydney RTT is ~153.5 ms per hop.
- Instead, all 3 Vercel (`bom1`) projects handle SSR + DB APIs directly against Supabase Mumbai (~2 ms RTT), while **direct browser S3 presigned uploads**, **async `TradeImageWorker` (EXIF stripping)**, and **12h `TradeCronFunction`** run in AWS `ap-southeast-2` off the hot user read path.

### 4.3 Hardened Origin, Cookie & PWA Isolation
- **Proxy (`src/proxy.ts`):** Matches pages **and** `/api/:path*` (excluding `_next/static`, `_next/image`, static assets). Evaluates `resolvePortalRoute()` first (returning JSON `404` for blocked `/api/*` and `404` status for blocked pages). **`/api/*` requests bypass HTML `/login` cookie redirects** so unauthenticated API requests still return `401` JSON cleanly.
- **Host-Only Cookies (`src/backend/lib/auth.ts`):** Never set a `Domain=` attribute on session cookies (`ms_session`, `ms_admin_session`, `ms_delivery_session`, `trade_dealer_unlocked`). Keep `__Host-` prefix support ready for HTTPS production when using custom subdomains on the same apex domain (note `.vercel.app` is on the Public Suffix List so each project origin is already browser-isolated).
- **PWA & Service Worker Scope (`next.config.ts`, `src/app/layout.tsx`, `src/app/manifest.ts`):**
  - Dynamic `manifest.ts` serves tailored PWA metadata (`"TRADe"` on `marketplace`, `"TRADe Rider"` on `delivery`, minimal non-installable metadata on `admin`).
  - Service Worker (`public/sw.js`) registration only runs on `delivery` (and `marketplace` if enabled); **`admin` sends `worker-src 'none'` in CSP** and never registers a Service Worker.

### 4.4 Vercel Edge Hardening & Build Optimization
- **Vercel WAF Custom Rules (free on all plans, up to 3 rules on Hobby / 40 on Pro):**
  - On `marketplace`: Edge-block `/admin*` and `/delivery*` before Function invocation (`$0` compute on scanners).
  - On `admin`: Add WAF Rate Limit on `POST /api/auth/login` + optional Vercel Authentication (`Standard Protection` on previews; `All Deployments` if team-only).
- **Multi-Origin AWS CORS (`aws/lib/trade-backend-stack.ts`, `backend/src/api.ts`):** Accept comma-separated `appOrigins` (`-c appOrigins=https://shop...,https://admin...,https://rider...`) so S3 direct presigned PUT uploads work from all 3 origins.
- **Smart Build Skipping (`scripts/vercel-ignore.mjs`):** Configured as Vercel *Ignored Build Step* using `VERCEL_GIT_PREVIOUS_SHA`: skips unnecessary Vercel builds on docs-only, `audit/`, `aws/`, or `tests/` commits.

---

## 5. Verification Plan (Once Approved & Built)

1. **`tests/unit/portal-mode.test.ts`:** Exhaustively test `resolvePortalRoute()` for all 4 modes across every page & API prefix + fail-closed invalid values.
2. **Direct Handler / Bypass Tests:** Verify calling `requireAdminApi` / `requireAdminPage` with `PORTAL_MODE=marketplace` (simulating a bypassed proxy) still returns `404` / `notFound()`.
3. **Multi-Mode Local E2E:** Start Next.js under `PORTAL_MODE=marketplace`, `admin`, and `delivery` locally and assert:
   - `marketplace`: `/admin/login` → `404`, `/api/admin/users` → `404`, `/delivery` → `404`, `/login` → `200`, `/api/orders` (anon) → `401`.
   - `admin`: `/` → redirects to `/admin/login`, `/mobiles` → `404`, `/api/orders` → `404`, `/admin/login` → `200`, `POST /api/auth/login { portal: "user" }` → `404`.
   - `delivery`: `/` → redirects to `/delivery/login`, `/admin` → `404`, `/api/admin/users` → `404`, `/delivery/login` → `200`.
4. **Typecheck, Lint & Regression:** `npx tsc --noEmit`, `npm run lint`, `scripts/smoke.mjs`, and 47-test suite (`PORTAL_MODE=all` default).
