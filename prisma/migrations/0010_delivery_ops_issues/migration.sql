-- Add FAILED value to OrderStatus enum
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'FAILED';

-- Create delivery issue enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DeliveryIssueStage') THEN
    CREATE TYPE "DeliveryIssueStage" AS ENUM ('PICKUP', 'TRANSIT', 'HANDOVER');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DeliveryIssueStatus') THEN
    CREATE TYPE "DeliveryIssueStatus" AS ENUM ('OPEN', 'RESOLVED');
  END IF;
END
$$;

-- Add lifecycle timestamps and failure reason to Order
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveryAcceptedAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "inTransitAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveryFailedAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "failureReason" TEXT;

-- Create DeliveryIssue table
CREATE TABLE IF NOT EXISTS "DeliveryIssue" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "stage" "DeliveryIssueStage" NOT NULL DEFAULT 'PICKUP',
  "issueType" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "markedFailed" BOOLEAN NOT NULL DEFAULT false,
  "status" "DeliveryIssueStatus" NOT NULL DEFAULT 'OPEN',
  "adminNote" TEXT,
  "resolvedBy" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryIssue_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryIssue_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DeliveryIssue_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "DeliveryIssue_orderId_createdAt_idx" ON "DeliveryIssue"("orderId", "createdAt");
CREATE INDEX IF NOT EXISTS "DeliveryIssue_reporterId_createdAt_idx" ON "DeliveryIssue"("reporterId", "createdAt");
CREATE INDEX IF NOT EXISTS "DeliveryIssue_status_createdAt_idx" ON "DeliveryIssue"("status", "createdAt");
