import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { CouponType } from "@prisma/client";
import { logActivity } from "@/lib/activity";

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_COUPONS);
  if (errorResponse || !user) return errorResponse!;

  const [coupons, brands, products] = await Promise.all([
    prisma.coupon.findMany({
      include: {
        brand: { select: { id: true, name: true } },
        product: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.brand.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }),
  ]);

  return NextResponse.json({ coupons, brands, products });
}

const couponSchema = z.object({
  code: z.string().min(3).max(30).trim().toUpperCase(),
  description: z.string().max(200).optional().nullable(),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: z.number().int().min(1),
  minOrderAmount: z.number().int().min(0).default(0),
  maxDiscount: z.number().int().min(1).optional().nullable(),
  brandId: z.string().optional().nullable(),
  productId: z.string().optional().nullable(),
  usageLimit: z.number().int().min(1).optional().nullable(),
  startsAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_COUPONS);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid coupon data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const existing = await prisma.coupon.findUnique({ where: { code: d.code } });
  if (existing) {
    return NextResponse.json({ error: "Coupon code already exists." }, { status: 409 });
  }

  const coupon = await prisma.coupon.create({
    data: {
      code: d.code,
      description: d.description || null,
      discountType: d.discountType as CouponType,
      discountValue: d.discountValue,
      minOrderAmount: d.minOrderAmount,
      maxDiscount: d.maxDiscount || null,
      brandId: d.brandId || null,
      productId: d.productId || null,
      usageLimit: d.usageLimit || null,
      startsAt: d.startsAt ? new Date(d.startsAt) : null,
      expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
      isActive: d.isActive,
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "COUPON_CREATED",
    entityType: "COUPON",
    entityId: coupon.id,
    summary: `Created coupon ${coupon.code}`,
  });

  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_COUPONS);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Coupon ID required" }, { status: 400 });
  }

  const coupon = await prisma.coupon.update({
    where: { id: body.id },
    data: {
      ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
    },
  });

  return NextResponse.json({ coupon });
}

export async function DELETE(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_COUPONS);
  if (errorResponse || !user) return errorResponse!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Coupon ID required" }, { status: 400 });

  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
