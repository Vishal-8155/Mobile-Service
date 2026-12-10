# TRADe — Shared Audit Brief (every agent reads this FIRST)

Prepared 2026-12-10 from `PROJECT_ARCHITECTURE.md` plus external research (sources in §6).
**Status: architecture-level review only. No source code had been inspected when this was written.**
Every hypothesis in §7 is a lead to CONFIRM or REFUTE in code/config. None is a verified finding yet.

---

## 1. Mission

TRADe is a B2B marketplace for used mobile phones: verified dealers buy/sell; admin-assigned riders collect from the seller and deliver to the buyer; Cash on Delivery; Rs 1,999/yr dealer subscription; Rs 199 delivery fee (buyer) + Rs 250 platform fee (buyer AND seller) per order.
It is moving from prototype to a real, paid product launched in India. Your job: find what breaks, leaks, loses money, or creates legal exposure **before real users do**.
Be honest. "Looks fine" without evidence is a failed report. Optimism is not a deliverable.

## 2. System snapshot (from the architecture doc; confirm against code)

- One web app on Vercel serves 4 portals: Customer Display (`/`, `/display`), Dealer (`/mobiles /sell /orders /account /rewards`), Delivery (`/delivery/*`), Admin (`/admin/*`, Owner-only `/admin/reports`, `/admin/super-admins`).
- Cookies: `ms_delivery_session`, `ms_admin_session` (+ dealer session). Dealer "Portal PIN" (4–6 digits) unlocks Dealer Portal from Display mode.
- DB: Supabase Postgres (Mumbai). Storage: bucket `trade-uploads` (phone photos, shop/ID photos, rider selfies, return photos); `/api/upload` strips EXIF server-side; local-folder fallback in dev.
- Cloudflare Worker every 12h: pings `/api/health`, calls `/api/cron/subscriptions`.
- Turnstile (bots), Leaflet + OpenStreetMap + IP-area lookup (shop pins).
- Scripts: `scripts/ensure-db.mjs` (schema sync on deploy), `scripts/local-pg.ts` (offline local Postgres).
- Order flow: PICKUP_ASSIGNED → rider accept → Pickup OTP (6 digits, 5 tries) → COLLECTED (buyer details unlock) → Handover OTP + COD → completed → ledger. Returns: buyer photo request → admin approve → rider Return OTP + photo.
- Money: COD = phone price + Rs 199 + Rs 250 − promo. Idempotency-Key on checkout.
- Placeholders only (inactive): Razorpay, WhatsApp Business, SMTP, Cloudinary.

## 3. Ground rules (all agents)

- **G1 Read-only on source.** Write only under `audit/reports/`. (`qa-test-engineer` may also write `tests/` and CI config.)
- **G2 Never touch production.** No prod keys, no calls to prod Supabase/Vercel. Use `scripts/local-pg.ts` or a throwaway project. If you find real credentials in the repo/env/history: STOP using them, report as P0, redact.
- **G3 Never print secrets or personal data** in reports. Redact (first 4 chars + `…`).
- **G4 Evidence or it didn't happen.** Each finding cites `file:line`, or a command + output excerpt, or a URL + retrieval date. If you can't confirm: label UNVERIFIED and say what is needed.
- **G5 No flattery, no padding.** Fewer, sharper findings. Mention something as GOOD only if verified and non-obvious (so nobody "fixes" it).
- **G6 Audit ≠ fix.** Propose fixes as agent-ready tickets (§5). Exception: `qa-test-engineer` writes tests.
- **G7 Classify** every finding: Bug / Design gap / Missing capability / Legal-regulatory question / Ops-process gap.
- **G8 Law and tax:** research and flag; never present as legal or tax advice; route to "Questions for counsel/CA".
- **G9 India-specific:** INR/paise, IST (UTC+5:30 day-boundary bugs), low-end Android on patchy 4G, non-technical dealers, Hindi/regional-language users, UPI + cash culture.
- **G10 Time-box and summarise.** Full report goes to your file. Return ≤15 lines to the caller: counts by severity, top 3 findings, report path.
- **G11 Don't trust this brief over the code.** If the code contradicts a hypothesis, say REFUTED and move on.

## 4. Severity and finding format

| Sev | Meaning |
|---|---|
| **P0** | Launch blocker: money or goods can be lost/stolen, KYC/personal data exposure, account takeover or privilege escalation, irreversible data loss, clear legal violation, or the service can't stay up. |
| **P1** | Must fix before PUBLIC launch; may run in a capped pilot with manual mitigations. |
| **P2** | Fix within 30–60 days after launch. |
| **P3** | Backlog. |

