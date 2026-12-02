import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { InventoryStatus, OrderStatus } from "@prisma/client";

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.VIEW_ANALYTICS);
  if (errorResponse || !user) return errorResponse!;

  const canSeeFinancial = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_FINANCIAL_REPORTS
  );

  const [orders, units, enquiries, deliveries, employees, returns, refunds] =
    await Promise.all([
      prisma.order.findMany({
        include: {
          items: {
            include: {
              product: { select: { brand: { select: { name: true } }, purchasePrice: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.inventoryUnit.findMany({
        include: { product: { select: { sellingPrice: true, brand: { select: { name: true } } } } },
      }),
      prisma.enquiry.findMany({
        include: { assignedTo: { include: { user: { select: { name: true } } } } },
      }),
      prisma.delivery.findMany({
        include: { assignedStaff: { include: { user: { select: { name: true } } } } },
      }),
      prisma.employee.findMany({
        include: { user: { select: { name: true } }, role: { select: { displayName: true } } },
      }),
      prisma.returnRequest.findMany(),
      prisma.refund.findMany(),
    ]);

  const validOrders = orders.filter((o) => o.status !== OrderStatus.CANCELLED);
  const grossRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalCost = validOrders.reduce(
    (s, o) =>
      s +
      o.items.reduce(
        (is, item) => is + (item.product?.purchasePrice ?? 0) * item.quantity,
        0
      ),
    0
  );
  const netProfit = grossRevenue - totalCost;

  // Inventory valuation
  const availableUnits = units.filter((u) => u.status === InventoryStatus.AVAILABLE);
  const inventoryRetailValue = availableUnits.reduce(
    (s, u) => s + u.product.sellingPrice,
    0
  );
  const inventoryCostValue = availableUnits.reduce((s, u) => s + u.purchasePrice, 0);

  // Brand performance
  const brandPerf = new Map<
    string,
    { brand: string; unitsSold: number; revenue: number; profit: number }
  >();
  for (const o of validOrders) {
    for (const item of o.items) {
      const bName = item.product?.brand?.name ?? "Other";
      const cur = brandPerf.get(bName) ?? {
        brand: bName,
        unitsSold: 0,
        revenue: 0,
        profit: 0,
      };
      cur.unitsSold += item.quantity;
      cur.revenue += item.totalPrice;
      cur.profit +=
        item.totalPrice - (item.product?.purchasePrice ?? 0) * item.quantity;
      brandPerf.set(bName, cur);
    }
  }

  // Employee performance (orders & enquiries)
  const empPerf = employees.map((e) => {
    const handledOrders = orders.filter((o) => o.assignedEmployeeId === e.id).length;
    const assignedEnq = enquiries.filter((enq) => enq.assignedToId === e.id);
    const convertedEnq = assignedEnq.filter((enq) => enq.status === "CONVERTED").length;
    const completedDeliveries = deliveries.filter(
      (d) => d.assignedStaffId === e.id && d.status === "DELIVERED"
    ).length;
    return {
      id: e.id,
      name: e.user.name,
      role: e.role.displayName,
      handledOrders,
      assignedEnquiries: assignedEnq.length,
      convertedEnquiries: convertedEnq,
      completedDeliveries,
    };
  });

  // Monthly revenue (last 6 months)
  const monthlyMap = new Map<string, { month: string; revenue: number; orders: number }>();
  for (const o of validOrders) {
    const key = o.createdAt.toISOString().slice(0, 7);
    const cur = monthlyMap.get(key) ?? { month: key, revenue: 0, orders: 0 };
    cur.revenue += o.totalAmount;
    cur.orders += 1;
    monthlyMap.set(key, cur);
  }

  return NextResponse.json({
    canSeeFinancial,
    overview: {
      totalOrders: orders.length,
      validOrders: validOrders.length,
      grossRevenue: canSeeFinancial ? grossRevenue : null,
      totalCost: canSeeFinancial ? totalCost : null,
      netProfit: canSeeFinancial ? netProfit : null,
      inventoryAvailableCount: availableUnits.length,
      inventoryRetailValue: canSeeFinancial ? inventoryRetailValue : null,
      inventoryCostValue: canSeeFinancial ? inventoryCostValue : null,
      totalEnquiries: enquiries.length,
      convertedEnquiries: enquiries.filter((e) => e.status === "CONVERTED").length,
      totalReturns: returns.length,
      totalRefundsAmount: canSeeFinancial
        ? refunds.reduce((s, r) => s + r.amount, 0)
        : null,
      deliveredCount: deliveries.filter((d) => d.status === "DELIVERED").length,
      totalDeliveries: deliveries.length,
    },
    brandPerformance: Array.from(brandPerf.values()).map((b) => ({
      brand: b.brand,
      unitsSold: b.unitsSold,
      revenue: canSeeFinancial ? b.revenue : null,
      profit: canSeeFinancial ? b.profit : null,
    })),
    monthlySeries: Array.from(monthlyMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((m) => ({
        month: m.month,
        orders: m.orders,
        revenue: canSeeFinancial ? m.revenue : 0,
      })),
    employeePerformance: empPerf,
  });
}
