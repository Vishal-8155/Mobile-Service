-- Add product videos array to Product for photo + video mobile listings
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "videos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
