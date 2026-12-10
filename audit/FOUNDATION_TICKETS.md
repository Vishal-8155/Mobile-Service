# Foundation tickets (pre-written; true regardless of what the code audit finds)

Format: `audit/PRE_AUDIT_BRIEF.md` §5. Each ticket starts with **Inspect first**: if the capability already exists, verify it against the acceptance criteria and report instead of rewriting. Work one ticket per branch/PR. Do not start a ticket before its dependencies are merged.
Priority key: **P0** = pilot gate · **P1** = public-launch gate.

### FT-01 — Make destructive admin endpoints impossible in production   [P0] [security] [S]
Depends on: none
Problem: `/api/admin/clean-inventory` (Owner-only reset) ships in the production app (H-15).
Goal: Nobody can wipe live data through the app after go-live.
Inspect first: `/api/admin/clean-inventory`, any UI button/page calling it, auth guard used, SQL it runs.
Do: 1. Add env flag `ALLOW_DESTRUCTIVE_ADMIN=false` (default false; only true on local/staging). 2. Endpoint returns 404 when the flag is false. 3. When enabled: Owner role + fresh re-authentication + typed confirmation phrase + dry-run count first + writes to admin audit log. 4. Remove the UI entry in production builds. 5. Plan to delete the endpoint entirely after go-live (note in code + backlog).
Don't: change unrelated admin routes; log secrets.
Acceptance criteria: - [ ] With flag false (prod default) every method returns 404 for every role. - [ ] With flag true, missing typed confirmation → 400, non-Owner → 403, success writes audit row. - [ ] Test proves production build cannot enable it without the env var.
Tests: authorization matrix + unit test for the guard.
Rollout & rollback: ship flag-off first; verify in staging; no data migration.

### FT-02 — IMEI capture, validation and blacklist-check pipeline   [P0] [trust-safety / compliance] [L]
Depends on: FT-10, FT-03
Problem: No IMEI step exists (H-01); resale-device dealers must check IMEIs against the DoT blacklist DB before resale (F5).
Goal: A phone cannot be published, picked up, or handed over without a recorded, passing IMEI check.
Inspect first: `/sell` flow, phone schema, admin approval screen, pickup/handover/return screens.
Do: 1. Schema: `device_imeis(id, phone_id, imei, slot, source[seller|rider|admin], luhn_ok, check_status[pending|clear|blacklisted|error], provider_ref, checked_at, checked_by)` + unique active-IMEI constraint. 2. Seller enters IMEI(s) + uploads `*#06#` screenshot; Luhn + TAC validation client and server. 3. Provider adapter interface `ImeiChecker` with a mock for dev; real adapter per the route `regulatory-research-agent` confirms (official DoT/Sanchar Saathi access) — behind a flag until approved. 4. Block "Publish" unless `clear`; `error` → admin review queue. 5. Re-check at pickup (rider enters/scans IMEI; must match) and at handover and return; mismatch → freeze order + alert admin. 6. Store evidence immutably; retention per privacy agent.
Don't: log full IMEIs in app logs; hard-code a provider; skip the mock.
Acceptance criteria: - [ ] Cannot publish with invalid/blacklisted/duplicate IMEI. - [ ] Pickup with mismatching IMEI freezes the order and notifies admin. - [ ] Evidence row exists for every published phone. - [ ] Adapter can be swapped without touching flows.
Tests: unit (Luhn/TAC), integration (publish gate), e2e (seller→admin→rider mismatch).
Rollout & rollback: ship with mock + "warn only" mode, then enforce; keep manual admin override with reason.

