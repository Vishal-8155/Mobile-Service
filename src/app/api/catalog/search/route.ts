import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { isAdminRole, isDealerUnlocked, requireActiveUserApi } from "@/backend/lib/auth";

export async function GET(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ items: [] });
  }

  // Check trade_dealer_unlocked so Display mode does not expose wholesale prices.
  const dealerUnlocked = await isDealerUnlocked(auth.user);

  const excludeSellerFilter = !isAdminRole(auth.user.accountType)
    ? { sellerId: { not: auth.user.id } }
    : {};

  const products = await prisma.product.findMany({
    where: {
      status: "PUBLISHED",
      ...excludeSellerFilter,
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { modelName: { contains: q, mode: "insensitive" } },
        { ram: { contains: q, mode: "insensitive" } },
        { storage: { contains: q, mode: "insensitive" } },
        { networkType: { contains: q, mode: "insensitive" } },
        { brand: { name: { contains: q, mode: "insensitive" } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: {
      id: true,
      slug: true,
      title: true,
      modelName: true,
      ram: true,
      storage: true,
      networkType: true,
      price: true,
      brand: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
    },
  });

  return NextResponse.json(
    {
      items: products.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        modelName: p.modelName,
        ram: p.ram,
        storage: p.storage,
        networkType: p.networkType,
        price: dealerUnlocked ? p.price : null,
        brandName: p.brand.name,
        imageUrl: p.images[0]?.url || null,
      })),
    },
    { headers: { "Cache-Control": "private, max-age=30" } }
  );
}
