# TRADe — Board-Level Launch Readiness Assessment

> **Status Update (`2026-12-11` on `audit/pre-launch`):** The historical baseline audit below (`2026-12-10`) flagged 24 tickets prior to remediation. Since then:
> - **Implemented & Verified on `audit/pre-launch`:** Waves 0–3 security/compliance fixes (reversible `passwordEnc`/`portalPinEnc` removed, `trade_dealer_unlocked` enforced, private uploads + presigned URLs, 15-digit Luhn IMEI + 4-point pickup checklist, Web Push VAPID, atomic order/OTP guards, `paymentStatus = COLLECTED`, double-entry ledger, Turnstile fail-closed, migrations `0001`–`0009`, SQL catalog/admin aggregates, responsive portal UI).
> - **AWS Hybrid Backend Deployed (`ap-southeast-2`, Account `872738227504`):** Live HTTP API Gateway + `arm64` Lambdas (`/api/health`, `/api/catalog/search`, `/api/upload/*`, EXIF stripper, EventBridge 12h scheduler) + encrypted S3 bucket. CloudFront (`-c enableCdn=true`) awaits AWS Support verification.
> - **Verification (`2026-12-11`):** `tsc --noEmit` (`0`), `npm run lint` (`0` errors), `smoke.mjs` (`6/6`), test suite (`47` checks: `23` pass, `0` fail, `24` baseline `@known-bug` markers with `QA_ALLOW_KNOWN_BUGS=1`), Playwright navigation + `78`-check visual audit, and live AWS `/api/health` (`200`) + direct S3 PUT → EXIF strip → GET (`200`).
> - **Still Blocking Commercial Go-Live (`main` untouched):** Non-code items in [HUMAN_ONLY_CHECKLIST.md](file:///e:/Mobile-Service/audit/HUMAN_ONLY_CHECKLIST.md) (Vercel/Supabase Pro plans, CA/lawyer sign-offs, DoT CEIR/ICDR access, CloudFront unlock, Vercel env wiring, `prisma migrate deploy` on Supabase, and merging `audit/pre-launch` → `main`).

**Baseline Verdict (`2026-12-10` pre-fix snapshot): NO-GO** (Cannot launch even a capped pilot today.)  
**Date:** 2026-12-10 · **Audited Repo:** `e:\Mobile-Service` · **Lowest Domain Score:** `0 / 5` (Observability & Backups/DR)  
**Finding Totals (10 technical reports + Regulatory):** **26 P0**, **50 P1**, **25 P2**, **3 P3** raw findings (deduplicated into **24 executable tickets** across Waves 0–3 in [FIX_BACKLOG.md](file:///e:/Mobile-Service/audit/FIX_BACKLOG.md)).

---

## 1. Executive Truth

TRADe cannot safely process a single paid transaction or onboard real dealers/riders in its current state:
1. **Guaranteed Cash Loss:** The active Monthly Offer (`src/backend/lib/promo.ts:3-5`, `format.ts:12-31`) deducts ₹1,000 from `buyerTotal` without deducting from `sellerPayout`, losing **-₹526 cash per order** before rider/return/GST costs (~36.2% of calendar days). `AdminReportsPage` (`src/app/admin/reports/page.tsx:30-84`) counts uncompleted orders, ignores promo losses, and doubles `deliveryFee` in UI.
2. **Account Takeover & KYC Breach:** `User.passwordEnc` and `User.portalPinEnc` store reversible ciphertexts decrypted in Admin APIs/pages (`src/app/api/admin/users/route.ts:272`). Supabase `trade-uploads` is `public: true` (`src/backend/lib/integrations.ts:32`) and local `/api/upload/[...path]` serves KYC IDs without auth. Display mode (`trade_dealer_unlocked`) is never checked server-side, leaking wholesale prices on `/api/catalog/search` and `/display/[slug]`.
3. **Broken Money & Custody Loop:** Rider handover (`src/app/api/delivery/orders/[id]/verify/route.ts:283-298`) marks `status: "COMPLETED"` **without setting `paymentStatus: "COLLECTED"`**. Zero rider COD cash-custody ledger, zero seller payout hold/clawback, and returns strand at `PICKED_UP`.
4. **Illegal / High-Risk Compliance Gaps:** Zero IMEI capture or DoT blacklist check (mandatory since 22 Oct 2025 under *Telecom Cyber Security Amendment Rules, 2025*), zero COD cap against the ₹2,00,000/day cash penalty (*Income-tax Act, 2025 s.186*), and `/login` cites non-existent `/privacy` and `/terms` pages.
5. **Fragile Hosting & Zero Ops Visibility:** `npm run build` runs `prisma db push` (`scripts/ensure-db.mjs`), `/api/admin/clean-inventory` ships in prod, hosting relies on Free-tier keepalive patterns (auto-pause + 0 backups), and there is **zero** error tracking, alerting, or restore capability.

---

## 2. Domain Readiness Scorecard (0–5)

| Domain | Score | Lowest Sub-Area | Key Evidence |
|---|---:|---|---|
| **Observability & Backups/DR** | **0 / 5** | Sentry, alerts, backups, PITR all absent | `infra.md` (`H-44`, `F-INFRA-001`, `F-DB-003`) |
| **Application Security** | **1 / 5** | Reversible passwords/PINs, Display bypass, public KYC | `appsec.md` (`F-APPSEC-001`..`003`) |
| **Database & Migrations** | **1 / 5** | `prisma db push` on build, no RLS, no PITR | `database.md` (`F-DB-001`..`003`, `F-DB-007`) |
| **Orders, Money & Ledger** | **1 / 5** | -₹526 promo loss, `paymentStatus` bug, stranded returns | `order-money.md` (`F-OM-001`..`006`) |
| **Trust & Safety** | **1 / 5** | No IMEI/blacklist/lock checks, wash-trade loop | `trust-safety.md` (`F-TS-001`..`003`) |
| **Privacy & Legal/Tax** | **1 / 5** | Public KYC, blank `/welcome` consent, no GST/TCS/s.186 cap | `privacy.md` (`F-PRIV-001`..`003`), `regulatory.md` |
| **Infrastructure & Deploys** | **1 / 5** | Free-tier ToS/pause risk, preview-to-prod DB mutation | `infra.md` (`F-INFRA-001`..`003`) |
| **Delivery Ops & Rider UX** | **1 / 5** | Hidden returns tab, no alerts, no device inspection | `delivery-ops.md` (`F-OPS-001`..`004`) |
| **Unit Economics** | **1 / 5** | Negative CM (-₹280/order blended) with promo live | `economics.md` (`F-ECON-001`, `unit_economics.csv`) |
| **Frontend, UX & A11y** | **2 / 5** | Missing `error.tsx`, Display price leak, WCAG A/AA fails | `frontend-ux.md` (`F-UX-001`..`006`) |
| **Performance & Scalability** | **2 / 5** | 4.5 MB upload 413, 8s polling, unindexed `ILIKE` | `performance.md` (`F-PERF-001`..`005`) |

*Verified GOOD controls (preserve, do not break):* `bom1` Mumbai Vercel region (`vercel.json:4`), server-side buyer-details lock until pickup (`delivery/page.tsx:71-88`), counterparty masking on `/orders/[id]` (`orders/[id]/page.tsx:219-256`), read-time subscription expiry (`subscription.ts:7-25`), `timingSafeEqual` on `CRON_SECRET`, `bcrypt` cost-12 + `HS256` JWT pinning, and `next/dynamic` Leaflet loading.

---

## 3. Pilot Gate vs. Public-Launch Gate

### Gate A — Capped Pilot (1 City, 15–30 Vetted Dealers, 2–5 Riders, ≤₹25k Device Cap)
Requires **Wave 0 + Wave 1 (`T-001` through `T-014`)** + human sign-offs in [DECISIONS_NEEDED.md](file:///e:/Mobile-Service/audit/DECISIONS_NEEDED.md):
- **Infra/Security (`T-001`, `T-002`, `T-003`, `T-005`, `T-006`, `T-007`, `T-013`):** Vercel Pro + Supabase Pro (PITR/daily backups), versioned `prisma/migrations/`, `/api/admin/clean-inventory` blocked in prod, `passwordEnc`/`portalPinEnc` dropped, `trade_dealer_unlocked` enforced server-side, private KYC bucket with signed URLs + client resize (<4.5 MB), atomic OTP caps, shared Redis rate limiter, Postgres RLS enabled.
- **Money & State Machine (`T-004`, `T-008`, `T-009`, `T-010`):** Monthly Offer `-₹526` promo disabled/fixed, `paymentStatus = "COLLECTED"` set on rider handover, rider COD cash-custody ledger + cap, atomic `updateMany` state transitions, `BIGINT` paise double-entry ledger, seller 7-day payout hold, Return `PICKED_UP -> COMPLETED` + refund/clawback, Rider `Returns` tab surfaced, `AdminReportsPage` fixed.
- **Compliance & Trust (`T-011`, `T-012`, `T-014`):** IMEI + `*#06#` capture + DoT/CEIR check (manual portal check + receipt upload OK for <20 orders/day pilot) + 4-point lock check + pickup photo; `/privacy`, `/terms`, unbundled DPDP consent + `consent_logs`; CA-approved COD cap (<₹1,95,000/buyer/IST day) & GST/TCS s.52 registration; Razorpay kept **OFF**; rewards wash-trading blocked.

### Gate B — Public Launch (Unbounded Dealers, Online Payments, Multi-City)
Requires **Gate A + Wave 2 (`T-015` through `T-020`)**:
- Admin TOTP/passkey MFA + granular roles + `AdminAuditLog` (`T-015`).
- Sentry + structured logging + uptime/cron dead-man switch + full CI gates (`T-016`).
- Rider Web Push (VAPID) + WhatsApp/TRAI-DLT SMS OTPs + `/admin/ops` SLA board (`T-017`).
- Automated DoT ICDR/CEIR IMEI API, RBI-authorised PA split-settlement (Razorpay Route) if online enabled, automated GST tax invoices + GSTR-8 export, Rule 48 rider roster export, DPDP export/erasure/retention cron (`T-018`).
- SQL `GROUP BY` catalog summary, `pg_trgm` GIN indexes, 400px thumbnails (`T-019`).
- `error.tsx`/`not-found.tsx`/offline banner, 3-step `/sell` wizard, WCAG keyboard/ARIA fixes, `data-testid` hooks, and 30/30 Manual UAT + strict CI green (`T-020`, `qa-plan.md`).

---

## 4. Top 10 Launch Risks

| # | Risk | Severity | Findings / Tickets |
|---|---|---|---|
| 1 | **-₹526/order cash loss & wash-trading** via Monthly Offer + 100-buy Tablet | P0 | `F-OM-001`, `F-TS-002`, `F-ECON-001` → `T-004`, `T-014` |
| 2 | **Reversible plaintext passwords/PINs** exposed in DB & Admin APIs | P0 | `F-APPSEC-001`, `F-PRIV-002` → `T-003` |
| 3 | **Public KYC/ID bucket** (`public: true`) & unauthenticated `/api/upload/[...path]` | P0 | `F-APPSEC-003`, `F-PRIV-001` → `T-006` |
| 4 | **Display-mode Portal PIN bypass** exposing wholesale prices & dealer actions | P0 | `F-APPSEC-002`, `F-UX-001` → `T-005` |
| 5 | **No IMEI capture / DoT blacklist check / lock checks** (criminal & stolen-goods liability) | P0 | `F-TS-001`, `F-TS-003`, `F-OPS-003` → `T-011` |
| 6 | **Rider COD handover omits `paymentStatus = "COLLECTED"`**; zero cash-custody ledger | P0 | `F-OM-003`, `F-OPS-001` → `T-009` |
| 7 | **Zero seller payout hold/clawback & stranded `PICKED_UP` returns** | P0 | `F-OM-004`, `F-OM-005`, `F-TS-004` → `T-010` |
| 8 | **Non-atomic state transitions** (cancel-vs-pickup race, double OTP, illegal admin cancel) | P0 | `F-OM-006`, `F-DB-004`, `F-APPSEC-007` → `T-007`, `T-008` |
| 9 | **`prisma db push` on every build + `/api/admin/clean-inventory` + Free-tier DB pause** | P0 | `F-DB-001`..`003`, `F-INFRA-001`..`003` → `T-001`, `T-002` |
| 10 | **GST/TCS s.52, Income-tax s.186 (₹2L cash cap), & missing DPDP legal docs** | P0 | `F-OM-010`, `F-PRIV-003`, `regulatory.md` → `T-012`, `T-018` |

---

## 5. 30 / 60 / 90-Day Plan

- **Days 1–30 (Stop Bleeding & Pilot Gate):** Execute Wave 0 (`T-001`..`T-004`) in Week 1; obtain Counsel/CA sign-offs (`DECISIONS_NEEDED.md`); execute Wave 1 (`T-005`..`T-014`); run 30-scenario Manual UAT (`qa-plan.md` §7) and strict QA suite. Launch **capped 1-city pilot** (15–30 dealers, 2–5 riders, ≤₹25k device cap, COD-only) only after Gate A is 100% green.
- **Days 31–60 (Public Launch Hardening):** Execute Wave 2 (`T-015`..`T-020`): Admin MFA + audit log, Sentry + uptime + CI gates, Web Push + DLT SMS/WhatsApp, automated CEIR API + GST/TCS invoicing + Razorpay Route split-settlement, SQL catalog/index optimization, and UX/WCAG polish. Reconcile pilot unit economics (`unit_economics.csv`: target ≥ +₹150/order CM, <5% returns, ₹0 cash variance).
- **Days 61–90 (Scale & Localization):** Execute Wave 3 (`T-021`..`T-024`): CSP/HSTS, Hindi + launch-state localization (`next-intl`), privacy-safe funnel analytics, PWA offline rider shell, and second-city expansion once City 1 hits ≥15 undisputed orders/day and >60% Month-2 dealer retention.

---

## 6. What This Audit Did NOT Verify

- **Live Production Environment:** No production `.env` secrets, Vercel Dashboard settings, `X-Forwarded-For` edge stripping, or live Supabase PostgREST RLS policies were inspected (G2).
- **Runtime Load & Browser Metrics:** Live Lighthouse Core Web Vitals (`LCP`, `INP`, `CLS`), 50k-row `EXPLAIN ANALYZE`, and live `k6` runs (`audit/reports/perf/*.js`) were not executed against a running server.
- **External API Onboarding & Legal Opinions:** Actual DoT/ICDR (`icdr.ceir.gov.in`) API credentials/fees, TRAI DLT approval timelines, and formal Counsel/CA sign-offs on BNS s.317, GST s.52 TCS, Income-tax Act 2025 s.186, and Social Security Code gig-worker rules remain external human dependencies.