### FT-03 — Order event log and enforced state machine   [P0] [integrity] [M]
Depends on: FT-10
Problem: Transition rules/audit trail unknown (H-31).
Goal: Every order/return state change goes through one guarded function and is recorded.
Inspect first: all places that write order/return `status`.
Do: 1. Define the transition table (from `order-money` report). 2. Single `transitionOrder(orderId, event, actor, reason, meta)` that validates role + guard + current state inside a transaction with a row lock. 3. Table `order_events(id, order_id, from, to, actor_type, actor_id, reason, meta jsonb, created_at)` append-only. 4. Replace every direct status write. 5. Admin overrides require a reason code.
Don't: change status names without a migration plan; allow UPDATE/DELETE on `order_events`.
Acceptance criteria: - [ ] Every illegal transition test fails with a typed error. - [ ] No code path writes status except through the function (grep check in CI). - [ ] Timeline in admin shows events.
Tests: exhaustive transition unit tests; concurrency test (cancel vs pickup).

### FT-04 — Money as integer paise + append-only ledger + tax-ready lines   [P0] [money] [L]
Depends on: FT-03
Problem: Money type, ledger immutability, GST/TCS data are unknown or absent (H-32, H-04).
Goal: Every rupee movement is an immutable ledger entry; reports derive from the ledger; fee lines carry taxable value, rate and tax.
Inspect first: price/fee columns, fee constants, `/admin/reports`, ledger write code.
Do: 1. Convert/introduce `*_paise bigint` columns (expand → backfill → switch → contract). 2. Central `computeOrderAmounts()` server-side; clients never send amounts. 3. `ledger_entries` (double-entry style: account, direction, amount_paise, type, order_id, ref, actor, created_at), UPDATE/DELETE revoked. 4. `invoice_lines` with `taxable_value_paise, tax_rate_bp, tax_paise, hsn_sac, issuer`. Keep rates configurable and **unset until the CA decides**. 5. Rebuild reports from the ledger; add reconciliation queries as a nightly check that alerts on drift.
Don't: use floats; backfill without a reversible migration; hard-code the fee constants in more than one place.
Acceptance criteria: - [ ] Reconciliation invariant holds on seeded data. - [ ] Replaying an order never double-posts. - [ ] Totals match legacy reports within Rs 0 on test data.
Tests: property tests on amounts; ledger immutability test; idempotent-replay test.

### FT-05 — COD cash-custody ledger for riders   [P0] [money/ops] [M]
Depends on: FT-04
Problem: Riders hold buyers' cash with no custody tracking (H-02).
Goal: Admin always knows exactly how much cash each rider holds and what is overdue.
Do: 1. `rider_cash_ledger` entries: collected (order), deposited (ref, proof photo/UTR), adjustment (reason). 2. Rider screen: "Cash in hand" + deposit action. 3. Rule: cash-in-hand over cap (configurable) blocks new assignments. 4. Admin queue: unsettled > 24 h; daily reconciliation report. 5. Hook for high-value-order rule (require non-cash above threshold — threshold from `regulatory` + CA).
Don't: let riders edit collected amounts; allow adjustment without admin reason.
Acceptance criteria: - [ ] Collected cash equals Σ COD of completed orders per rider. - [ ] Rider at cap cannot accept new pickups. - [ ] Overdue cash visible in admin.
Tests: unit + e2e; reconciliation test.

### FT-06 — Seller payout ledger and settlement rules   [P0/P1] [money] [M]
Depends on: FT-04, FT-05
Problem: No described payout flow (H-03).
Goal: Sellers are paid correctly, on a defined schedule, with holds and clawbacks.
Do: 1. `payouts(id, seller_id, amount_paise, status, method, ref, batch_id, created_by, approved_by)`. 2. Payable becomes eligible after handover + return window (period = founder decision, see DECISIONS_NEEDED). 3. Hold on dispute; clawback/negative balance on approved return after payout. 4. Admin batch approval with 2-person rule above a threshold. 5. Seller statement page.
Don't: auto-pay without admin approval in v1; store bank details unencrypted (see FT-07).
Acceptance criteria: - [ ] Payable = sale − platform fee − adjustments, reconciled to ledger. - [ ] Disputed orders excluded. - [ ] Payout can't be created twice for the same orders.

