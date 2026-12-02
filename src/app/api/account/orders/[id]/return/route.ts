import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { OrderStatus } from "@prisma/client";
import { createAdminNotification } from "@/lib/activity";

const returnSchema = z.object({
  reason: z.string().min(3).max(200),
  description: z.string().max(1000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = returnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid return reason" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order || (order.userId !== user.id && order.customerId !== user.customerId)) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.status !== OrderStatus.DELIVERED) {
    return NextResponse.json(
      { error: "Return requests can only be filed for delivered orders." },
      { status: 400 }
    );
  }

  const currentHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  const ret = await prisma.$transaction(async (tx) => {
    const created = await tx.returnRequest.create({
      data: {
        orderId: order.id,
        customerId: order.customerId,
        reason: parsed.data.reason,
        description: parsed.data.description || null,
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.RETURN_REQUESTED,
        statusHistory: [
          ...currentHistory,
          {
            status: OrderStatus.RETURN_REQUESTED,
            note: `Return requested: ${parsed.data.reason}`,
            timestamp: new Date().toISOString(),
            by: user.name,
          },
        ],
      },
    });
    return created;
  });

  await createAdminNotification({
    title: `Return Requested: ${order.orderNumber}`,
    message: `${user.name} requested a return (${parsed.data.reason}).`,
    type: "ORDER",
    link: `/admin/orders/${order.id}`,
  });

  return NextResponse.json({ returnRequest: ret }, { status: 201 });
}
