import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { ReviewStatus } from "@prisma/client";
import { logActivity } from "@/lib/activity";
import { invalidateCatalogCache } from "@/lib/storefront-cache";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_REVIEWS);
  if (errorResponse || !user) return errorResponse!;

  const statusParam = req.nextUrl.searchParams.get("status");
  const reviews = await prisma.review.findMany({
    where:
      statusParam && statusParam !== "ALL"
        ? { status: statusParam as ReviewStatus }
        : undefined,
    include: {
      product: { select: { id: true, title: true, slug: true } },
      customer: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return NextResponse.json({ reviews });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_REVIEWS);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const { reviewId, status, adminReply } = body as {
    reviewId: string;
    status?: ReviewStatus;
    adminReply?: string;
  };

  if (!reviewId) {
    return NextResponse.json({ error: "reviewId required" }, { status: 400 });
  }

  const review = await prisma.review.update({
    where: { id: reviewId },
    data: {
      ...(status && { status }),
      ...(adminReply !== undefined && {
        adminReply: adminReply || null,
        repliedAt: adminReply ? new Date() : null,
      }),
    },
  });

  // Recompute product ratingAvg & reviewCount for APPROVED reviews
  const agg = await prisma.review.aggregate({
    where: { productId: review.productId, status: ReviewStatus.APPROVED },
    _avg: { rating: true },
    _count: { _all: true },
  });

  await prisma.product.update({
    where: { id: review.productId },
    data: {
      ratingAvg: Number((agg._avg.rating ?? 0).toFixed(2)),
      reviewCount: agg._count._all,
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "REVIEW_MODERATED",
    entityType: "REVIEW",
    entityId: review.id,
    summary: `Moderated review (${status ?? "reply"})`,
  });

  invalidateCatalogCache();
  return NextResponse.json({ review });
}
