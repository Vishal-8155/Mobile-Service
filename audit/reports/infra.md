# Infrastructure & Reliability Audit — TRADe (`vericell-platform`)

**Auditor:** `infra-reliability-auditor` (Senior SRE)  
**Date:** 2026-12-10  
**Scope:** H-33 (with `order-money`), H-40, H-42, H-43, H-44, plus deploy safety on H-41.  
**External Facts Re-verified (2026-12-10):**
- **F1 (Vercel):** Hobby ($0) is strictly personal/non-commercial; commercial use requires Pro ($20/mo base + usage) or Enterprise. Default Function request/response body cap is **4.5 MB** (`413 FUNCTION_PAYLOAD_TOO_LARGE`); 20 MiB opt-in beta requires Fluid Compute + 4 GB memory. ([vercel.com](https://vercel.com/docs/limits/fair-use-guidelines), [vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE](https://vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE))
- **F2/F3 (Supabase):** Free ($0) projects **auto-pause after 7 days** of low activity, have **500 MB DB**, **1 GB Storage**, **5 GB Egress**, and **no automated backups**. Pro ($25/mo org + usage, includes $10 compute credit) never pauses, includes **8 GB DB**, **100 GB Storage**, **250 GB Egress**, and **daily backups (7-day retention)**; PITR is an add-on. ([supabase.com](https://supabase.com/docs/guides/platform/pausing-projects))
- **Cloudflare Workers:** Free ($0) allows 5 Cron Triggers, 100k req/day, **10 ms CPU time**, **no built-in retries**, and **no native failure alerts**. Paid ($5/mo) raises CPU & request limits. ([developers.cloudflare.com](https://developers.cloudflare.com/workers/configuration/cron-triggers/))

---

## 1. Readiness Scorecard (0–5)

| Area | Score | Evidence & Rationale |
|---|---:|---|
| **Plans & Commercial Terms (H-40)** | **1 / 5** | `cloudflare/keepalive/cloudflare.config.ts:9` + `PROJECT_ARCHITECTURE.md:27` ("prevent cold/paused state") indicate Supabase Free + likely Vercel Hobby. Commercial launch violates Vercel ToS and risks 7-day DB pause + zero backups. |
| **Environments & Isolation (H-42)** | **1 / 5** | `.env.example:23,25` hardcodes a real Supabase URL (`npypunseftqpcgfxuoxk.supabase.co`); `.env.example:50` has a personal Gmail. `scripts/ensure-db.mjs:5` runs on `process.env.VERCEL` (both Preview and Production). No staging/preview isolation documented. |
| **CI/CD & Deploy Safety (H-41)** | **1 / 5** | `.github/workflows/ci.yml` only runs `npm run lint` and `cloudflare/keepalive` build. No `tsc --noEmit`, no `next build`, no tests, no secret scan, no `npm audit`. `prisma/migrations/` does not exist; `ensure-db.mjs` runs `prisma db push` on every Vercel build. |
| **Regions & Latency (H-43)** | **3 / 5** | **GOOD:** `vercel.json:4` pins `"regions": ["bom1"]` (Mumbai), matching Supabase `ap-south-1`, and `.env.example:9-10` configures Transaction Pooler (`:6543?pgbouncer=true&connection_limit=5`) + `DIRECT_URL` (`:5432`). **GAP:** `/api/upload` caps at 5 MB (exceeds Vercel 4.5 MB cap); rate-limiter is in-memory `Map`; no `maxDuration` tuning. |
| **Scheduled Jobs & Async (H-33)** | **2 / 5** | **GOOD:** `src/backend/lib/subscription.ts:7-25` computes expiry at read-time (`isSubscriptionActive`), so auth/login does not depend on the 12h cron. **GAP:** Worker silently no-ops if `CRON_SECRET` is empty (`cloudflare/keepalive/src/index.ts:19`), config still has placeholder URL, no heartbeat/dead-man switch, no retries/alerts, no async queue for future WhatsApp/Email/Razorpay. |
| **Observability (H-44)** | **0 / 5** | Zero error tracking (no Sentry), zero structured logging (only `console.error`), no request IDs, no uptime monitor or synthetic flow, no status page, no business alerts (stuck orders, unsettled COD, OTP spikes). `/api/health` only runs `SELECT 1`. |
| **Backups & DR** | **0 / 5** | No backup scripts, no RPO/RTO, no restore drill, no off-platform backup, no Storage bucket replication. Supabase Free provides 0 backups. |
| **Secrets & Access** | **1 / 5** | `AUTH_SECRET` fails closed in prod (`src/backend/lib/auth.ts:72-77`), and `CRON_SECRET` uses `timingSafeEqual` (`src/app/api/cron/subscriptions/route.ts:19`). However, `.env.example` leaks a real Supabase ref & personal email, no secret scanning in CI, no MFA/hardware-key or bus-factor ≥ 2 policy. |
| **Edge, DNS & Email** | **2 / 5** | **GOOD:** `next.config.ts:14-29` sets `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`. **GAP:** Missing HSTS, CSP, `security.txt`, custom domain, SPF/DKIM/DMARC (`SMTP_FROM` uses `@gmail.com`), and Cloudflare WAF/rate-limit rules. |

---

## 2. Findings

### F-INFRA-001 — Free-tier hosting & keepalive hack violate commercial ToS and lack backups/SLA
Severity: P0 · Type: Ops gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-40 → CONFIRMED  
Evidence: `cloudflare/keepalive/cloudflare.config.ts:9` (`schedule: "0 */12 * * *"`), `PROJECT_ARCHITECTURE.md:27` (`"pings /api/health to prevent cold/paused state"`), Vercel Fair Use Guidelines (F1, retrieved 2026-12-10), Supabase Pausing Docs (F3, retrieved 2026-12-10).  
Impact: Vercel Hobby is non-commercial only (account suspension risk for a paid B2B marketplace). Supabase Free auto-pauses after 7 days of low activity, caps DB at 500 MB and Storage at 1 GB, and provides **zero automated backups** — risking total data loss and unannounced downtime.  
Fix (concept): Upgrade Vercel to **Pro** ($20/mo+) and Supabase to **Pro** ($25/mo+) before any paid dealer onboarding; delete the keepalive ping purpose and replace with a real uptime monitor.  
Verify by: Confirm billing receipts/org plans in Vercel and Supabase dashboards; confirm Supabase automated daily backups are active.

### F-INFRA-002 — Preview deployments can mutate Production DB; missing env vars fail open or break uploads
Severity: P0 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-42 → CONFIRMED  
Evidence: `scripts/ensure-db.mjs:5` (`if (!process.env.VERCEL && !process.env.RUN_DB_SYNC) return;`), `.env.example:23,25` (`https://npypunseftqpcgfxuoxk.supabase.co`), `.env.example:50` (`subhamhirani001@gmail.com`), `src/backend/lib/turnstile.ts:5-8`, `src/app/api/upload/route.ts:81-104`, `src/app/api/admin/clean-inventory/route.ts:10`.  
Impact: Any Vercel Preview/PR deploy runs `ensure-db.mjs` (`prisma db push`) if `VERCEL=1`; if Preview shares Production `DATABASE_URL`, a feature branch can alter/break Production schema. Additionally, missing `TURNSTILE_SECRET_KEY` silently disables bot protection (`ok: true, skipped: true`), missing `SUPABASE_SERVICE_ROLE_KEY` falls back to writing uploads to ephemeral/read-only local disk on Vercel, and `/api/admin/clean-inventory` has no `VERCEL_ENV` guard.  
Failure/exploit path:
1. Developer opens a PR with a schema change; Vercel builds a Preview deployment.
2. `npm run build` executes `scripts/ensure-db.mjs` (`process.env.VERCEL` is truthy).
3. If Preview env vars inherit Prod `DATABASE_URL`, `prisma db push` mutates the live Production database before PR review or merge.  
Fix (concept): Isolate separate Supabase projects and buckets for `dev`, `preview/staging`, and `production`; gate `ensure-db.mjs` strictly to explicit migration workflows (not `next build`); fail closed in `turnstile.ts` and `upload/route.ts` when `NODE_ENV === "production"`; disable `clean-inventory` when `VERCEL_ENV === "production"`.  
Verify by: Check Vercel Environment Variables scoping (Production vs Preview); confirm Preview deploy fails or targets staging DB, and `verifyTurnstileToken` returns `{ ok: false }` in prod when key is unset.

### F-INFRA-003 — `ensure-db.mjs` runs `prisma db push` on every Vercel build with zero versioned migrations
Severity: P0 · Type: Design gap · Confidence: High · Pilot-OK: N  
Hypothesis: H-41 → CONFIRMED (with database auditor)  
Evidence: `package.json:7` (`"build": "prisma generate && node scripts/ensure-db.mjs && next build"`), `scripts/ensure-db.mjs:17` (`npx prisma db push --skip-generate`), `prisma/` directory listing (no `migrations/` folder exists).  
Impact: `prisma db push` is non-reversible, has no migration history, and can drop columns/tables or fail mid-deploy leaving Production in a half-migrated state. Raw SQL fallback (`scripts/ensure-db.mjs:33-56`) only covers a hardcoded historical subset of columns.  
Fix (concept): Adopt `prisma migrate deploy` with versioned `prisma/migrations/` committed to Git; run migrations as a controlled pre-deploy step (after backup) rather than inside `next build`.  
Verify by: `prisma/migrations/` exists; `package.json` `build` script only runs `prisma generate && next build`; CI runs `prisma migrate diff` / dry-run check.

### F-INFRA-004 — `/api/upload` 5 MB limit exceeds Vercel's 4.5 MB Serverless payload cap
Severity: P1 · Type: Bug · Confidence: High · Pilot-OK: N  
Hypothesis: H-19 / H-43 → CONFIRMED  
Evidence: `src/app/api/upload/route.ts:12` (`const MAX_BYTES = 5 * 1024 * 1024;`), Vercel Function Payload Docs (F2, retrieved 2026-12-10).  
Impact: Modern Android phone photos (often 4.5–12 MB) uploaded by dealers or riders hit Vercel's hard 4.5 MB edge cap and fail with `413 FUNCTION_PAYLOAD_TOO_LARGE` before `/api/upload` even executes, blocking listings, KYC, and delivery return proof.  
Fix (concept): Switch to client-side image compression + direct upload to Supabase Storage via short-lived server-issued signed upload URLs (or set `MAX_BYTES <= 4 * 1024 * 1024` as an immediate stopgap with client resize).  
Verify by: Upload a 6 MB JPEG on a mobile device in Preview; confirm direct-to-storage upload succeeds without `413`.

### F-INFRA-005 — Zero observability: no error tracking, structured logs, uptime monitor, or business alerts
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: Y (only with manual founder monitoring)  
Hypothesis: H-44 → CONFIRMED  
Evidence: `package.json` (no `@sentry/nextjs`, `pino`, or `winston`), `src/app/api/health/route.ts:6-20` (only runs `SELECT 1`), `src/` search (only `console.error`/`console.warn`).  
Impact: Silent failures in checkout, OTP verification, uploads, or cron go unnoticed until dealers/riders call. No correlation IDs to trace 2 a.m. incidents; no alerts for stuck orders, unsettled rider COD > 24h, or OTP/signup spikes.  
Fix (concept): Add Sentry (client + server), structured JSON logging with request IDs and PII/OTP redaction, external uptime monitor on `/api/health` + 1 synthetic login/catalog check, and WhatsApp/Telegram/email alert routing.  
Verify by: Trigger a test error and verify Sentry alert + structured log with `requestId` and redacted PII; pause test DB and confirm uptime alert fires within 2 min.

### F-INFRA-006 — CI/CD pipeline skips typecheck, Next.js build, tests, secret scan, and dependency audit
Severity: P1 · Type: Missing capability · Confidence: High · Pilot-OK: Y  
Evidence: `.github/workflows/ci.yml:10-23` (runs only `npm run lint` and `cloudflare/keepalive` build), `package.json:5-16` (no `test` or `typecheck` script), `cloudflare/keepalive/test/index.test.ts:4-8` (unrun scaffold `"Hello World!"` test).  
Impact: Type errors, broken `next build`, regressions in OTP/money logic, vulnerable dependencies, or accidentally committed secrets merge straight to `main` and deploy to Production.  
Fix (concept): Expand `.github/workflows/ci.yml` to run `npm ci`, `npx tsc --noEmit`, `npm run build` (without DB sync), unit/integration tests, `npm audit --audit-level=high`, and `gitleaks`. Enable GitHub branch protection on `main`.  
Verify by: Open a test PR with a deliberate TS error and confirm CI blocks merge.

### F-INFRA-007 — Cron Worker silently skips on missing secret, has placeholder config, and lacks dead-man switch
Severity: P2 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Hypothesis: H-33 → PARTIAL (read-time expiry check *is* implemented in `src/backend/lib/subscription.ts:7-25` and enforced in `auth.ts:241,277` and `login/route.ts:120`, refuting the 12h access-leak risk)  
Evidence: `cloudflare/keepalive/src/index.ts:19` (`if (!secret) return;`), `cloudflare/keepalive/cloudflare.config.ts:11-12` (`APP_BASE_URL: "https://your-app.vercel.app"`, `CRON_SECRET: ""`), Cloudflare Cron Docs (no built-in retries/alerts on Free).  
Impact: If `CRON_SECRET` is unset in Cloudflare, `runSubscriptionCron` silently returns success without expiring `Subscription.status` or creating `Subscription Expired` notifications. No alert fires if the cron stops running.  
Fix (concept): Throw an error in the Worker if `CRON_SECRET` is missing; store `CRON_SECRET` via `wrangler secret put`; record cron runs in a `CronRun` table or ping a dead-man switch (e.g., Healthchecks.io / Better Stack heartbeat); add a queue (QStash/CF Queues) before enabling WhatsApp/Email/Razorpay.  
Verify by: Invoke Worker `scheduled()` with missing `CRON_SECRET` and confirm it throws; verify heartbeat ping on success.

### F-INFRA-008 — In-memory rate limiter resets on serverless cold starts and is not shared across instances
Severity: P1 · Type: Design gap · Confidence: High · Pilot-OK: Y  
Hypothesis: H-12 → CONFIRMED (infra/serverless aspect; coordinate with `appsec`)  
Evidence: `src/backend/lib/rate-limit.ts:1` (`const buckets = new Map<string, { count: number; resetAt: number }>();`).  
Impact: On Vercel Serverless, concurrent requests hit separate function instances with separate `Map`s, allowing attackers to bypass login/OTP/Portal-PIN rate limits.  
Fix (concept): Back `checkRateLimit` with Upstash Redis (REST-based, serverless-native, Mumbai/Singapore region) or Cloudflare WAF rate-limiting rules at the edge.  
Verify by: Send `limit + 1` concurrent requests across cold-started functions and confirm `429` is enforced globally.

### F-INFRA-009 — Missing edge/email hygiene: no HSTS, CSP, `security.txt`, or custom sending domain (SPF/DKIM/DMARC)
Severity: P2 · Type: Missing capability · Confidence: High · Pilot-OK: Y  
Evidence: `next.config.ts:14-29` (no `Strict-Transport-Security` or `Content-Security-Policy`), `public/.well-known/` absent, `.env.example:50` (`SMTP_FROM="TRADe Support <subhamhirani001@gmail.com>"`).  
Impact: Sending transactional/OTP emails from `@gmail.com` via external SMTP fails SPF/DMARC and lands in spam or is rejected. Missing HSTS/CSP weakens browser transport and XSS defenses.  
Fix (concept): Register a dedicated sending subdomain (e.g. `mail.<domain>`) with SPF, DKIM, and DMARC (`p=quarantine`→`reject`), add `Strict-Transport-Security` and `Content-Security-Policy` headers in `next.config.ts`, and publish `public/.well-known/security.txt` with `security@` and `grievance@` contacts.  
Verify by: Check `curl -I` for HSTS/CSP, `/.well-known/security.txt` returns `200`, and mail-tester/DMARC check passes.

### Verified GOOD (do not "fix" unnecessarily)
- **Region & Pooler alignment (`vercel.json:4`, `.env.example:9-10`, `prisma/schema.prisma:8`):** Vercel functions are pinned to `bom1` (Mumbai) matching Supabase `ap-south-1`, with Transaction Pooler (`:6543?pgbouncer=true&connection_limit=5`) for runtime and `DIRECT_URL` (`:5432`) for schema operations.
- **Read-time subscription enforcement (`src/backend/lib/subscription.ts:7-25`):** `isSubscriptionActive` and `effectiveSubscriptionStatus` check `now < expiryDate` at read-time, preventing stale access if the 12h cron is delayed.
- **Cron auth (`src/app/api/cron/subscriptions/route.ts:7-20`):** Uses `crypto.timingSafeEqual` and fails closed (`503`) if `CRON_SECRET` is unconfigured.

---

## 3. Human-Must-Confirm Checklist

- [ ] **Vercel Plan:** Confirm Production is on **Vercel Pro** ($20/mo+) — Hobby is non-commercial only (F1).
- [ ] **Supabase Plan:** Confirm Production is on **Supabase Pro** ($25/mo+) — no 7-day auto-pause, 7-day daily backups enabled (F3). Consider **PITR** add-on once daily GMV justifies it.
- [ ] **Cloudflare Account & Plan:** Confirm who owns the Cloudflare account running `vericell-keepalive`, whether domain DNS is proxied through Cloudflare, and whether Workers Free limits (10 ms CPU, no retries) are acceptable.
- [ ] **Environment Separation:** Confirm separate Supabase projects + Storage buckets + Turnstile keys exist for `dev`, `preview/staging`, and `production`.
- [ ] **Secrets & MFA (Bus-Factor ≥ 2):** Confirm hardware key / TOTP MFA is enabled on **Vercel, Supabase, Cloudflare, GitHub, Domain Registrar, Email, and Razorpay**, with recovery codes stored securely by **at least 2 founders**. No shared logins.
- [ ] **Offboarding & Rotation:** Confirm `.env.example` personal Gmail (`subhamhirani001@gmail.com`) and hardcoded Supabase project ref (`npypunseftqpcgfxuoxk`) are scrubbed and rotated if that project is used for Production.
- [ ] **Backups & RPO/RTO:** Define acceptable RPO (e.g. 24h daily backup vs 5-min PITR) and RTO (< 1h), and schedule a **monthly restore drill** + off-platform encrypted `pg_dump` + Storage sync.

---

## 4. Cost & Quotas Model (Monthly USD Estimates)

Assumptions: ~5 phone photos/listing (~1.5 MB each after compression, ~7.5 MB/listing) + KYC/selfies/returns; average 3–5 orders/active dealer/month; `next.config.ts:7` currently has `images: { unoptimized: true }`, which serves raw images directly from Supabase Storage (high egress).

| Scale | Active Dealers | Orders / mo | Est. New Storage / mo | Est. Image Egress / mo | Vercel Pro | Supabase Pro | Cloudflare + Redis/Sentry | **Est. Total / mo** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Pilot / Early** | **100** | ~400 | ~3–5 GB | ~30–60 GB | $20 (1 seat) | $25 (incl. 100 GB storage, 250 GB egress) | $0–$5 (CF Free/Paid + Upstash/Sentry Free) | **~$45–$55** |
| **Growth** | **1,000** | ~4,000 | ~25–40 GB | ~300–500 GB | $20–$40 (bandwidth/compute overage possible) | $25 + ~$5–$25 egress overage ($0.09/GB > 250 GB) | ~$10–$35 (Upstash PayG + Sentry Team) | **~$65–$125** |
| **Scale** | **5,000** | ~20,000 | ~120–200 GB | ~1.5–2.5 TB | $40–$100+ (seats + bandwidth/function invocations) | $25 + ~$15–$50 storage + ~$110–$200 egress + PITR ($100) | ~$35–$80 (CF Paid + Redis + Sentry) | **~$325–$550+** |

**First Quota Hit & Cost Cliff:**
1. **On Free Tier (Immediate Cliff):** **1 GB Supabase Storage** and **5 GB Egress** will be exhausted within days of onboarding 20–50 dealers, followed by **500 MB DB** and **7-day inactivity pause**.
2. **On Pro Tier (~500–1,000 Dealers):** **Supabase Egress (250 GB/mo included, then $0.09/GB)** is the first major cost cliff because `images: { unoptimized: true }` serves full-resolution images without CDN caching or resizing. Putting **Cloudflare R2 ($0 egress)** or Cloudflare Image Resizing / CDN caching in front of public catalog images eliminates ~80–90% of egress cost at 1,000–5,000 dealers.

---

## 5. Runbook Drafts (`audit/reports/runbooks/`)

1. [site-down.md](file:///e:/Mobile-Service/audit/reports/runbooks/site-down.md) — Site down / 5xx triage & vendor status checks
2. [db-unavailable-or-paused.md](file:///e:/Mobile-Service/audit/reports/runbooks/db-unavailable-or-paused.md) — DB paused, pooler exhaustion, disk full
3. [bad-deploy-rollback.md](file:///e:/Mobile-Service/audit/reports/runbooks/bad-deploy-rollback.md) — Instant Vercel/Cloudflare rollback & `ensure-db.mjs` schema check
4. [key-secret-rotation.md](file:///e:/Mobile-Service/audit/reports/runbooks/key-secret-rotation.md) — Rotating `AUTH_SECRET`, `CRON_SECRET`, Supabase, Turnstile, Razorpay
5. [suspected-account-takeover.md](file:///e:/Mobile-Service/audit/reports/runbooks/suspected-account-takeover.md) — Session invalidation (`tokenVersion` / `AUTH_SECRET`) & blast-radius audit
6. [data-breach.md](file:///e:/Mobile-Service/audit/reports/runbooks/data-breach.md) — Containment, evidence preservation & DPDP 72-hour reporting workflow
7. [worker-cron-failure.md](file:///e:/Mobile-Service/audit/reports/runbooks/worker-cron-failure.md) — Diagnosing `vericell-keepalive` & safe manual cron catch-up
8. [storage-outage.md](file:///e:/Mobile-Service/audit/reports/runbooks/storage-outage.md) — `413` payload cap, missing service key, Supabase Storage quota/outage
9. [mass-otp-failure.md](file:///e:/Mobile-Service/audit/reports/runbooks/mass-otp-failure.md) — Unblocking physical pickups/handovers during OTP or provider failure
10. [restore-from-backup.md](file:///e:/Mobile-Service/audit/reports/runbooks/restore-from-backup.md) — Supabase PITR / daily backup & `pg_restore` procedure
