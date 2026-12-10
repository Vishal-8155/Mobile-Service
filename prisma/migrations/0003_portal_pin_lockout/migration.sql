-- Add Portal PIN brute-force lockout fields (T-005)
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "portalPinAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "portalPinLockedUntil" TIMESTAMP(3);
