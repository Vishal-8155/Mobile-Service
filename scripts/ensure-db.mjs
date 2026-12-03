import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

async function ensureBudgetCatalog() {
  const prisma = new PrismaClient();
  try {
    const budgetSeeded = await prisma.product.findUnique({
      where: { slug: "xiaomi-redmi-12c-64gb-matte-black" },
      select: { id: true },
    });
    if (budgetSeeded) {
      return;
    }
  } finally {
    await prisma.$disconnect();
  }

  console.log("[ensure-db] Budget ₹4k–₹20k catalog missing; running prisma/seed.ts...");
  execSync("npx tsx prisma/seed.ts", {
    stdio: "inherit",
    timeout: 60_000,
  });
  console.log("[ensure-db] Budget catalog seeded.");
}

async function main() {
  if (!process.env.VERCEL && !process.env.RUN_DB_SYNC) {
    return;
  }

  if (!process.env.DATABASE_URL && !process.env.DIRECT_URL) {
    console.log("[ensure-db] No database URL configured, skipping schema sync.");
    return;
  }

  let pushed = false;
  try {
    console.log("[ensure-db] Running prisma db push...");
    execSync("npx prisma db push --skip-generate", {
      stdio: "inherit",
      timeout: 30_000,
    });
    console.log("[ensure-db] prisma db push completed.");
    pushed = true;
  } catch (err) {
    console.warn(
      "[ensure-db] prisma db push failed, applying additive column fallback via DATABASE_URL:",
      err instanceof Error ? err.message : String(err)
    );
  }

  if (!pushed) {
    const prisma = new PrismaClient();
    try {
      const statements = [
        `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "idProofPhoto" TEXT`,
        `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "shopBackPhoto" TEXT`,
        `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "cashAdminPhone" TEXT`,
        `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "cashVerifiedAt" TIMESTAMP(3)`,
        `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "acceptedTermsAt" TIMESTAMP(3)`,
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT NOT NULL DEFAULT 'COD'`,
        `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING'`,
        `CREATE TABLE IF NOT EXISTS "MobileSpec" (
          "id" TEXT NOT NULL,
          "brandSlug" TEXT NOT NULL,
          "modelName" TEXT NOT NULL,
          "ramOptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
          "storageOptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
          "specifications" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "MobileSpec_pkey" PRIMARY KEY ("id")
        )`,
        `CREATE UNIQUE INDEX IF NOT EXISTS "MobileSpec_brandSlug_modelName_key" ON "MobileSpec"("brandSlug", "modelName")`,
        `CREATE INDEX IF NOT EXISTS "MobileSpec_brandSlug_idx" ON "MobileSpec"("brandSlug")`,
      ];
      for (const sql of statements) {
        await prisma.$executeRawUnsafe(sql);
      }
      console.log("[ensure-db] Additive User columns ensured.");
    } finally {
      await prisma.$disconnect();
    }
  }

  await ensureBudgetCatalog();
}

main().catch((err) => {
  console.error("[ensure-db] Fatal error:", err);
  process.exit(1);
});
