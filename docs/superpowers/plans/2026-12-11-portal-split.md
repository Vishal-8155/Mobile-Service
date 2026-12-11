# TRADe 3-Portal Split (`PORTAL_MODE`) Implementation Plan

> **For agentic workers:** Execute tasks sequentially with strict TDD (`test -> fail -> implement -> pass -> verify`). Keep all existing functions intact (`ponytail` minimal diff discipline).

**Goal:** Isolate TRADe into three independent Vercel deployments (`marketplace`, `admin`, `delivery`, defaulting to `all` locally) from one Next.js repository with defense-in-depth route/API boundaries, isolated PWA/CSP headers, multi-origin AWS CORS, and smart Vercel build skipping.

**Architecture:** One Next.js App Router codebase governed by `PORTAL_MODE` in a pure boundary resolver (`src/backend/lib/portal-mode.ts`), enforced twice—at `src/proxy.ts` (before HTML cookie redirects) and inside `src/backend/lib/auth.ts` + login/root entry pages—while interactive Postgres reads/writes stay colocated in Vercel `bom1` next to Supabase Mumbai and AWS `ap-southeast-2` serves S3 presigned media, async EXIF stripping, and 12h crons.

**Tech Stack:** Next.js 16 (`src/proxy.ts`, `manifest.ts`, `next.config.ts`), TypeScript, Zod/Jose auth guards (`src/backend/lib/auth.ts`), Node `tsx --test` test suite, AWS CDK v2 (`aws/lib/trade-backend-stack.ts`).

**Spec:** [`docs/superpowers/specs/2026-12-11-portal-split-design.md`](../specs/2026-12-11-portal-split-design.md)

---

## Global Constraints

- **Fail Closed in Production:** Invalid or unrecognized `PORTAL_MODE` MUST NOT silently widen access to `"all"`; fall back to `"marketplace"` when `NODE_ENV === "production"` or throw in non-production helpers if invalid (wait: deterministic pure helper taking optional `env` override makes both unit tests and production safe: valid `"all" | "marketplace" | "admin" | "delivery"`, case-insensitive trimmed; unknown non-empty value resolves to `"marketplace"`).
- **Preserve All Existing Auth Matrix Contracts Under Default `all` Mode:** Never alter cookie names (`ms_session`, `ms_admin_session`, `ms_delivery_session`, `trade_dealer_unlocked`) or `require*Api` export names matched statically by `tests/integration/auth-matrix.test.ts`.
- **Keep `/api/*` Returning `401` JSON (Never HTML `307 /login`) When Allowed:** In `src/proxy.ts`, only run cookie-based HTML redirects on non-`/api/` page requests.
- **No Unnecessary Function Removal:** Preserve existing exported helpers across auth, CORS, and Next config files.

## Review Focus

- **Portal boundary fail-closed behavior:** Unknown/typo `PORTAL_MODE` (`"admn"`, `"superadmin"`) never grants `"admin"`, `"delivery"`, or `"all"`.
- **Middleware bypass defense (`CVE-2025-29927`):** Direct invocation of `requireAdminApi()`, `requireDeliveryApi()`, `requireUserApi()`, login pages, and `/` with a disabled portal returns JSON `404` / Next `notFound()` even without `src/proxy.ts`.
- **Shared-portal multi-auth API routes (`/api/notifications`, `/api/upload`):** Unauthenticated calls on `PORTAL_MODE=delivery` return `401` (not `404` leaked from checking `requireUserApi()` first).
- **Root `/` behavior across modes:** Renders Display on `all`/`marketplace`; redirects `/` → `/admin` on `admin`; redirects `/` → `/delivery` on `delivery` (and `proxy.ts` redirects unauthenticated `/admin`/`/delivery` cleanly to their portal `/login`).
- **PWA & Admin CSP isolation:** `manifest.ts` adapts app name/startUrl/display per `PORTAL_MODE`; `admin` omits Service Worker `worker-src` (`worker-src 'none'`) and serves non-standalone manifest.