### FT-07 — Private KYC storage with signed URLs and direct-to-storage uploads   [P0] [security/privacy/perf] [M]
Depends on: FT-10
Problem: KYC/selfies/return photos may be reachable by URL; server-proxied uploads hit Vercel's 4.5 MB cap (H-18, H-19, F2).
Goal: Sensitive images are private, short-lived-URL only, access-logged; uploads don't pass through the app server.
Inspect first: `/api/upload`, bucket config/policies, every place image URLs are rendered.
Do: 1. Separate buckets: `public-listings` (processed images) and `private-kyc-evidence`. 2. Endpoint issues short-lived signed upload URLs after auth + type/size checks. 3. Client compresses to ≤ ~1600 px before upload. 4. Async post-processing: thumbnails, EXIF stripped for public listing photos only; evidence photos keep server-side timestamp + hash in `order_events`. 5. Admin viewing of KYC via signed URL (≤ 60 s) with access-log row. 6. Disable local-folder fallback when `NODE_ENV=production`. 7. Migrate existing objects.
Don't: make evidence buckets public; keep both upload paths live after cut-over.
Acceptance criteria: - [ ] Unauthenticated GET of any KYC object fails. - [ ] 8 MB phone photo uploads successfully. - [ ] Each KYC view creates an access-log row. - [ ] Prod cannot write to local disk.

### FT-08 — Admin hardening: MFA, finer roles, immutable audit log   [P0] [security] [M]
Depends on: none
Problem: One shared origin, two admin tiers, no MFA mentioned, admin tools reportedly involve passwords (H-13, H-14).
Goal: Compromise of one staff account can't wipe or leak the business, and every admin action is attributable.
Do: 1. TOTP (or passkey) MFA mandatory for all admin accounts; recovery codes. 2. Roles: owner, ops, support, finance, kyc-reviewer with least privilege; server-side checks per route. 3. `admin_audit_log` append-only (actor, action, target, before/after, reason, ip, ua). 4. Shorter admin session + re-auth for money/destructive/role-change actions. 5. Passwords are reset-only (no view/set-by-admin). 6. Optional: restrict `/admin` with Cloudflare Access/IP allowlist; later move to `admin.` subdomain with its own cookie.
Acceptance criteria: - [ ] Admin without MFA can't reach any admin route. - [ ] Support role can't open reports or KYC. - [ ] Every admin mutation creates an audit row.

### FT-09 — PIN/OTP hardening and shared-store rate limiting   [P0] [security] [M]
Depends on: none
Problem: 4–6 digit PIN, per-instance rate limits on serverless, unknown OTP storage (H-11, H-12, H-17).
Goal: Brute-forcing PINs or OTPs is infeasible; limits work across instances.
Do: 1. Shared limiter (Upstash Redis or Postgres) keyed by IP + account + device for login, PIN, OTP, resend, upload-URL issuance. 2. PIN stored with argon2id + per-user salt; per-account attempt counter with growing lockout; forced re-login after N failures. 3. OTP: CSPRNG, hashed at rest, 10-min expiry, atomic attempt counter, constant-time compare, resend throttle. 4. Turnstile verified server-side, single-use, fail-closed. 5. Admin unlock only with reason (audit-logged).
Acceptance criteria: - [ ] 20 parallel wrong OTPs → at most 5 counted attempts, then locked. - [ ] Limiter holds across two server instances. - [ ] PIN/OTP never appear in logs.

