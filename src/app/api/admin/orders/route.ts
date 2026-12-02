import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { maskEmail, maskPhone } from "@/lib/format";
import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { logActivity } from "@/lib/activity";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.VIEW_ORDERS);
  if (errorResponse || !user) return errorResponse!;

  const canSeePhone = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_CUSTOMER_PHONES
  );

  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim();
  const status = sp.get("status");
  const paymentStatus = sp.get("paymentStatus");
  const from = sp.get("from");
  const to = sp.get("to");

  const where: Prisma.OrderWhereInput = {};
  if (status && status !== "ALL") where.status = status as OrderStatus;
  if (paymentStatus && paymentStatus !== "ALL")
    where.paymentStatus = paymentStatus as PaymentStatus;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }
  if (q) {
    where.OR = [
      { orderNumber: { contains: q, mode: "insensitive" } },
      { shippingName: { contains: q, mode: "insensitive" } },
      ...(canSeePhone ? [{ shippingPhone: { contains: q } }] : []),
    ];
  }

  const [orders, employees] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        items: { select: { id: true, productTitle: true, quantity: true, unitPrice: true } },
        assignedEmployee: {
          select: { id: true, employeeCode: true, user: { select: { name: true } } },
        },
        delivery: {
          select: { id: true, status: true, assignedStaffId: true, trackingNumber: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.employee.findMany({
      where: { isActive: true },
      include: { user: { select: { name: true } }, role: { select: { displayName: true } } },
    }),
  ]);

  return NextResponse.json({
    orders: orders.map((o) => ({
      ...o,
      shippingPhone: canSeePhone ? o.shippingPhone : maskPhone(o.shippingPhone),
      shippingEmail: canSeePhone ? o.shippingEmail : maskEmail(o.shippingEmail),
    })),
    employees: employees.map((e) => ({
      id: e.id,
      name: e.user.name,
      role: e.role.displayName,
      employeeCode: e.employeeCode,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.EDIT_ORDERS);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const { orderIds, status } = body as { orderIds?: string[]; status?: OrderStatus };
  if (!Array.isArray(orderIds) || orderIds.length === 0 || !status) {
    return NextResponse.json({ error: "orderIds and status required" }, { status: 400 });
  }

  await prisma.order.updateMany({
    where: { id: { in: orderIds } },
    data: { status },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "ORDERS_BULK_UPDATED",
    entityType: "ORDER",
    summary: `Bulk updated ${orderIds.length} orders to ${status}`,
  });

  return NextResponse.json({ ok: true });
}