---

## File Map

| File | Role | Task |
| :--- | :--- | :--- |
| `src/backend/lib/portal-mode.ts` | Pure `PORTAL_MODE` parser, portal predicate, route/API policy resolver, `notFound` & `404` helpers | Task 1 |
| `tests/unit/portal-mode.test.ts` | Exhaustive unit tests for all 4 modes × all route/API prefixes × invalid mode fail-closed | Task 1 |
| `src/proxy.ts` | Enforce `resolvePortalRoute()` on pages + `/api/:path*`, skip `/login` redirects on `/api/*` | Task 2 |
| `src/backend/lib/auth.ts` | Secondary `isPortalEnabled()` enforcement inside API & Page auth guards | Task 2 |
| `src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/welcome/page.tsx`, `src/app/admin/login/page.tsx`, `src/app/delivery/login/page.tsx` | Server-level root redirect (`admin`/`delivery`) and login/welcome portal boundary `notFound()` checks | Task 2 |
| `src/app/api/auth/login/route.ts`, `src/app/api/notifications/route.ts`, `src/app/api/upload/route.ts` | Reject mismatched `portal` (`404`) on login; preserve `401` on unauthenticated shared routes in `delivery` mode | Task 2 |
| `tests/integration/portal-mode-guards.test.ts` | Secondary server-guard bypass tests (`requireAdminApi`, `requireDeliveryApi`, `requireUserApi`, `resolvePortalRoute`) | Task 2 |
| `src/app/manifest.ts` | Dynamic web manifest tailored per `getPortalMode()` | Task 3 |
| `src/app/layout.tsx` | Portal-aware title template & description by `getPortalMode()` | Task 3 |
| `next.config.ts` | Send `worker-src 'none'` in CSP when `PORTAL_MODE=admin` | Task 3 |
| `aws/lib/trade-backend-stack.ts`, `backend/src/api.ts` | Comma-separated multi-origin CORS (`appOrigins` / `NEXT_PUBLIC_APP_URLS`) while staying backwards-compatible with single `appOrigin` / `NEXT_PUBLIC_APP_URL` | Task 4 |
| `scripts/vercel-ignore.mjs` | Vercel Ignored Build Step skipping docs/audit/aws/test-only commits safely via `VERCEL_GIT_PREVIOUS_SHA` | Task 4 |
| `.env.example`, `PROJECT_ARCHITECTURE.md` | Document `PORTAL_MODE`, `NEXT_PUBLIC_APP_URLS`, and updated 3-portal architecture diagram | Task 4 |

---

## Task 1: Pure Portal Boundary Module (`src/backend/lib/portal-mode.ts`)

**Files:**
- Create: `src/backend/lib/portal-mode.ts`
- Test: `tests/unit/portal-mode.test.ts`

