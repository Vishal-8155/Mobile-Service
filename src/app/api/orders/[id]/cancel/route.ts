import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { isAdminRole, requireActiveUserApi } from "@/backend/lib/auth";
import { getMarketplaceOrderUrl, getRiderOrderUrl, notifyAccountAlertCourier } from "@/backend/lib/courier";

const cancelSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

const PRE_PICKUP_STATUSES = new Set([
  "RECEIVED",
  "PICKUP_ASSIGNED",
  "PICKUP_VERIFICATION_PENDING",
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // Optional body
  }

  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid cancel reason" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      buyerId: true,
      sellerId: true,
      productId: true,
      deliveryPartnerId: true,
      status: true,
      pickupVerifiedAt: true,
      productTitle: true,
      buyer: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
      seller: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
      deliveryPartner: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const isBuyer = order.buyerId === auth.user.id;
  const isAdmin = isAdminRole(auth.user.accountType);
  if (!isBuyer && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!PRE_PICKUP_STATUSES.has(order.status) || order.pickupVerifiedAt) {
    return NextResponse.json(
      {
        error:
          "Order cannot be cancelled after the delivery partner has picked up the mobile.",
      },
      { status: 409 }
    );
  }

  const reason =
    parsed.data.reason || (isBuyer ? "Cancelled by buyer before pickup" : "Cancelled by admin");

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["RECEIVED", "PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING"] },
        pickupVerifiedAt: null,
      },
      data: {
        status: "CANCELLED",
        cancelReason: reason,
      },
    });
    if (claimed.count !== 1) {
      throw new Error("CONFLICT");
    }

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "ORDER_CANCELLED",
        message: `Order cancelled before pickup. Reason: ${reason}`,
        actorName: auth.user.shopName || auth.user.name,
      },
    });

    const existingLedger = await tx.ledgerEntry.findMany({
      where: { orderId: order.id },
      select: { userId: true, entryType: true, direction: true, amountPaise: true },
    });
    if (existingLedger.length > 0) {
      await tx.ledgerEntry.createMany({
        data: existingLedger.map((entry) => ({
          orderId: order.id,
          userId: entry.userId,
          entryType: `${entry.entryType}_REVERSAL`,
          direction: entry.direction === "DEBIT" ? "CREDIT" : "DEBIT",
          amountPaise: entry.amountPaise,
          note: `Reversal for cancelled order ${order.orderNumber}: ${reason}`,
        })),
      });
    }

    if (order.productId) {
      await tx.product.updateMany({
        where: { id: order.productId, status: "RESERVED" },
        data: { status: "PUBLISHED" },
      });
    }
  });

  const notifications = [
    {
      userId: order.sellerId,
      title: "Order Cancelled",
      message: `Order ${order.orderNumber} (${order.productTitle}) was cancelled before pickup. Your listing is live again.`,
      link: `/orders/${order.id}`,
    },
  ];
  if (order.deliveryPartnerId) {
    notifications.push({
      userId: order.deliveryPartnerId,
      title: "Assigned Pickup Cancelled",
      message: `Order ${order.orderNumber} (${order.productTitle}) was cancelled before pickup.`,
      link: `/delivery`,
    });
  }
  await prisma.notification.createMany({ data: notifications });

  void notifyAccountAlertCourier({
    recipient: order.seller,
    subjectLine: `Order Cancelled: ${order.orderNumber}`,
    headline: "Order Cancelled Before Pickup",
    messageBody: `Order ${order.orderNumber} (${order.productTitle}) was cancelled before pickup. Your listing is live again.`,
    highlightBox: `Reason: ${reason}`,
    ctaLabel: "View Order",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `cancel-seller-${order.id}`,
    tags: ["orders", "cancelled", "seller"],
  });

  void notifyAccountAlertCourier({
    recipient: order.buyer,
    subjectLine: `Order Cancelled: ${order.orderNumber}`,
    headline: "Order Cancelled",
    messageBody: `Your COD order ${order.orderNumber} (${order.productTitle}) has been cancelled before pickup.`,
    highlightBox: `Reason: ${reason}`,
    ctaLabel: "View Order",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `cancel-buyer-${order.id}`,
    tags: ["orders", "cancelled", "buyer"],
  });

  if (order.deliveryPartner) {
    void notifyAccountAlertCourier({
      recipient: order.deliveryPartner,
      subjectLine: `Assigned Pickup Cancelled: ${order.orderNumber}`,
      headline: "Assigned Pickup Cancelled",
      messageBody: `Order ${order.orderNumber} (${order.productTitle}) was cancelled before pickup. You do not need to collect this device.`,
      highlightBox: `Reason: ${reason}`,
      ctaLabel: "Open Order",
      ctaUrl: getRiderOrderUrl(order.id),
      idempotencyKey: `cancel-rider-${order.id}`,
      tags: ["orders", "cancelled", "rider"],
    });
  }

  return NextResponse.json({ status: "CANCELLED" });
}
