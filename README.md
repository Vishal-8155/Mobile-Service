# TRADe — B2B Refurbished Mobile Marketplace

Internal B2B smartphone trading platform with 4 portals (**Customer Display**, **Dealer Portal**, **Delivery Partner Portal**, and **Admin Control Room**), built on Next.js 16 (Vercel `bom1`), PostgreSQL + Prisma (Supabase Mumbai), and AWS (`ap-southeast-2` API Gateway HTTP API, `arm64` Lambda, S3 presigned media uploads, and EventBridge crons).

---

## Current Status (`2026-12-11`)

- **Active Development Branch:** `audit/pre-launch` (latest UI/UX polish, performance optimizations, Waves 0–3 security/compliance fixes, migrations `0001`–`0009`, and AWS Option B backend).
- **Production Branch (`main`):** Still at `32e8fbe` (untouched until live cutover).
- **AWS Backend (`ap-southeast-2`, Account `872738227504`):** `TradeBackendStack` is **live**:
  - HTTP API Gateway: `https://bzv33v4qf8.execute-api.ap-southeast-2.amazonaws.com` (`/api/health` verified `200`)
  - Private Encrypted S3 Media Bucket: `tradebackendstack-trademediabucketcde3075a-yj6ai1asdkqn` (direct presigned PUT + async `TradeImageWorker` EXIF stripper on `catalog/*`)
  - Scheduled Maintenance: 12-hour EventBridge rule (`TradeCronFunction`)
  - Optional CloudFront CDN: gated behind `-c enableCdn=true` pending one-time AWS Support account verification for CloudFront.
- **Local Workspace (`http://localhost:3000`):** Running Next.js dev server backed by offline PGlite (`postgresql://127.0.0.1:5432/postgres`), synced with the **4 live uploaded phones (`27` photos)** from Supabase.

---

## Architecture & Docs

- [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md) — Plain-English system diagram, 4 portals, and AWS hybrid split roadmap
- [DESIGN.md](DESIGN.md) & [design-tokens.json](design-tokens.json) — UI visual design system and tokens
- [audit/LAUNCH_READINESS.md](audit/LAUNCH_READINESS.md) — Launch gates, resolved technical items, and remaining founder/legal prerequisites
- [audit/HUMAN_ONLY_CHECKLIST.md](audit/HUMAN_ONLY_CHECKLIST.md) — Account plan, tax/CA, legal, and ops checklist

---

## Local Development

```bash
# 1. Start local PGlite Postgres (offline safe DB)
npm run db:local

# 2. Run Next.js dev server against local PGlite
npm run dev
```

Copy [.env.example](.env.example) to `.env` for local configuration. Never commit `.env`.

---

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
QA_ALLOW_KNOWN_BUGS=1 BASE_URL=http://127.0.0.1:3000 npx tsx --test tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts tests/concurrency/*.test.ts
BASE_URL=http://127.0.0.1:3000 node scripts/smoke.mjs
BASE_URL=http://127.0.0.1:3000 npx tsx tests/e2e/trade.e2e.mjs
```

---

## Production Go-Live Checklist (Remaining)

1. Add `AWS_REGION`, `AWS_S3_BUCKET`, `BACKEND_API_URL`, `BACKEND_PROXY_PATHS`, and `trade-s3-signer` credentials (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`) in **Vercel Environment Variables**.
2. Set `NEXT_PUBLIC_APP_URL` to the production Vercel URL and re-deploy `aws/` (`cdk deploy TradeBackendStack -c appOrigin=https://<your-domain>`) to allow browser S3 PUT CORS from production.
3. Run `npx prisma migrate deploy` against live Supabase `DIRECT_URL`.
4. Merge `audit/pre-launch` into `main` on GitHub so Vercel publishes the updated frontend live.
