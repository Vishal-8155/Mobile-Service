import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { CouponType } from "@prisma/client";

const schema = z.object({
  code: z.string().min(2).trim().toUpperCase(),
  subtotal: z.number().min(0),
  productIds: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid coupon code." }, { status: 400 });
    }

    const { code, subtotal, productIds } = parsed.data;
    const coupon = await prisma.coupon.findUnique({ where: { code } });

    if (!coupon || !coupon.isActive) {
      return NextResponse.json({ error: "Invalid or inactive coupon code." }, { status: 400 });
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) {
      return NextResponse.json({ error: "This coupon is not active yet." }, { status: 400 });
    }
    if (coupon.expiresAt && coupon.expiresAt < now) {
      return NextResponse.json({ error: "This coupon has expired." }, { status: 400 });
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json({ error: "Coupon usage limit reached." }, { status: 400 });
    }
    if (subtotal < coupon.minOrderAmount) {
      return NextResponse.json(
        {
          error: `Minimum order of ₹${coupon.minOrderAmount.toLocaleString("en-IN")} required for ${coupon.code}.`,
        },
        { status: 400 }
      );
    }

    if (coupon.productId && productIds && !productIds.includes(coupon.productId)) {
      return NextResponse.json(
        { error: "This coupon applies to a specific smartphone not in your cart." },
        { status: 400 }
      );
    }

    if (coupon.brandId && productIds && productIds.length > 0) {
      const matchingBrandCount = await prisma.product.count({
        where: { id: { in: productIds }, brandId: coupon.brandId },
      });
      if (matchingBrandCount === 0) {
        return NextResponse.json(
          { error: "This coupon is only valid for a specific brand." },
          { status: 400 }
        );
      }
    }

    let discountAmount =
      coupon.discountType === CouponType.PERCENTAGE
        ? Math.round((subtotal * coupon.discountValue) / 100)
        : coupon.discountValue;

    if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
      discountAmount = coupon.maxDiscount;
    }
    discountAmount = Math.min(discountAmount, subtotal);

    return NextResponse.json({
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
      },
    });
  } catch (err) {
    console.error("Coupon validation error:", err);
    return NextResponse.json({ error: "Unable to validate coupon." }, { status: 500 });
  }
}
