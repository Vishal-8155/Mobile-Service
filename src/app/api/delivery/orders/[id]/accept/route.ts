import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.deliveryPartnerId !== auth.user.id) {
    return NextResponse.json(
      { error: "You are not assigned to this delivery" },
      { status: 403 }
    );
  }

  if (order.status !== "PICKUP_ASSIGNED") {
    return NextResponse.json(
      { error: "Order is not awaiting pickup acceptance" },
      { status: 409 }
    );
  }

  const partnerName = auth.user.name;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.notification.createMany({
      data: [
        {
          userId: order.sellerId,
          title: "Delivery Agent Out for Pickup!",
          message: `${partnerName} confirmed pickup for ${order.productTitle} (${order.orderNumber}). Keep your Pickup OTP ready.`,
          link: `/orders/${order.id}`,
        },
        {
          userId: order.buyerId,
          title: "Delivery Agent Out for Pickup!",
          message: `${partnerName} is on the way to pick up ${order.productTitle} (${order.orderNumber}) from the seller.`,
          link: `/orders/${order.id}`,
        },
      ],
    });

    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "PICKUP_VERIFICATION_PENDING",
        deliveryAcceptedAt: new Date(),
        events: {
          create: {
            type: "OUT_FOR_PICKUP",
            message: `${partnerName} accepted the order and is out for pickup.`,
            actorName: partnerName,
          },
        },
      },
    });
  });

  return NextResponse.json({ order: updated });
}
