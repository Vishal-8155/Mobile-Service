import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { maskEmail, maskPhone } from "@/lib/format";
import {
  DeliveryStatus,
  InventoryStatus,
  MovementType,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
  ReturnStatus,
} from "@prisma/client";
import { logActivity } from "@/lib/activity";
import { syncProductStockStatus } from "@/lib/inventory";
import { sendWhatsAppMessage } from "@/lib/integrations";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.VIEW_ORDERS);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const canSeePhone = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_CUSTOMER_PHONES
  );
  const canSeeImei = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_IMEI
  );

  const [order, employees] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: {
            inventoryUnit: {
              select: { id: true, unitCode: true, imei: true, status: true },
            },
          },
        },
        payments: true,
        delivery: {
          include: {
            assignedStaff: { include: { user: { select: { name: true } } } },
          },
        },
        returns: true,
        refunds: true,
        assignedEmployee: { include: { user: { select: { name: true } } } },
      },
    }),
    prisma.employee.findMany({
      where: { isActive: true },
      include: { user: { select: { name: true } }, role: { select: { name: true, displayName: true } } },
    }),
  ]);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({
    order: {
      ...order,
      shippingPhone: canSeePhone ? order.shippingPhone : maskPhone(order.shippingPhone),
      shippingEmail: canSeePhone ? order.shippingEmail : maskEmail(order.shippingEmail),
      customer: {
        ...order.customer,
        phone: canSeePhone ? order.customer.phone : maskPhone(order.customer.phone),
        email: canSeePhone ? order.customer.email : maskEmail(order.customer.email),
      },
      items: order.items.map((i) => ({
        ...i,
        inventoryUnit: i.inventoryUnit
          ? {
              ...i.inventoryUnit,
              imei: canSeeImei ? i.inventoryUnit.imei : "RESTRICTED",
            }
          : null,
      })),
    },
    employees: employees.map((e) => ({
      id: e.id,
      name: e.user.name,
      roleName: e.role.name,
      roleDisplayName: e.role.displayName,
    })),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.EDIT_ORDERS);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, delivery: true },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const body = await req.json();

  // Refund processing requires PROCESS_REFUNDS
  if (body.action === "RECORD_REFUND") {
    if (!hasPermission(user.permissions, user.accountType, PERMISSIONS.PROCESS_REFUNDS)) {
      return NextResponse.json(
        { error: "Forbidden: missing process_refunds permission" },
        { status: 403 }
      );
    }

    const amount = Number(body.amount || order.totalAmount);
    const refund = await prisma.$transaction(async (tx) => {
      const r = await tx.refund.create({
        data: {
          orderId: order.id,
          returnRequestId: body.returnRequestId || null,
          amount,
          method: body.method || "ORIGINAL_PAYMENT",
          referenceId: body.referenceId || null,
          status: RefundStatus.PROCESSED,
          reason: body.reason || "Order refund processed",
          processedById: user.id,
        },
      });
      if (body.returnRequestId) {
        await tx.returnRequest.update({
          where: { id: body.returnRequestId },
          data: { status: ReturnStatus.COMPLETED },
        });
      }
      const hist = Array.isArray(order.statusHistory) ? order.statusHistory : [];
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.REFUNDED,
          paymentStatus:
            amount >= order.totalAmount
              ? PaymentStatus.REFUNDED
              : PaymentStatus.PARTIALLY_REFUNDED,
          statusHistory: [
            ...hist,
            {
              status: OrderStatus.REFUNDED,
              note: `Refund of ₹${amount.toLocaleString("en-IN")} recorded (${body.referenceId || "manual"})`,
              timestamp: new Date().toISOString(),
              by: user.name,
            },
          ],
        },
      });
      return r;
    });

    await logActivity({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.roleDisplayName ?? user.accountType,
      action: "REFUND_RECORDED",
      entityType: "ORDER",
      entityId: order.id,
      summary: `Recorded ₹${amount} refund for order ${order.orderNumber}`,
    });

    return NextResponse.json({ refund });
  }

  if (body.action === "UPDATE_RETURN") {
    if (!hasPermission(user.permissions, user.accountType, PERMISSIONS.PROCESS_REFUNDS)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const ret = await prisma.returnRequest.update({
      where: { id: body.returnRequestId },
      data: {
        status: body.returnStatus as ReturnStatus,
        adminNotes: body.adminNotes || undefined,
      },
    });
    if (body.returnStatus === "RECEIVED" || body.returnStatus === "COMPLETED") {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.RETURNED },
      });
      for (const item of order.items) {
        if (item.inventoryUnitId) {
          await prisma.inventoryUnit.updateMany({
            where: { id: item.inventoryUnitId },
            data: { status: InventoryStatus.RETURNED },
          });
          await prisma.stockMovement.create({
            data: {
              unitId: item.inventoryUnitId,
              productId: item.productId,
              type: MovementType.RETURNED,
              previousStatus: InventoryStatus.SOLD,
              newStatus: InventoryStatus.RETURNED,
              reason: `Customer return received for ${order.orderNumber}`,
              performedById: user.id,
            },
          });
        }
      }
    }
    return NextResponse.json({ returnRequest: ret });
  }

  const nextStatus = body.status as OrderStatus | undefined;
  const hist = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const nextHistory =
    nextStatus && nextStatus !== order.status
      ? [
          ...hist,
          {
            status: nextStatus,
            note: body.statusNote || `Status updated to ${nextStatus.replaceAll("_", " ")}`,
            timestamp: new Date().toISOString(),
            by: user.name,
          },
        ]
      : hist;

  const updated = await prisma.$transaction(async (tx) => {
    const o = await tx.order.update({
      where: { id: order.id },
      data: {
        ...(nextStatus && { status: nextStatus }),
        ...(body.paymentStatus && { paymentStatus: body.paymentStatus as PaymentStatus }),
        ...(body.assignedEmployeeId !== undefined && {
          assignedEmployeeId: body.assignedEmployeeId || null,
        }),
        ...(body.internalNotes !== undefined && { internalNotes: body.internalNotes }),
        statusHistory: nextHistory,
      },
    });

    if (body.deliveryStaffId !== undefined || body.trackingNumber !== undefined || body.courierName !== undefined) {
      await tx.delivery.upsert({
        where: { orderId: order.id },
        update: {
          ...(body.deliveryStaffId !== undefined && {
            assignedStaffId: body.deliveryStaffId || null,
            status: body.deliveryStaffId ? DeliveryStatus.ASSIGNED : DeliveryStatus.PENDING,
          }),
          ...(body.courierName !== undefined && { courierName: body.courierName }),
          ...(body.trackingNumber !== undefined && { trackingNumber: body.trackingNumber }),
        },
        create: {
          orderId: order.id,
          assignedStaffId: body.deliveryStaffId || null,
          courierName: body.courierName || null,
          trackingNumber: body.trackingNumber || null,
          status: body.deliveryStaffId ? DeliveryStatus.ASSIGNED : DeliveryStatus.PENDING,
        },
      });
    }

    if (nextStatus === OrderStatus.CANCELLED && order.status !== OrderStatus.CANCELLED) {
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
              reason: `Order ${order.orderNumber} cancelled by staff`,
              performedById: user.id,
            },
          });
        }
      }
    }

    return o;
  });

  if (nextStatus === OrderStatus.CANCELLED) {
    for (const pid of Array.from(new Set(order.items.map((i) => i.productId)))) {
      await syncProductStockStatus(pid);
    }
  }

  // Optional WhatsApp notification if credentials configured and requested
  let whatsappResult: { sent: boolean; reason?: string } | null = null;
  if (body.notifyWhatsApp && nextStatus) {
    whatsappResult = await sendWhatsAppMessage({
      toPhone: order.shippingPhone,
      message: `Hello ${order.shippingName}, your VeriCell order ${order.orderNumber} status is now: ${nextStatus.replaceAll("_", " ")}.`,
    });
  }

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "ORDER_UPDATED",
    entityType: "ORDER",
    entityId: order.id,
    summary: `Updated order ${order.orderNumber}${nextStatus ? ` (${order.status} → ${nextStatus})` : ""}`,
    previousValue: { status: order.status },
    newValue: { status: updated.status },
  });

  return NextResponse.json({ order: updated, whatsappResult });
}
