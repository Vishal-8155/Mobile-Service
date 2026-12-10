# Runbook: Storage Outage (Supabase Storage / Photo Uploads)

**Severity:** P1 · **Owner:** On-call Founder · **Impact:** Phone listings, KYC, rider live selfies, and return photo proof fail

## 1. Symptoms
- `/api/upload` returns `500 Image upload failed` or `413 FUNCTION_PAYLOAD_TOO_LARGE`.
- Product/return/selfie images fail to load (`404`/`502` from `*.supabase.co/storage/v1/...`).

## 2. Immediate Triage
1. Check `status.supabase.com` for Storage outage in `ap-south-1`.
2. Check **Supabase Dashboard → Storage → Usage**:
   - Did the project hit the **1 GB Free** storage limit or **5 GB Free** egress limit?
3. Check **Vercel → Logs** for `/api/upload`:
   - `413` before function execution → User uploaded > 4.5 MB photo (Vercel body cap).
   - `EROFS: read-only file system` → `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_URL` is missing in Vercel env, causing `/api/upload` to fall back to `public/uploads/`.
   - `Invalid key` / `403` → `SUPABASE_SERVICE_ROLE_KEY` rotated/invalid.

## 3. Mitigation & Fix
- **Quota hit:** Upgrade to Supabase Pro (100 GB storage, 250 GB egress) immediately.
- **Missing env var:** Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=trade-uploads` in Vercel and redeploy.
- **413 Payload Too Large:** Instruct riders/dealers to reduce camera resolution temporarily; long-term fix is client-side compression + direct signed-URL upload to Supabase Storage.

## 4. Verify
- Upload a test < 2 MB JPG via `/sell` or `/delivery/profile` and verify it renders in the UI.
