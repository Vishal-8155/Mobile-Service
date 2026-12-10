-- Drop reversible credential ciphertext columns (T-003)
ALTER TABLE "User"
  DROP COLUMN IF EXISTS "portalPinEnc",
  DROP COLUMN IF EXISTS "passwordEnc";