Each finding also carries **Pilot-OK: Y/N** (acceptable in a capped, manually-supervised pilot?).

```
### F-<AGENT>-<NNN> — <title>
Severity: P0|P1|P2|P3 · Type: Bug|Design gap|Missing capability|Legal-reg question|Ops gap · Confidence: High|Med|Low · Pilot-OK: Y|N
Hypothesis: H-xx → CONFIRMED | REFUTED | PARTIAL | UNVERIFIED   (omit if none)
Evidence: <file:line | command + excerpt | URL (retrieved YYYY-MM-DD)>
Impact: <who is hurt, how, rough Rs / record count / likelihood>
Failure/exploit path: <≤6 numbered steps>   (security + integrity findings)
Fix (concept): <≤3 lines>
Verify by: <test or command proving it's fixed>
```

## 5. Ticket format (for fixes — the synthesizer emits these; anyone may draft)

```
### T-### — <title>   [P0|P1|P2] [domain] [effort S<1d | M 1–3d | L >3d]
Depends on: T-### | none
Problem: <1–2 lines + finding IDs>
Goal: <observable end state>
Inspect first: <files/tables to read before changing anything; if already implemented, verify and report instead of rewriting>
Do: 1. … 2. …
Don't: <guardrails: e.g. no destructive migration, no new dependency without reason, don't change public API shapes without versioning>
Acceptance criteria: - [ ] testable statement … 
Tests to add: <unit / integration / e2e / concurrency / security regression>
Rollout & rollback: <feature flag, migration order (expand → migrate → contract), how to undo>
Paste-to-agent prompt: "Implement T-### from audit/FIX_BACKLOG.md. Read the ticket and the listed finding(s) first. Work on a branch. Add the listed tests. Do not widen scope. Open a PR description summarising evidence of acceptance criteria."
```

## 6. Verified external facts (retrieved 2026-12-10 — re-verify before relying on them)

