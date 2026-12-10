-- T-008, T-009, T-010: Scoped idempotency, active product uniqueness, ledger immutability, seller payouts & rider cash settlements
DROP INDEX IF EXISTS "Order_idempotencyKey_key";
CREATE UNIQUE INDEX IF NOT EXISTS "Order_buyerId_idempotencyKey_key" ON "Order"("buyerId", "idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "Order_active_product_unique" ON "Order"("productId") WHERE "status" <> 'CANCELLED' AND "productId" IS NOT NULL;

DO $$ BEGIN
  CREATE TYPE "SellerPayoutStatus" AS ENUM ('HELD', 'READY', 'PAID', 'CLAWED_BACK');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "SellerPayout" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "orderId" TEXT NOT NULL UNIQUE REFERENCES "Order"("id") ON DELETE RESTRICT,
  "sellerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "amountPaise" INTEGER NOT NULL,
  "holdUntil" TIMESTAMP(3) NOT NULL,
  "status" "SellerPayoutStatus" NOT NULL DEFAULT 'HELD',
  "paidAt" TIMESTAMP(3),
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SellerPayout_sellerId_status_idx" ON "SellerPayout"("sellerId", "status");
CREATE INDEX IF NOT EXISTS "SellerPayout_status_holdUntil_idx" ON "SellerPayout"("status", "holdUntil");

CREATE TABLE IF NOT EXISTS "RiderCashSettlement" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "riderId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "amountPaise" INTEGER NOT NULL,
  "reference" TEXT,
  "recordedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "RiderCashSettlement_riderId_createdAt_idx" ON "RiderCashSettlement"("riderId", "createdAt");

CREATE OR REPLACE FUNCTION prevent_ledger_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'LedgerEntry rows are append-only and cannot be updated or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "ledger_entry_immutable" ON "LedgerEntry";
CREATE TRIGGER "ledger_entry_immutable"
  BEFORE UPDATE OR DELETE ON "LedgerEntry"
  FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
