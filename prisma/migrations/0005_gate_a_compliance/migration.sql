-- T-011, T-012, T-013, T-014: IMEI tracking, Consent logs, Rider emergency contact, and default-deny RLS
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "emergencyContactName" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "riderAgreementAcceptedAt" TIMESTAMP(3);

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "imeiHash" TEXT,
  ADD COLUMN IF NOT EXISTS "imeiLast4" TEXT,
  ADD COLUMN IF NOT EXISTS "imeiCheckStatus" TEXT NOT NULL DEFAULT 'UNCHECKED';

CREATE UNIQUE INDEX IF NOT EXISTS "Product_active_imeiHash_unique"
  ON "Product"("imeiHash")
  WHERE "status" IN ('PENDING_VERIFICATION', 'PUBLISHED', 'RESERVED') AND "imeiHash" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "ImeiCheckLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "productId" TEXT REFERENCES "Product"("id") ON DELETE SET NULL,
  "imeiHash" TEXT NOT NULL,
  "imeiLast4" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "reference" TEXT,
  "checkedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ImeiCheckLog_imeiHash_createdAt_idx" ON "ImeiCheckLog"("imeiHash", "createdAt");
CREATE INDEX IF NOT EXISTS "ImeiCheckLog_productId_idx" ON "ImeiCheckLog"("productId");

CREATE TABLE IF NOT EXISTS "ConsentLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "docType" TEXT NOT NULL,
  "docVersion" TEXT NOT NULL,
  "docSha256" TEXT NOT NULL,
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ipAddress" TEXT,
  "userAgent" TEXT
);
CREATE INDEX IF NOT EXISTS "ConsentLog_userId_docType_acceptedAt_idx" ON "ConsentLog"("userId", "docType", "acceptedAt");

-- T-013: Default-deny Row Level Security on all public tables (Prisma connects as DB owner/service role)
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionRenewal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Brand" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductImage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OtpVerification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MobileSpec" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LedgerEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SellerPayout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RiderCashSettlement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ImeiCheckLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConsentLog" ENABLE ROW LEVEL SECURITY;
