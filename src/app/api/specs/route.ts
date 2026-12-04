import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireActiveUserApi } from "@/backend/lib/auth";
import { MOBILE_SPECS } from "@/backend/lib/mobile-specs";

export async function GET(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const brandId = searchParams.get("brandId")?.trim() || "";
  const query = searchParams.get("q")?.trim().toLowerCase() || "";

  let brandSlug = "";
  if (brandId) {
    const brand = await prisma.brand.findUnique({
      where: { id: brandId },
      select: { slug: true },
    });
    brandSlug = brand?.slug ?? "";
  }

  const dbSpecs = await prisma.mobileSpec.findMany({
    where: {
      ...(brandSlug ? { brandSlug } : {}),
      ...(query ? { modelName: { contains: query, mode: "insensitive" } } : {}),
    },
    orderBy: { modelName: "asc" },
    take: 8,
  });

  if (dbSpecs.length > 0) {
    return NextResponse.json({ specs: dbSpecs });
  }

  const fallback = MOBILE_SPECS.filter((item) => {
    if (brandSlug && item.brandSlug !== brandSlug) return false;
    if (query && !item.modelName.toLowerCase().includes(query)) return false;
    return true;
  }).slice(0, 8);

  return NextResponse.json({ specs: fallback });
}
