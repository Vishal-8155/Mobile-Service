import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { OrderStatus, ReviewStatus } from "@prisma/client";

const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  comment: z.string().min(10, "Please write at least 10 characters").max(1500),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review" },
      { status: 400 }
    );
  }

  let customerId = user.customerId;
  if (!customerId) {
    const cust = await prisma.customer.create({
      data: {
        userId: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || `999${Date.now().toString().slice(-7)}`,
      },
    });
    customerId = cust.id;
  }

  // Only verified buyers get isVerifiedBuyer = true!
  const verifiedOrder = await prisma.order.findFirst({
    where: {
      customerId,
      status: OrderStatus.DELIVERED,
      items: { some: { productId: parsed.data.productId } },
    },
    select: { id: true },
  });

  const review = await prisma.review.create({
    data: {
      productId: parsed.data.productId,
      customerId,
      orderId: verifiedOrder?.id ?? null,
      rating: parsed.data.rating,
      title: parsed.data.title || null,
      comment: parsed.data.comment,
      isVerifiedBuyer: Boolean(verifiedOrder),
      status: ReviewStatus.PENDING,
    },
  });

  return NextResponse.json(
    {
      review,
      message: "Thank you! Your review has been submitted for moderation.",
    },
    { status: 201 }
  );
}
