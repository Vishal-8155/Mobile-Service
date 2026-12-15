import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";
import { canTransitionOrder } from "@/backend/lib/order-ledger";
import { notifyOrderTransitCourier } from "@/backend/lib/courier";

const statusSchema = z.object({
  status: z.enum(["IN_TRANSIT", "HANDOVER_PENDING"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status update" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      buyer: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.deliveryPartnerId !== auth.user.id) {
    return NextResponse.json(
      { error: "You are not assigned to this delivery" },
      { status: 403 }
    );
  }

  if (!canTransitionOrder(order.status, "HANDOVER_PENDING") || order.status !== "COLLECTED") {
    return NextResponse.json(
      { error: "Order must be picked up (COLLECTED) before marking In Transit" },
      { status: 409 }
    );
  }

  const partnerName = auth.user.name;

  const updated = await prisma.$transaction(async (tx) => {
    const claim = await tx.order.updateMany({
      where: {
        id: order.id,
        deliveryPartnerId: auth.user.id,
        status: "COLLECTED",
      },
      data: {
        status: "HANDOVER_PENDING",
        inTransitAt: new Date(),
      },
    });
    if (claim.count === 0) {
      throw new Error("CONFLICT");
    }

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "IN_TRANSIT",
        message: `${partnerName} marked the order In Transit / Handover Pending and is heading to the buyer shop.`,
        actorName: partnerName,
      },
    });

    await tx.notification.create({
      data: {
        userId: order.buyerId,
        title: "Out for Delivery — Keep Handover OTP Ready",
        message: `${partnerName} is in transit with ${order.productTitle} (${order.orderNumber}). Open the order to view your Handover OTP.`,
        link: `/orders/${order.id}`,
      },
    });

    return tx.order.findUnique({ where: { id: order.id } });
  });

  notifyOrderTransitCourier({
    recipient: order.buyer,
    role: "BUYER",
    order,
    stage: "IN_TRANSIT",
    riderName: partnerName,
  });

  return NextResponse.json({ order: updated });
}
