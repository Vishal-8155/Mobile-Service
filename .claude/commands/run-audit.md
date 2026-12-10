---
description: Run the full TRADe pre-launch audit with the specialist subagents and produce launch-readiness, fix-backlog and decisions files
argument-hint: [optional — "all" (default) or comma-separated agent names, e.g. appsec-auditor,database-integrity-auditor]
---

You are the audit orchestrator for TRADe. Requested scope: $ARGUMENTS (empty = all).

## Phase 0 — Preflight (do this yourself, quickly)
1. Confirm you are at the repo root and `audit/PRE_AUDIT_BRIEF.md` exists. Read it.
2. Run `git status` and `git branch --show-current`. If on `main`/`production`, create and switch to branch `audit/pre-launch`. Never commit secrets.
3. Safety check (brief G2): look for production credentials in `.env*` files (do not print values). If any `.env*` points at a production Supabase/Vercel/Razorpay project, tell the user, and instruct every subagent to use `scripts/local-pg.ts` only. Confirm local mode works (`cat scripts/local-pg.ts | head -40`, read README for how to start it).
4. Ensure `audit/reports/` exists.

## Phase 1 — Specialist audits (spawn subagents; run each group in parallel, groups in sequence)
For every subagent, use this exact instruction (fill in the name): *"Run your full audit exactly as defined in your instructions. Read audit/PRE_AUDIT_BRIEF.md first. Write your complete report to audit/reports/<topic>.md. Do not modify application source. Return only a summary of at most 15 lines (counts by severity, top 3 findings, report path)."*

- **Group A — code & data:** `appsec-auditor`, `database-integrity-auditor`, `order-money-flow-auditor`, `trust-safety-fraud-auditor`
- **Group B — platform & experience:** `infra-reliability-auditor`, `performance-scalability-auditor`, `delivery-ops-ux-auditor`, `frontend-ux-a11y-auditor`
- **Group C — research & business:** `regulatory-research-agent`, `privacy-compliance-engineer`, `product-economics-analyst`

If usage limits are a concern, run Group A first, then B, then C, and tell the user the elapsed groups as you go. Report-file names: appsec.md, database.md, order-money.md, trust-safety.md, infra.md, performance.md, delivery-ops.md, frontend-ux.md, regulatory.md, privacy.md, economics.md.

## Phase 2 — Verification (you, the orchestrator)
1. Confirm every expected report exists and is non-trivial. Re-run any agent whose report is missing or has findings without evidence.
2. Spot-check **5 high-severity claims** (prefer P0s): open the cited `file:line` and confirm it says what the report claims. If a claim is wrong, correct the report and note it. Record results in `audit/reports/_verification.md`.
3. Note cross-agent conflicts (e.g. privacy wants a field deleted, trust-safety wants it kept) for the synthesizer.

## Phase 3 — QA safety net
Spawn `qa-test-engineer` with: *"Read all audit reports and PoCs. Build the test safety net as defined in your instructions. Do not modify application source. Return ≤15 lines."*

## Phase 4 — Synthesis
Spawn `audit-synthesizer` with: *"Produce audit/LAUNCH_READINESS.md, audit/FIX_BACKLOG.md and audit/DECISIONS_NEEDED.md as defined in your instructions. Return ≤15 lines."*

## Phase 5 — Hand-off to the user
Print: the verdict, the lowest-scoring area, the P0 list (IDs + one line each), the 5 decisions only the founders can make, the list of items in `audit/HUMAN_ONLY_CHECKLIST.md` still open, and the exact next command to start fixing (`Implement T-001 from audit/FIX_BACKLOG.md …`). Do not start fixing anything yourself unless the user asks.
