# TRADe — Second Laptop Transfer Guide (`audit/pre-launch`)

This archive contains **only the gitignored / unpushed local files** needed to continue work on your second laptop for 2 days without losing secrets, local test data, uploaded images, or GitHub CI workflows.

> ⚠️ **Security Note:** `.env` inside this ZIP contains live Supabase, Auth, Turnstile, VAPID, and AWS credentials. Transfer it privately (USB drive or encrypted transfer), **never commit it**, and delete this ZIP after setup.

---

## 1. Included Files & Folders

| Path in ZIP | Why It Is Needed |
|---|---|
| `.env` | Gitignored runtime secrets & URLs (Supabase Mumbai, `AUTH_SECRET`, Turnstile, VAPID, `CRON_SECRET`, AWS S3 keys, `BACKEND_API_URL`) |
| `prisma/pgdata/` | Pre-seeded local PGlite database (4 real synced phones + test users) for offline testing via `npm run db:local` without touching live Supabase |
| `public/uploads/` | Local uploaded phone photos (`28` files) matching the seeded catalog |
| `.github/workflows/` | `ci.yml` & `nightly-qa.yml` (kept locally because local Git OAuth lacked `workflow` scope to push) |
| `.claude/` & `ECC-DAILY-GUIDE.md` | Local ECC agent rules/commands & helper guide |

---

## 2. 5-Minute Setup on the New Laptop

### Step 1: Clone the exact branch & install dependencies
```powershell
git clone https://github.com/Vishal-8155/Mobile-Service.git -b audit/pre-launch
cd Mobile-Service
npm ci
npx prisma generate
```

*(If deploying AWS CDK from the new laptop, also run `cd aws && npm ci && cd ..`.)*

### Step 2: Extract this ZIP into `Mobile-Service\`
Extract the contents of `trade-laptop-transfer.zip` directly into the `Mobile-Service\` root folder so `.env`, `prisma\pgdata\`, `public\uploads\`, `.github\workflows\`, `.claude\`, and `ECC-DAILY-GUIDE.md` land in the repo root.
*(You can delete `README-LAPTOP-TRANSFER.md` afterward or keep it locally.)*

### Step 3: Verify Offline Local Dev (`localhost:3000`)
**Important:** `.env` points `DATABASE_URL` / `DIRECT_URL` to **live Supabase** by default. To work safely against offline `prisma/pgdata` instead, override `DATABASE_URL` & `DIRECT_URL` in the terminal running Next.js:

```powershell
# Terminal 1 — Start local offline Postgres (with your synced phones)
npm run db:local
```

```powershell
# Terminal 2 — Point Next dev to local PGlite (127.0.0.1:5432)
$env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/postgres?schema=public&sslmode=disable&pgbouncer=true&connection_limit=1"
$env:DIRECT_URL   = "postgresql://postgres:postgres@127.0.0.1:5432/postgres?schema=public&sslmode=disable"
npm run dev
```

*(Never run `npx prisma db push` or `npx prisma db seed` unless `$env:DATABASE_URL` & `$env:DIRECT_URL` are explicitly set to `127.0.0.1:5432`, or it will target live Supabase.)*

---

## 3. Re-Authenticating Optional CLIs on the New Laptop

1. **GitHub Push:** Sign into GitHub CLI / Git Credential Manager. To push `.github/workflows/*.yml`, authenticate with `workflow` scope or upload them via GitHub Web UI.
2. **Vercel CLI (account `tradekart1622-7285`, team `trad-e`, projects `trade-marketplace`, `trade-ops-admin`, and `trade-delivery-rider`):**
   ```powershell
   npm i -g vercel
   vercel login
   vercel project ls --scope trad-e
   ```
3. **AWS CLI / CDK (`TradeBackendStack` in `ap-southeast-2`, Account `872738227504`):**
   ```powershell
   aws login --profile trade-mobiles --region ap-southeast-2
   ```
4. **Codebase Memory MCP (if installed on the new laptop):**
   Run `index_repository(repo_path="<new-repo-path>", mode="full")` after cloning/pulling.

---

## 4. Useful Commands

- **Unit + Integration + Security + Concurrency Tests (`55` checks):**
  ```powershell
  npx tsx --test tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts tests/concurrency/*.test.ts
  ```
- **Typecheck & Lint:**
  ```powershell
  npx tsc --noEmit
  npm run lint
  ```
- **Playwright E2E (`327` specs — run only against local PGlite on `127.0.0.1:5432`):**
  ```powershell
  npm run test:e2e:install
  npm run test:e2e:auth
  npm run test:e2e
  ```
