import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { DeliveryStatus, OrderStatus } from "@prisma/client";
import { maskPhone } from "@/lib/format";
import { logActivity } from "@/lib/activity";

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_DELIVERIES);
  if (errorResponse || !user) return errorResponse!;

  const canViewAll = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_ALL_DELIVERIES
  );
  const canSeePhone = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_CUSTOMER_PHONES
  );

  const where =
    !canViewAll && user.employeeId
      ? { assignedStaffId: user.employeeId }
      : {};

  const [deliveries, deliveryStaff] = await Promise.all([
    prisma.delivery.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            shippingName: true,
            shippingPhone: true,
            shippingLine1: true,
            shippingLine2: true,
            shippingCity: true,
            shippingState: true,
            shippingPincode: true,
            totalAmount: true,
            paymentMethod: true,
            paymentStatus: true,
            status: true,
            items: { select: { productTitle: true, quantity: true } },
          },
        },
        assignedStaff: {
          include: { user: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.employee.findMany({
      where: { isActive: true },
      include: { user: { select: { name: true } }, role: { select: { name: true, displayName: true } } },
    }),
  ]);

  return NextResponse.json({
    deliveries: deliveries.map((d) => ({
      ...d,
      order: {
        ...d.order,
        shippingPhone: canSeePhone
          ? d.order.shippingPhone
          : maskPhone(d.order.shippingPhone),
      },
    })),
    staff: deliveryStaff.map((s) => ({
      id: s.id,
      name: s.user.name,
      roleName: s.role.name,
      roleDisplayName: s.role.displayName,
    })),
    canViewAll,
  });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_DELIVERIES);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const { deliveryId, assignedStaffId, status, courierName, trackingNumber, trackingUrl, estimatedDate, proofUrl, notes } =
    body;

  if (!deliveryId) {
    return NextResponse.json({ error: "deliveryId required" }, { status: 400 });
  }

  const existing = await prisma.delivery.findUnique({
    where: { id: deliveryId },
    include: { order: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Delivery not found" }, { status: 404 });
  }

  const canViewAll = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_ALL_DELIVERIES
  );
  if (!canViewAll && existing.assignedStaffId !== user.employeeId) {
    return NextResponse.json(
      { error: "You can only update deliveries assigned to you." },
      { status: 403 }
    );
  }

  const hist = Array.isArray(existing.history) ? existing.history : [];
  const nextStatus = status as DeliveryStatus | undefined;

  const updated = await prisma.$transaction(async (tx) => {
    const del = await tx.delivery.update({
      where: { id: deliveryId },
      data: {
        ...(assignedStaffId !== undefined && canViewAll && {
          assignedStaffId: assignedStaffId || null,
        }),
        ...(nextStatus && { status: nextStatus }),
        ...(courierName !== undefined && { courierName }),
        ...(trackingNumber !== undefined && { trackingNumber }),
        ...(trackingUrl !== undefined && { trackingUrl }),
        ...(estimatedDate !== undefined && {
          estimatedDate: estimatedDate ? new Date(estimatedDate) : null,
        }),
        ...(proofUrl !== undefined && { proofUrl }),
        ...(notes !== undefined && { notes }),
        ...(nextStatus === DeliveryStatus.DELIVERED ? { deliveredAt: new Date() } : {}),
        ...(nextStatus && nextStatus !== existing.status
          ? {
              history: [
                ...hist,
                {
                  status: nextStatus,
                  note: notes || `Delivery status: ${nextStatus.replaceAll("_", " ")}`,
                  timestamp: new Date().toISOString(),
                  by: user.name,
                },
              ],
            }
          : {}),
      },
    });

    // Sync parent Order status for key delivery milestones
    if (nextStatus === DeliveryStatus.PICKED_UP || nextStatus === DeliveryStatus.IN_TRANSIT) {
      await tx.order.update({
        where: { id: existing.orderId },
        data: { status: OrderStatus.SHIPPED },
      });
    } else if (nextStatus === DeliveryStatus.OUT_FOR_DELIVERY) {
      await tx.order.update({
        where: { id: existing.orderId },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
      });
    } else if (nextStatus === DeliveryStatus.DELIVERED) {
      await tx.order.update({
        where: { id: existing.orderId },
        data: {
          status: OrderStatus.DELIVERED,
          paymentStatus: "PAID",
        },
      });
    }

    return del;
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "DELIVERY_UPDATED",
    entityType: "DELIVERY",
    entityId: deliveryId,
    summary: `Updated delivery for ${existing.order.orderNumber}${nextStatus ? ` to ${nextStatus}` : ""}`,
  });

  return NextResponse.json({ delivery: updated });
}
