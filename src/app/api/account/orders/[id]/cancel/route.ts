import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { InventoryStatus, MovementType, OrderStatus } from "@prisma/client";
import { syncProductStockStatus } from "@/lib/inventory";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const reason = typeof body.reason === "string" ? body.reason : "Cancelled by customer";

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });

  if (!order || (order.userId !== user.id && order.customerId !== user.customerId)) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const cancellable: OrderStatus[] = [
    OrderStatus.ORDER_PLACED,
    OrderStatus.PAYMENT_CONFIRMED,
    OrderStatus.PROCESSING,
  ];
  if (!cancellable.includes(order.status)) {
    return NextResponse.json(
      { error: "Orders that are already packed or shipped cannot be cancelled directly. Please request a return after delivery." },
      { status: 400 }
    );
  }

  const currentHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CANCELLED,
        cancelReason: reason,
        statusHistory: [
          ...currentHistory,
          {
            status: OrderStatus.CANCELLED,
            note: reason,
            timestamp: new Date().toISOString(),
            by: user.name,
          },
        ],
      },
    });

    for (const item of order.items) {
      if (item.inventoryUnitId) {
        await tx.inventoryUnit.updateMany({
          where: { id: item.inventoryUnitId },
          data: {
            status: InventoryStatus.AVAILABLE,
            reservedUntil: null,
            reservedBySession: null,
            soldAt: null,
          },
        });
        await tx.stockMovement.create({
          data: {
            unitId: item.inventoryUnitId,
            productId: item.productId,
            type: MovementType.RELEASED,
            previousStatus: InventoryStatus.SOLD,
            newStatus: InventoryStatus.AVAILABLE,
            reason: `Order ${order.orderNumber} cancelled by customer`,
            performedById: user.id,
          },
        });
      }
    }
  });

  for (const pid of Array.from(new Set(order.items.map((i) => i.productId)))) {
    await syncProductStockStatus(pid);
  }

  return NextResponse.json({ ok: true });
}
