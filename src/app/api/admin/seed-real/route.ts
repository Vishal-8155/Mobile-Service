import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireOwnerApi } from "@/backend/lib/auth";
import { replaceCatalogWithRealDevices } from "@/backend/lib/real-devices";

// Safety gate: this endpoint replaces the entire catalog with seeded data.
// It must only be reachable in non-production environments,
// and only when ALLOW_DESTRUCTIVE_ADMIN="true" is explicitly set.
const isDestructiveAllowed =
  process.env.ALLOW_DESTRUCTIVE_ADMIN === "true" &&
  process.env.VERCEL_ENV !== "production" &&
  process.env.NODE_ENV !== "production";

const bodySchema = z.object({
  confirm: z.literal("SEED_REAL_3"),
});

export async function POST(req: Request) {
  if (!isDestructiveAllowed) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const auth = await requireOwnerApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Confirmation 'SEED_REAL_3' is required" },
      { status: 400 }
    );
  }

  const products = await replaceCatalogWithRealDevices(prisma, auth.user.id);
  return NextResponse.json({ ok: true, count: products.length, products });
}