- [ ] **Step 1.1: Write failing unit tests in `tests/unit/portal-mode.test.ts`**
  Cover:
  - `getPortalMode()`: unset / empty -> `"all"`, explicit `"marketplace" | "admin" | "delivery" | "all"` (case/whitespace trimmed) -> normalized mode, invalid string (`"superadmin"`, `"foo"`) -> fails closed to `"marketplace"`.
  - `isPortalEnabled(portal, mode)`: `"user"` allowed only in `"all" | "marketplace"`; `"admin"` allowed only in `"all" | "admin"`; `"delivery"` allowed only in `"all" | "delivery"`.
  - `resolvePortalRoute(pathname, mode)`:
    - Marketplace routes (`/login`, `/welcome`, `/display`, `/display/foo`, `/mobiles`, `/product/abc`, `/sell`, `/sell/1/edit`, `/orders`, `/orders/123`, `/rewards`, `/account`, `/api/catalog/search`, `/api/orders`, `/api/orders/123`, `/api/seller/products`, `/api/account/profile`, `/api/auth/accept-welcome`, `/api/auth/portal-pin`): allowed on `all` and `marketplace`; `action: "not_found"` on `admin` and `delivery`.
    - Admin routes (`/admin`, `/admin/login`, `/admin/users/1`, `/api/admin/users`, `/api/openapi.json`): allowed on `all` and `admin`; `action: "not_found"` on `marketplace` and `delivery`.
    - Delivery routes (`/delivery`, `/delivery/login`, `/delivery/orders/1`, `/api/delivery/orders`, `/api/push/subscribe`): allowed on `all` and `delivery`; `action: "not_found"` on `marketplace` and `admin`.
    - Shared public/infra routes (`/privacy`, `/terms`, `/policies/imei`, `/api/health`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/notifications`, `/api/upload`, `/api/upload/presign`, `/api/geocode`, `/api/specs`, `/api/cron/subscriptions`): allowed on all 4 modes.
    - Root `"/"`: `{ action: "allow", portal: "user" }` on `all` and `marketplace`; `{ action: "redirect", target: "/admin", portal: "admin" }` on `admin`; `{ action: "redirect", target: "/delivery", portal: "delivery" }` on `delivery`.
    - Query-less path normalization (trailing slash `/admin/` still resolves as `"admin"` portal).

- [ ] **Step 1.2: Run unit test to confirm failure (module does not exist yet)**
  Command: `npx tsx --test tests/unit/portal-mode.test.ts`
  Expected: FAIL (`Cannot find module ... portal-mode`)

- [ ] **Step 1.3: Implement `src/backend/lib/portal-mode.ts`**
  Export:
  - Types `PortalMode = "all" | "marketplace" | "admin" | "delivery"` and `AppPortal = "user" | "admin" | "delivery"`
  - `PortalRouteDecision`: `{ action: "allow"; portal: AppPortal | "shared" } | { action: "redirect"; target: string; portal: AppPortal } | { action: "not_found"; portal: AppPortal }`
  - `getPortalMode(raw?: string): PortalMode`
  - `isPortalEnabled(portal: AppPortal, mode?: PortalMode): boolean`
  - `resolvePortalRoute(pathname: string, mode?: PortalMode): PortalRouteDecision`
  - `portalNotFoundJsonResponse()` returning Next `NextResponse.json({ error: "Not found" }, { status: 404 })`

- [ ] **Step 1.4: Re-run `npx tsx --test tests/unit/portal-mode.test.ts`**
  Expected: PASS (all subtests green)

---

## Task 2: Dual-Layer Proxy & Server Auth Guard Enforcement

**Files:**
- Modify: `src/proxy.ts`
- Modify: `src/backend/lib/auth.ts`
- Modify: `src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/welcome/page.tsx`, `src/app/admin/login/page.tsx`, `src/app/delivery/login/page.tsx`
- Modify: `src/app/api/auth/login/route.ts`, `src/app/api/notifications/route.ts`, `src/app/api/upload/route.ts`
- Test: `tests/integration/portal-mode-guards.test.ts`

- [ ] **Step 2.1: Write failing integration tests in `tests/integration/portal-mode-guards.test.ts`**
  Test without running server (direct unit/module calls manipulating `process.env.PORTAL_MODE` cleanly with `try/finally` restoration):
  - `requireAdminApi()` with `PORTAL_MODE=marketplace` returns `{ user: null, error }` where `error.status === 404` and body JSON does not contain admin hints.
  - `requireDeliveryApi()` with `PORTAL_MODE=marketplace` returns `error.status === 404`.
  - `requireUserApi()`, `requireActiveUserApi()`, `requireDealerUnlockedApi()` with `PORTAL_MODE=admin` return `error.status === 404`.
  - `requireAdminPage()`, `requireDeliveryPage()`, `requirePageUser()` invoke Next `notFound()` (`digest === "NEXT_HTTP_ERROR_FALLBACK;404"`) when portal is disabled.
  - Calling `proxy(new NextRequest(...))` under `PORTAL_MODE=marketplace`, `admin`, `delivery`, `all`:
    - `marketplace`: `GET /admin/login` -> `404`, `GET /api/admin/users` -> `404` JSON, `GET /api/orders` (anon) -> passes through `proxy` (`200` next) so route returns `401` JSON rather than `307 /login`.
    - `admin`: `GET /` -> `307 /admin/login` (or `next` when cookie present? Let's verify exact cookie redirect: unauthenticated `admin` `/` redirects `/admin` -> `/admin/login` or directly `/admin/login`), `GET /mobiles` -> `404`, `GET /api/orders` -> `404`.
    - `delivery`: `GET /` -> `307 /delivery/login`, `GET /admin` -> `404`, `GET /api/admin/users` -> `404`.

- [ ] **Step 2.2: Run test to verify current code fails**
  Command: `npx tsx --test tests/integration/portal-mode-guards.test.ts`
  Expected: FAIL (guards don't check `PORTAL_MODE` yet, proxy returns `307` / `next` instead of `404`)

- [ ] **Step 2.3: Update `src/proxy.ts`**
  - Update `config.matcher` to cover both pages and `/api/:path*`:
    `"/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"`
  - At the top of `proxy(request)`:
    - Call `resolvePortalRoute(pathname, getPortalMode())`.
    - If `decision.action === "not_found"`: return JSON `{ error: "Not found" }` (`404`) when `pathname.startsWith("/api/")`, else `new NextResponse("Not Found", { status: 404 })`.
    - If `decision.action === "redirect"`: redirect `new URL(decision.target, request.url)`.
    - **Critical `/api/*` rule:** If `pathname.startsWith("/api/")`, return `NextResponse.next()` right after portal boundary enforcement (never redirect `/api/*` to HTML `/login`).
  - Keep existing cookie checks for HTML pages (`/login`, `/admin/login`, `/delivery/login`, `/privacy`, `/terms`, `/policies/*` allowed without session cookie? Note: check existing proxy behavior for `/privacy`/`/terms` — keep login/public paths cleanly handled, don't break unauthenticated legal links if already public or preserve exact current behavior!). Let's check existing `src/proxy.ts` behavior: currently lines 11-17 only skip `/login`, `/admin/login`, `/delivery/login` (plus legal paths if public — let's check `/privacy`, `/terms`, `/policies/*` quickly or keep them public only if no PII, actually privacy/terms/policies should be viewable from login pages!). Wait: adding `/privacy`, `/terms`, `/policies/` bypass in proxy lets users read legal links linked on login forms! Confirm zero regression with `smoke.mjs`.

- [ ] **Step 2.4: Update `src/backend/lib/auth.ts` & entry pages & shared APIs**
  - In `src/backend/lib/auth.ts`:
    - Add exported helper `assertPortalPageEnabled(portal: AppPortal)` calling `notFound()` from `next/navigation` if `!isPortalEnabled(portal)`.
    - Guard `requireUserApi`, `requireActiveUserApi`, `requireDealerUnlockedApi`: check `if (!isPortalEnabled("user")) return { user: null, error: portalNotFoundJsonResponse() }` BEFORE cookie/DB work.
    - Guard `requireAdminApi`, `requireOwnerApi`: check `if (!isPortalEnabled("admin")) return { user: null, error: portalNotFoundJsonResponse() }`.
    - Guard `requireDeliveryApi`: check `if (!isPortalEnabled("delivery")) return { user: null, error: portalNotFoundJsonResponse() }`.
    - Guard `requirePageUser`, `requireActivePageUser`, `requireDealerUnlockedPage`: call `assertPortalPageEnabled("user")` first.
    - Guard `requireAdminPage`: call `assertPortalPageEnabled("admin")` first.
    - Guard `requireDeliveryPage`: call `assertPortalPageEnabled("delivery")` first.
  - Entry pages:
    - `src/app/page.tsx`: check `resolvePortalRoute("/", getPortalMode())` -> if `redirect`, call `redirect(decision.target)`; else proceed with `requireActivePageUser()`.
    - `src/app/login/page.tsx`: `assertPortalPageEnabled("user")` at start.
    - `src/app/welcome/page.tsx`: `assertPortalPageEnabled("user")` at start.
    - `src/app/admin/login/page.tsx`: `assertPortalPageEnabled("admin")` at start.
    - `src/app/delivery/login/page.tsx`: `assertPortalPageEnabled("delivery")` at start.
  - APIs:
    - `src/app/api/auth/login/route.ts`: after parsing `portal` (or default `"user"`), if `!isPortalEnabled(portal)`, return `portalNotFoundJsonResponse()` BEFORE credential check.
    - `src/app/api/notifications/route.ts` & `src/app/api/upload/route.ts`: only call `requireUserApi`/`requireActiveUserApi` when `isPortalEnabled("user")`, and only call `requireDeliveryApi` when `isPortalEnabled("delivery")`, returning `401` properly when the active portal caller is unauthenticated.

- [ ] **Step 2.5: Re-run `tests/integration/portal-mode-guards.test.ts`**
  Expected: PASS

---

## Task 3: Dynamic PWA Manifest, Title Metadata & Admin CSP Isolation

**Files:**
- Create: `src/app/manifest.ts`
- Modify: `src/app/layout.tsx`
- Modify: `next.config.ts`

- [ ] **Step 3.1: Add unit test verifying `manifest()` and CSP builder across all 4 `PORTAL_MODE` values**
  Add tests to `tests/unit/portal-mode.test.ts`:
  - `getPortalMetadata(mode)` returns `{ titleDefault, titleTemplate, description }` with `"TRADe Admin"` for `admin`, `"TRADe Rider"` for `delivery`, `"TRADe - Refurbished Smartphones"` for `all`/`marketplace`.
  - `buildManifestForMode(mode)` sets `start_url` (`"/"` or `"/delivery"`), `display` (`"browser"` on `admin`, `"standalone"` on `delivery`/`marketplace`/`all`), and icon `/brand/trade-icon.jpg`.
  - `buildCspHeader(mode)` includes `worker-src 'none'` on `admin` and allows `worker-src 'self'` on non-admin modes.

- [ ] **Step 3.2: Create `src/app/manifest.ts` & helper in `src/backend/lib/portal-mode.ts`**
  - Mark `src/app/manifest.ts` with `export const dynamic = "force-dynamic";` (or runtime read of `getPortalMode()` — wait: `PORTAL_MODE` is an env var fixed per Vercel project build/deploy, so reading `process.env.PORTAL_MODE` at runtime or build works cleanly, and `force-dynamic` avoids caching `"all"` if env changes without rebuild). Return `MetadataRoute.Manifest` from `buildManifestForMode(getPortalMode())`.
  - Update `src/app/layout.tsx`: convert static `export const metadata` to `export function generateMetadata(): Metadata` (reads `getPortalMetadata(getPortalMode())` while keeping `viewport`, `robots`, fonts, and DOM untouched).

- [ ] **Step 3.3: Update `next.config.ts` headers**
  - Extract clean CSP helper (inline or small local helper in `next.config.ts` or imported? Keep `next.config.ts` self-contained without TS runtime path alias pitfalls in Next config loading — inline `buildContentSecurityPolicy(portalMode)` right in `next.config.ts`, appending `; worker-src 'none'` when `PORTAL_MODE === "admin"`, else `; worker-src 'self'`).
  - Run `npx tsx --test tests/unit/portal-mode.test.ts` and `npx tsc --noEmit`.

---

## Task 4: Multi-Origin AWS CORS, Vercel Ignored Build Step & Docs

**Files:**
- Modify: `aws/lib/trade-backend-stack.ts`
- Modify: `backend/src/api.ts`
- Create: `scripts/vercel-ignore.mjs`
- Modify: `.env.example`
- Modify: `PROJECT_ARCHITECTURE.md`

- [ ] **Step 4.1: Update `aws/lib/trade-backend-stack.ts` & `backend/src/api.ts` for multi-origin CORS**
  - Support comma-separated `appOrigins` CDK context / `NEXT_PUBLIC_APP_URLS` env var (falling back to existing `appOrigin` / `NEXT_PUBLIC_APP_URL` for full backwards compatibility).
  - Parse into deduplicated origin array including `"http://localhost:3000"` when `appOrigins` includes non-localhost origins or empty, used identically by both `mediaBucket` S3 CORS and `httpApi` `corsPreflight`.
  - In `backend/src/api.ts`: support comma-separated `NEXT_PUBLIC_APP_URLS` alongside `NEXT_PUBLIC_APP_URL` inside `getCorsHeaders(origin)` (matching `origin` against the allowed set cleanly).

- [ ] **Step 4.2: Create `scripts/vercel-ignore.mjs`**
  - Reads `VERCEL_GIT_PREVIOUS_SHA` and `VERCEL_GIT_COMMIT_SHA` (`HEAD`).
  - Runs `git diff --name-only <prev> HEAD` with safe fallback (`process.exit(1)` -> proceed with build if diff fails or `VERCEL_GIT_PREVIOUS_SHA` is missing).
  - Ignores build (`process.exit(0)`) ONLY when every changed file matches non-runtime paths: `docs/**`, `audit/**`, `aws/**`, `tests/**`, `*.md`, `.gitignore`, `.github/**`. Otherwise `process.exit(1)` (build proceeds).
  - Add unit test in `tests/unit/portal-mode.test.ts` covering `shouldSkipVercelBuild(changedFiles)` pure helper exported or tested via module.

- [ ] **Step 4.3: Update `.env.example` & `PROJECT_ARCHITECTURE.md`**
  - Add Section 11 in `.env.example` documenting `PORTAL_MODE` (`all | marketplace | admin | delivery`) and `NEXT_PUBLIC_APP_URLS` (comma-separated origins for AWS CORS).
  - Update `PROJECT_ARCHITECTURE.md` with the 3-Portal Split Mermaid flowchart + portal matrix summary (required by project architecture doc rule).

- [ ] **Step 4.4: Verify CDK synth & TypeScript**
  Command: `cd aws; npm run build; npx cdk synth --strict --quiet`
  Expected: Synthesizes cleanly with exit code 0.

---

## Final Verification & Handoff

1. Run static checks: `npx tsc --noEmit` and `npm run lint`.
2. Start local PGlite (`npm run db:local`), run the full test suite (`PORTAL_MODE=all`) including `tests/unit/*.test.ts`, `tests/integration/*.test.ts`, `tests/security/*.test.ts`, `tests/concurrency/*.test.ts`.
3. Boot local Next.js against `127.0.0.1:5432` sequentially under:
   - `PORTAL_MODE=marketplace` -> verify `/admin/login` `404`, `/api/admin/users` `404`, `/delivery` `404`, `/login` `200`, `/api/orders` (anon) `401`.
   - `PORTAL_MODE=admin` -> verify `/` redirects `/admin/login`, `/mobiles` `404`, `/api/orders` `404`, `/admin/login` `200`, `POST /api/auth/login` (`portal:"user"`) `404`.
   - `PORTAL_MODE=delivery` -> verify `/` redirects `/delivery/login`, `/admin` `404`, `/api/admin/users` `404`, `/delivery/login` `200`, `/api/notifications` (anon) `401`.
   - `PORTAL_MODE=all` -> run `scripts/smoke.mjs` against `http://127.0.0.1:3000`.
4. Commit spec, plan, and implementation to `audit/pre-launch`, push `origin/audit/pre-launch`, and re-index `codebase-memory`.
