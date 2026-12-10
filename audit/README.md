# TRADe pre-launch audit kit (Claude Code)

13 specialist subagents + 1 orchestrating command. They audit your repo, prove findings with evidence, then turn them into agent-ready fix tickets.

## Install (30 seconds)
1. Unzip at the **root of your repo** so you get `.claude/agents/`, `.claude/commands/` and `audit/`.
2. Commit on a new branch: `git checkout -b audit/pre-launch && git add .claude audit && git commit -m "audit kit"`.
3. Start Claude Code in the repo and type `/agents` — you should see the 13 agents. (If you created the folder while a session was open, restart Claude Code.)

## Run
- **Everything:** `/run-audit`
- **Some agents only:** `/run-audit appsec-auditor,order-money-flow-auditor`
- **One agent by hand:** `Use the appsec-auditor subagent to run your full audit and write audit/reports/appsec.md`
- Cost/time: each agent makes many tool calls. If you hit usage limits, run Group A, then B, then C on separate days; the command is written to allow that.

## Safety
- Work on a branch. Agents are told to be read-only on source and to write only inside `audit/reports/` (the QA agent also writes `tests/` and CI config).
- **Never run against production.** Use `scripts/local-pg.ts` (your local Postgres mode) or a throwaway Supabase project. Remove prod keys from `.env.local` first.
- Do not commit `audit/reports/` publicly if it contains vulnerability details.

## What you get
| File | What |
|---|---|
| `audit/PRE_AUDIT_BRIEF.md` | Shared context, ground rules, severity scale, 43 hypotheses to confirm/refute, verified external facts with sources |
| `audit/reports/*.md` | One report per specialist (evidence-backed findings) |
| `audit/LAUNCH_READINESS.md` | Verdict (no-go / pilot-only / …), 0–5 scorecard, pilot gate and public-launch gate |
| `audit/FIX_BACKLOG.md` | Dependency-ordered tickets with paste-ready prompts |
| `audit/DECISIONS_NEEDED.md` | Choices only you can make |
| `audit/FOUNDATION_TICKETS.md` | 15 tickets you can start **today** — they're needed whatever the audit finds |
| `audit/HUMAN_ONLY_CHECKLIST.md` | Plans, legal, tax, bank, insurance — what no agent can do |

## Fixing
Open `FIX_BACKLOG.md` (or `FOUNDATION_TICKETS.md`), then paste into Claude Code:

> Implement T-001 from audit/FIX_BACKLOG.md. Read the ticket and its linked findings first. Work on a branch. Add the listed tests. Don't widen scope. Finish with a PR description showing evidence for each acceptance criterion.

After each merged ticket: `Use the qa-test-engineer subagent to rerun the suite and update known-bug tags.` Re-run `/run-audit appsec-auditor,order-money-flow-auditor` after the P0 wave to confirm closure.

## Limits (honest)
- Agents can't see your Vercel/Supabase/Cloudflare dashboards, legal opinions, or real devices. Those are in `HUMAN_ONLY_CHECKLIST.md`.
- The regulatory and privacy agents research and flag; **a lawyer and a CA must decide**.
- Treat every UNVERIFIED label as work still to do. A clean report is not proof of safety — it's proof of what was checked.
