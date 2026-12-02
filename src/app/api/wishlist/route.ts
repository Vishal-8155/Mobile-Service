import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { calcDiscountPercent } from "@/lib/format";
import { getAvailableCountMap } from "@/lib/inventory";

export async function GET() {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const items = await prisma.wishlistItem.findMany({
    where: { userId: user.id },
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          title: true,
          ram: true,
          storage: true,
          color: true,
          conditionGrade: true,
          batteryHealth: true,
          mrp: true,
          sellingPrice: true,
          promoPrice: true,
          warrantyMonths: true,
          status: true,
          brand: { select: { name: true, slug: true } },
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
            take: 1,
            select: { url: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const stockMap = await getAvailableCountMap(items.map((i) => i.productId));

  return NextResponse.json({
    items: items.map((i) => ({
      id: i.id,
      productId: i.productId,
      product: {
        ...i.product,
        availableStock: stockMap.get(i.productId) ?? 0,
        discountPercent: calcDiscountPercent(
          i.product.mrp,
          i.product.promoPrice ?? i.product.sellingPrice
        ),
      },
    })),
  });
}

const toggleSchema = z.object({ productId: z.string().min(1) });

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: {
      userId_productId: { userId: user.id, productId: parsed.data.productId },
    },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return NextResponse.json({ wishlisted: false });
  }

  await prisma.wishlistItem.create({
    data: { userId: user.id, productId: parsed.data.productId },
  });
  return NextResponse.json({ wishlisted: true });
}