### FT-10 — Environments, versioned migrations, and safe deploys   [P0] [infra/db] [M]
Depends on: none
Problem: `ensure-db.mjs` auto-syncs schema on every deploy; env separation unknown (H-41, H-42).
Goal: Schema changes are reviewed, versioned, reversible, and cannot run from preview deploys against production.
Do: 1. Adopt versioned migrations (Supabase CLI or the ORM's migrate); baseline current schema. 2. Remove auto-sync from the production deploy path; run migrations as a gated CI/CD step. 3. Three environments (local, staging, prod) with separate DBs, buckets, Turnstile keys, cron secrets; Vercel preview env points only at staging. 4. CI gate: migration dry-run against a copy; destructive-DDL lint. 5. Document rollback and expand→migrate→contract.
Acceptance criteria: - [ ] A preview deploy cannot connect to the prod DB (verified). - [ ] A PR with `DROP`/`TRUNCATE` is blocked without explicit approval label. - [ ] Rollback rehearsed once.

### FT-11 — Observability baseline   [P1] [infra] [S]
Depends on: none
Goal: You find out about problems before dealers do.
Do: Sentry (server + client) with release tagging; structured logs with request IDs and PII/OTP/PIN redaction; uptime monitor on `/api/health` and one authenticated synthetic check; cron heartbeat (dead-man switch); alerts to a channel founders read; business alerts (order stuck > N min, unsettled cash > 24 h, OTP failure spike); public status page.
Acceptance criteria: - [ ] Forced error appears in Sentry within 1 min with no PII. - [ ] Killing the cron triggers an alert within one interval.

### FT-12 — Legal and consent plumbing   [P0 before real users] [privacy/legal] [M]
Depends on: counsel's documents (human task)
Problem: Only a Welcome Agreement exists (H-06, H-07).
Goal: Versioned, provable consent and standard legal pages.
Do: 1. Pages: Terms, Privacy Notice, Refund/Return/Dispute policy, IMEI & prohibited-goods policy, Grievance officer contact. 2. `consents(user_id, doc_type, version, accepted_at, ip, user_agent)`; re-prompt on version bump. 3. Footer links everywhere; separate checkboxes per purpose; withdrawal path. 4. Admin tool: export a user's data, correct, erase/pseudonymise (ledger retained). 5. Retention job per schedule from the privacy agent.
Don't: paste draft text into production without counsel sign-off.
Acceptance criteria: - [ ] Cannot reach Dealer/Delivery portals without current-version consent. - [ ] Consent record reproducible for any user at any time.

### FT-13 — Rider alerts via Web Push with escalation   [P1] [ops] [M]
Depends on: FT-10
Goal: Riders learn about assignments even when the browser is closed.
Do: PWA install prompt for riders; Web Push subscriptions per rider; in-app fallback + vibration; assignment not accepted in 3 min → re-notify, then alert admin; admin phone-call fallback list. Add the explicit "Enable sound & alerts" step for browsers' autoplay rules.
Acceptance criteria: - [ ] Push arrives with browser closed (Android Chrome). - [ ] Escalation fires on timeout.

### FT-14 — Admin exception queue and dispute workflow   [P1] [ops/trust] [M]
Depends on: FT-03
Goal: Stuck, risky, and disputed orders are impossible to miss.
Do: Queue views: unassigned > X min, accepted-not-picked > Y, picked-not-delivered > Z, IMEI mismatch, rider cash overdue, return requests, disputes. Dispute object with evidence pack auto-assembled from `order_events`, photos, seal ID, IMEI checks; SLA timers; decision + remedy + reason.
Acceptance criteria: - [ ] Every non-terminal order older than its SLA appears in exactly one queue. - [ ] Dispute decision updates the ledger via FT-04 functions only.

### FT-15 — Subscription expiry computed at read time   [P1] [integrity] [S]
Depends on: FT-04
Problem: Access correctness depends on a 12-hour worker (H-33).
Goal: Expiry is exact and job failure can't grant or deny access.
Do: Gate by `subscription_end <= now()` in one shared guard; cron only sends reminders/marks cosmetic status; renewals extend from the later of (end, now); record payment + invoice line; IST-aware reminders; define grace period (founder decision).
Acceptance criteria: - [ ] Access flips at the exact timestamp in tests (IST boundaries). - [ ] Disabling the cron doesn't change access outcomes.
