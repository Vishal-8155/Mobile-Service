-- Composite price index for catalog sorting & filtering
CREATE INDEX IF NOT EXISTS "Product_status_price_idx" ON "Product"("status", "price");

-- Composite order index for time-windowed dashboard KPIs & funnels
CREATE INDEX IF NOT EXISTS "Order_createdAt_status_idx" ON "Order"("createdAt", "status");

-- Install trigram GIN indexes for fast ILIKE catalog search when supported (Supabase/Postgres)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') THEN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
    CREATE INDEX IF NOT EXISTS "Product_title_trgm_idx" ON "Product" USING GIN ("title" gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS "Product_modelName_trgm_idx" ON "Product" USING GIN ("modelName" gin_trgm_ops);
  END IF;
END
$$;