| # | Fact | Source |
|---|---|---|
| F1 | Vercel **Hobby is non-commercial personal use only**; commercial use needs Pro or Enterprise. | https://vercel.com/docs/limits/fair-use-guidelines |
| F2 | Vercel Functions default request-body cap is **4.5 MB** (413 `FUNCTION_PAYLOAD_TOO_LARGE`); a 20 MiB opt-in beta exists (Node runtime, 4 GB memory). Vercel recommends uploading directly to storage. | https://vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE · https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib |
| F3 | Supabase **Free projects are auto-paused after ~7 days of low activity**; paid projects are never paused for inactivity. | https://supabase.com/docs/guides/platform/pausing-projects |
| F4 | **DPDP Rules 2025** notified 13 Nov 2025. Core duties (notice, consent, security safeguards, breach reporting, retention/erasure, children's data, data-principal rights) apply from **~13 May 2027**. Breach: intimate the Data Protection Board without delay, detailed report within **72 h**. Grievance response within 90 days. MeitY floated shortening some timelines (aimed at Significant Data Fiduciaries); not notified as of Oct 2026 — plan as if dates could move. | https://www.legal500.com/intelligence/india/privacy/a-closer-look-at-the-dpdp-rules-2025 · https://assets.kpmg.com/content/dam/kpmgsites/in/pdf/2025/11/dpdp-rules-2025-guidance-to-dpdp-act-implementation.pdf · https://taxguru.in/?p=1103102 |
| F5 | **Telecom Cyber Security Amendment Rules 2025 (in force 22 Oct 2025):** entities dealing in resale/refurbished devices must check each device's IMEI against the central blacklisted-IMEI database before resale (fee per check). IMEI tampering and dealing in blacklisted devices are offences. Government also states buyers of stolen/blacklisted phones can be treated as abettors. | https://www.scconline.com/blog/?p=364735 · https://www.pib.gov.in/PressReleasePage.aspx?PRID=2193461 · https://pib.gov.in/PressReleasePage.aspx?PRID=2197140 · DoT notice on sancharsaathi.gov.in |
| F6 | **GST for marketplaces:** an e-commerce operator must register (s.24) and collect **TCS under s.52 at 0.5%** (0.25% CGST + 0.25% SGST, or 0.5% IGST) since 10 Jul 2024, on net value of taxable supplies made through it **where the operator collects the consideration**; separate TCS registration; return GSTR-8. Margin scheme (Rule 32(5)) exists for second-hand goods dealers — applicability to phones is a CA question. Small-supplier registration position for goods sold via operators has changed — CA to confirm current rule. | https://www.gstcouncil.gov.in/sites/default/files/2024-02/faqs_tcs.pdf · https://taxguru.in/?p=1080802 |
| F7 | **RBI Payment Aggregator Master Direction** (15 Sep 2025, updated 11 Nov 2026): an entity that aggregates customer payments for merchants/marketplaces and settles to them is a PA; non-banks need RBI authorisation (₹15 crore net worth at application). Practical implication: use an already-authorised PA's marketplace/split-settlement product; do not pool and pay out online money from your own account. | https://rbi.org.in/Scripts/BS_ViewMasterDirections.aspx?Id=12896 |
| F8 | **Code on Social Security 2020 in force 21 Nov 2025**; Social Security (Central) Rules notified 8 May 2026. Aggregators in notified categories contribute **1–2% of annual turnover, capped at 5% of payouts to gig/platform workers**; rate/start date **not notified as of Oct 2026**. Platforms must register workers (Rule 48). Some states (Karnataka, Telangana) have their own gig-worker laws. Whether TRADe is an "aggregator" and riders are "platform workers" is a counsel question. | https://pib.gov.in/PressReleasePage.aspx?PRID=2200767 · https://taxguru.in/?p=1091866 |
| F9 | Claude Code subagents are Markdown files with YAML frontmatter in `.claude/agents/`. | https://code.claude.com/docs/en/sub-agents |
| F10 | (Unverified, agent to confirm) The Income-tax Act, 2025 reportedly replaces the 1961 Act from 1 Apr 2026, so old section numbers for cash-receipt caps and cash-payment disallowance may have changed. Do not cite old section numbers as current. | `regulatory-research-agent` to verify |

## 7. Hypotheses to CONFIRM or REFUTE

Legend: owners are agent names without `-auditor/-agent` suffix.

### Legal / money
| ID | Lead | Why it matters | Owner |
|---|---|---|---|
| H-01 | No IMEI capture or blacklist check appears anywhere in listing → pickup → handover → return. | F5. Stolen/blacklisted phone resale = criminal exposure, buyer losses, bans. | trust-safety, regulatory, order-money |
| H-02 | COD cash is collected by riders but no rider cash-custody ledger, daily deposit, shortfall handling, or per-rider cash cap is described. | Direct cash-theft exposure; tax-law cash-receipt limits need CA review. | order-money, delivery-ops, regulatory |
| H-03 | Seller payout (timing, method, holds until return window ends, clawbacks) is not described. | Core marketplace liability. | order-money, regulatory |
| H-04 | Fees and subscription have no described GST treatment, invoicing, or TCS handling. | F6. Wrong tax = penalties; wrong margins. | order-money, regulatory, economics |
| H-05 | When Razorpay is enabled: collecting online money for sellers and settling later is PA activity. | F7. Needs authorised-PA split settlement. | regulatory, order-money |
| H-06 | Personal data held: ID photos, live selfies, blood group, shop geo-pin, IP, phones, OTP logs. | F4. Notice/consent, safeguards, 72 h breach drill, retention/erasure. | privacy, appsec |
| H-07 | Only a "Welcome Agreement" is mentioned: no ToS, Privacy Notice, refund/return policy, grievance officer, dealer/rider agreements. | Required for a real marketplace; enforceability. | regulatory |
| H-08 | Riders may be "platform workers" under the new Code; classification/registration/insurance unknown. | F8. | regulatory, delivery-ops |

### Security
| ID | Lead | Why it matters | Owner |
|---|---|---|---|
| H-10 | "Customer Display" hides dealer tools — enforcement may be UI-only. | If `/api/catalog/search` etc. return cost/wholesale fields without PIN unlock, customers/scrapers see them. | appsec |
| H-11 | Portal PIN is 4–6 digits. | 10^4 keyspace → needs per-account lockout, hashed storage, device context. | appsec |
| H-12 | Rate limits on serverless. | In-memory counters don't persist across instances; verify a shared store. | appsec |
| H-13 | Admin shares app/origin with public; no MFA mentioned; only two admin tiers. | One XSS/credential theft = whole back office. | appsec |
| H-14 | §6 of the doc lists "user passwords" among admin tools. | Must be reset-only. Any plaintext/reversible/viewable password = P0. | appsec |
| H-15 | `/api/admin/clean-inventory` ships in the production app. | One mistaken/malicious call wipes live inventory. | appsec, db |
| H-16 | `/api/cron/subscriptions`, `/api/health` are called by a Worker; `/api/openapi.json` exists. | Cron needs a secret; OpenAPI leaks the attack surface. | appsec |
| H-17 | OTP generation/storage/expiry/delivery unspecified; WhatsApp/SMS/email "not active". | How do parties get OTPs today? Indian SMS needs DLT registration. OTP leakage defeats the proof-of-handoff model. | appsec, delivery-ops |
| H-18 | KYC IDs, selfies, return photos live in `trade-uploads`. | Must be private, short-lived signed URLs, access-logged; local-folder fallback impossible in prod. | appsec, privacy |
| H-19 | Uploads proxy through `/api/upload` on Vercel. | F2: modern phone photos often exceed 4.5 MB. Server-side EXIF strip also deletes timestamp/GPS evidence useful in disputes. | appsec, perf, trust-safety |
| H-20 | Supabase service-role vs anon key, RLS state unknown. | If anon key reaches the browser with loose/no RLS → direct DB access. | appsec, db |
| H-21 | Buyer details "locked until pickup OTP". | Must be enforced in API responses, not UI; test IDOR across orders/returns/delivery. | appsec |
| H-22 | Turnstile server verification, CSRF, CORS, CSP/headers, dependency health unknown. | Baseline hygiene. | appsec |

### Integrity
| ID | Lead | Why it matters | Owner |
|---|---|---|---|
| H-30 | Idempotency-Key stops double clicks; behaviour under concurrent requests for the same phone unknown. | Need atomic conditional update + unique constraint. | order-money, db |
| H-31 | Order lifecycle guards/transition table/audit trail unknown. | Illegal transitions, stuck orders, unauditable admin overrides. | order-money |
| H-32 | Money type and fee computation location unknown (floats? client-trusted? promo abuse?). | Integer paise, server-side only. | order-money |
| H-33 | Subscription expiry relies on a 12-hour worker. | Wrong access for up to 12 h or forever if the job fails. Compute at read-time. | order-money, infra |
| H-34 | Returns: who funds, refund timing, part-swap fraud unknown. | Biggest dispute source in used electronics. | trust-safety, order-money |
| H-35 | Subscription payment is probably manual today (Razorpay inactive). | Manual reconciliation errors; no invoice trail. | order-money |

### Platform / infra
| ID | Lead | Why it matters | Owner |
|---|---|---|---|
| H-40 | Keepalive Worker "prevents paused state" → suggests Supabase Free and possibly Vercel Hobby. | F1, F3. Free tiers: no production guarantees; Hobby is non-commercial. | infra, db |
| H-41 | `ensure-db.mjs` syncs schema on every Vercel deploy. | A preview/branch deploy could mutate prod schema; no versioned, reversible migrations. | db, infra |
| H-42 | Dev/staging/prod separation unknown. | Preview deploys must never hit prod DB/bucket. | infra |
| H-43 | Vercel function region vs Supabase Mumbai; pooling for serverless. | Wrong region = latency on every query; connection exhaustion. | perf, infra, db |
| H-44 | No error tracking, log retention, uptime monitoring, alerting, status page, runbooks, or restore drill mentioned. | Can't operate what you can't see. | infra |
| H-45 | "Live bell + sound alerts" mechanism unknown; riders have no push/WhatsApp. | Browsers block audio autoplay until a user gesture; background tabs sleep; riders miss pickups. | frontend-ux, delivery-ops, perf |
| H-46 | Admin manually assigns every rider. | Ops bottleneck beyond a few dozen orders/day. | delivery-ops |

### Trust, business, UX
| ID | Lead | Why it matters | Owner |
|---|---|---|---|
| H-50 | No device inspection standard, tamper seal, IMEI chain-of-custody, or lock checks (iCloud/Activation Lock, Google FRP, MDM, EMI lock). | Riders aren't device experts; swap/condition disputes. | trust-safety, delivery-ops |
| H-51 | Depth of "verified shops" unknown (GSTIN API? PAN? address proof?). | Fake dealers; goods laundering. | trust-safety, privacy |
| H-52 | Rewards: 100 completed buys → Business Tablet. | Wash-trading between colluding dealers; liability; tax treatment. | trust-safety, economics, regulatory |
| H-53 | Dealers can meet via platform then trade off-platform. | Fee leakage. | economics, trust-safety |
| H-54 | Gross fees per order = 199 + 250 + 250 = Rs 699 (≈ Rs 592 if 18% GST is included in those figures). Rider cost, failed deliveries, returns, support, gateway fees unmodelled. | May be loss-making per order. | economics |
| H-55 | Single-city density, support channel, dispute SLAs unspecified. | Marketplace liquidity and ops. | economics, delivery-ops |
| H-60 | Low-end Android, slow networks, regional-language readiness unknown. | These are the primary users. | frontend-ux, perf |
| H-61 | Browser live-camera capture on Android/iOS; permission/failure paths. | Rider flow can dead-end at the physical handoff. | delivery-ops, frontend-ux |
| H-62 | No analytics/funnel events mentioned. | Can't learn from the pilot. | economics, frontend-ux |
