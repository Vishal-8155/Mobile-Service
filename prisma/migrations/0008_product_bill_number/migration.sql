-- Add optional bill/invoice number on Product
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "billNumber" TEXT;
