import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireActiveUserApi } from "@/backend/lib/auth";
import { getAdminOrderUrl, getMarketplaceOrderUrl, notifyAccountAlertCourier } from "@/backend/lib/courier";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const returnSchema = z.object({
  reason: z.string().trim().min(5, "Please explain why you are returning this mobile").max(500),
  notes: z.string().trim().max(500).optional(),
  photoUrl: z.string().trim().max(500).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = returnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid return details" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      buyerId: true,
      status: true,
      handoverVerifiedAt: true,
      returnStatus: true,
      productTitle: true,
      buyer: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.buyerId !== auth.user.id) {
    return NextResponse.json({ error: "Only the buyer can request a return" }, { status: 403 });
  }
  if (order.status !== "COMPLETED") {
    return NextResponse.json(
      { error: "Returns can only be requested for completed orders" },
      { status: 409 }
    );
  }
  if (order.returnStatus !== "NONE") {
    return NextResponse.json(
      { error: "A return request has already been submitted for this order" },
      { status: 409 }
    );
  }

  const deliveredAt = order.handoverVerifiedAt?.getTime() ?? 0;
  if (!deliveredAt || Date.now() - deliveredAt > SEVEN_DAYS_MS) {
    return NextResponse.json(
      { error: "The 7-day checking warranty return window has expired for this order" },
      { status: 409 }
    );
  }

  const updated = await prisma.order.updateMany({
    where: {
      id: order.id,
      status: "COMPLETED",
      returnStatus: "NONE",
    },
    data: {
      returnStatus: "REQUESTED",
      returnReason: parsed.data.reason,
      returnNotes: parsed.data.notes || null,
      returnPhotoUrl: parsed.data.photoUrl || null,
      returnRequestedAt: new Date(),
    },
  });

  if (updated.count !== 1) {
    return NextResponse.json(
      { error: "A return request has already been submitted for this order" },
      { status: 409 }
    );
  }

  await prisma.orderEvent.create({
    data: {
      orderId: order.id,
      type: "RETURN_REQUESTED",
      message: `Buyer requested a 7-day checking warranty return. Reason: ${parsed.data.reason}`,
      actorName: auth.user.shopName || auth.user.name,
    },
  });

  const admins = await prisma.user.findMany({
    where: { accountType: { in: ["OWNER", "SUPER_ADMIN"] }, isActive: true },
    select: { id: true, name: true, email: true, phone: true, shopName: true },
  });
  if (admins.length > 0) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: "New 7-Day Return Request",
        message: `Buyer requested return for ${order.orderNumber} (${order.productTitle}). Review & assign pickup.`,
        link: `/admin/orders/${order.id}`,
      })),
    });
    for (const admin of admins) {
      void notifyAccountAlertCourier({
        recipient: admin,
        subjectLine: `New Return Request: ${order.orderNumber}`,
        headline: "7-Day Return Request Submitted",
        messageBody: `A buyer requested a 7-day warranty return for ${order.productTitle} (${order.orderNumber}). Review evidence and assign return pickup.`,
        highlightBox: `Reason: ${parsed.data.reason}`,
        ctaLabel: "Review Order",
        ctaUrl: getAdminOrderUrl(order.id),
        idempotencyKey: `return-req-admin-${order.id}-${admin.id}`,
        tags: ["returns", "requested", "admin"],
      });
    }
  }

  void notifyAccountAlertCourier({
    recipient: order.buyer,
    subjectLine: `Return Request Received: ${order.orderNumber}`,
    headline: "Return Request Submitted",
    messageBody: `Your 7-day checking warranty return request for ${order.productTitle} (${order.orderNumber}) has been submitted for admin review.`,
    highlightBox: `Reason: ${parsed.data.reason}`,
    ctaLabel: "Track Return Status",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `return-req-buyer-${order.id}`,
    tags: ["returns", "requested", "buyer"],
  });

  return NextResponse.json({ returnStatus: "REQUESTED" });
}
