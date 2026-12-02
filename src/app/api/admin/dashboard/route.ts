import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { InventoryStatus, OrderStatus, PaymentStatus, ProductStatus } from "@prisma/client";

function resolveDateRange(range: string | null, fromStr: string | null, toStr: string | null) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = new Date(startOfToday);
  let end = new Date(now);

  if (range === "yesterday") {
    start = new Date(startOfToday);
    start.setDate(start.getDate() - 1);
    end = new Date(startOfToday.getTime() - 1);
  } else if (range === "7d") {
    start.setDate(start.getDate() - 6);
  } else if (range === "30d") {
    start.setDate(start.getDate() - 29);
  } else if (range === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (range === "custom" && fromStr) {
    start = new Date(fromStr);
    if (toStr) {
      end = new Date(toStr);
      end.setHours(23, 59, 59, 999);
    }
  } else {
    // default 30d
    start.setDate(start.getDate() - 29);
  }
  return { start, end, startOfToday };
}

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.VIEW_DASHBOARD);
  if (errorResponse || !user) return errorResponse!;

  const sp = req.nextUrl.searchParams;
  const { start, end, startOfToday } = resolveDateRange(
    sp.get("range"),
    sp.get("from"),
    sp.get("to")
  );
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const canSeeFinancials =
    hasPermission(user.permissions, user.accountType, PERMISSIONS.VIEW_FINANCIAL_REPORTS) ||
    hasPermission(user.permissions, user.accountType, PERMISSIONS.VIEW_PROFIT_MARGINS);

  const [
    allRangeOrders,
    todayOrders,
    monthOrders,
    totalProducts,
    availableStock,
    soldPhones,
    totalCustomers,
    newEnquiries,
    pendingDeliveries,
    returnsCount,
    recentOrders,
    recentEnquiries,
    recentActivity,
    notifications,
    publishedProductsWithUnits,
    brandOrderItems,
    topModels,
  ] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: start, lte: end } },
      select: {
        id: true,
        totalAmount: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      where: {
        createdAt: { gte: startOfToday },
        status: { not: OrderStatus.CANCELLED },
      },
      select: { totalAmount: true },
    }),
    prisma.order.findMany({
      where: {
        createdAt: { gte: startOfMonth },
        status: { not: OrderStatus.CANCELLED },
      },
      select: { totalAmount: true },
    }),
    prisma.product.count({ where: { status: { not: ProductStatus.ARCHIVED } } }),
    prisma.inventoryUnit.count({ where: { status: InventoryStatus.AVAILABLE } }),
    prisma.inventoryUnit.count({ where: { status: InventoryStatus.SOLD } }),
    prisma.customer.count(),
    prisma.enquiry.count({ where: { status: "NEW" } }),
    prisma.delivery.count({
      where: { status: { in: ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY"] } },
    }),
    prisma.returnRequest.count({ where: { status: { in: ["REQUESTED", "APPROVED", "PICKUP_SCHEDULED"] } } }),
    prisma.order.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        shippingName: true,
        totalAmount: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
      },
    }),
    prisma.enquiry.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        enquiryNumber: true,
        customerName: true,
        interestedModel: true,
        status: true,
        source: true,
        createdAt: true,
      },
    }),
    prisma.activityLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        actorName: true,
        actorRole: true,
        action: true,
        summary: true,
        createdAt: true,
      },
    }),
    prisma.notification.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { status: { in: [ProductStatus.PUBLISHED, ProductStatus.OUT_OF_STOCK] } },
      select: {
        id: true,
        title: true,
        sku: true,
        _count: {
          select: {
            units: { where: { status: InventoryStatus.AVAILABLE } },
          },
        },
      },
    }),
    prisma.orderItem.findMany({
      where: { order: { status: { not: OrderStatus.CANCELLED } } },
      select: {
        totalPrice: true,
        quantity: true,
        product: { select: { brand: { select: { name: true } } } },
      },
    }),
    prisma.product.findMany({
      where: { status: { not: ProductStatus.ARCHIVED } },
      orderBy: { salesCount: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        salesCount: true,
        sellingPrice: true,
        brand: { select: { name: true } },
      },
    }),
  ]);

  const nonCancelled = allRangeOrders.filter((o) => o.status !== OrderStatus.CANCELLED);
  const totalRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
  const todaySales = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
  const monthlySales = monthOrders.reduce((s, o) => s + o.totalAmount, 0);
  const pendingStatuses = new Set<OrderStatus>([
    OrderStatus.ORDER_PLACED,
    OrderStatus.PAYMENT_CONFIRMED,
    OrderStatus.PROCESSING,
    OrderStatus.QUALITY_CHECK,
    OrderStatus.PACKED,
  ]);
  const pendingOrders = allRangeOrders.filter((o) =>
    pendingStatuses.has(o.status)
  ).length;
  const deliveredOrders = allRangeOrders.filter(
    (o) => o.status === OrderStatus.DELIVERED
  ).length;
  const cancelledOrders = allRangeOrders.filter(
    (o) => o.status === OrderStatus.CANCELLED
  ).length;

  const lowStockProducts = publishedProductsWithUnits
    .filter((p) => p._count.units <= 1)
    .map((p) => ({
      id: p.id,
      title: p.title,
      sku: p.sku,
      available: p._count.units,
    }));

  // Group revenue by day for chart
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of nonCancelled) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const cur = dailyMap.get(key) ?? { date: key, revenue: 0, orders: 0 };
    cur.revenue += o.totalAmount;
    cur.orders += 1;
    dailyMap.set(key, cur);
  }
  const revenueSeries = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Order status distribution
  const statusMap = new Map<string, number>();
  for (const o of allRangeOrders) {
    statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1);
  }

  // Brand breakdown
  const brandMap = new Map<string, { brand: string; units: number; revenue: number }>();
  for (const item of brandOrderItems) {
    const b = item.product.brand.name;
    const cur = brandMap.get(b) ?? { brand: b, units: 0, revenue: 0 };
    cur.units += item.quantity;
    cur.revenue += item.totalPrice;
    brandMap.set(b, cur);
  }

  // Inventory status breakdown
  const invGroups = await prisma.inventoryUnit.groupBy({
    by: ["status"],
    _count: { _all: true },
  });

  return NextResponse.json({
    canSeeFinancials,
    stats: {
      totalRevenue: canSeeFinancials ? totalRevenue : null,
      todaySales: canSeeFinancials ? todaySales : null,
      monthlySales: canSeeFinancials ? monthlySales : null,
      totalOrders: allRangeOrders.length,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      totalProducts,
      availableStock,
      lowStockCount: lowStockProducts.length,
      soldPhones,
      totalCustomers,
      newEnquiries,
      pendingDeliveries,
      returnsCount,
      paidOrdersCount: allRangeOrders.filter((o) => o.paymentStatus === PaymentStatus.PAID).length,
    },
    charts: {
      revenueSeries: canSeeFinancials
        ? revenueSeries
        : revenueSeries.map((r) => ({ date: r.date, revenue: 0, orders: r.orders })),
      orderStatusDistribution: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      bestSellingBrands: Array.from(brandMap.values())
        .sort((a, b) => b.units - a.units)
        .slice(0, 6),
      bestSellingModels: topModels,
      inventoryDistribution: invGroups.map((g) => ({
        status: g.status,
        count: g._count._all,
      })),
    },
    lowStockProducts,
    recentOrders,
    recentEnquiries,
    recentActivity,
    notifications,
  });
}
