import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { effectiveSubscriptionStatus } from "@/backend/lib/subscription";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import {
  AdminOverviewClient,
  type OverviewActivityItem,
  type OverviewOrderRow,
  type OverviewSeriesPoint,
} from "@/frontend/components/admin/AdminOverviewClient";
import { ORDER_STATUS_STYLES, SUBSCRIPTION_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Operations Overview",
};

function formatRelativeTime(date: Date, now: Date): string {
  const diffSec = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function calcDelta(current: number, previous: number): string {
  if (previous <= 0) return current > 0 ? "+100%" : "0%";
  const pct = ((current - previous) / previous) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const sp = await searchParams;
  const daysParam: "7" | "30" | "all" =
    sp.days === "7" ? "7" : sp.days === "all" ? "all" : "30";

  const admin = await requireAdminPage();
  const now = new Date();
  const soon = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  const windowDays = daysParam === "7" ? 7 : daysParam === "30" ? 30 : 90;
  const periodStart =
    daysParam === "all"
      ? new Date(0)
      : new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const prevStart = new Date(periodStart.getTime() - windowDays * 24 * 60 * 60 * 1000);

  const [
    totalOwners,
    prevOwners,
    subscriptions,
    pendingListings,
    incompleteShops,
    allOrdersInPeriod,
    prevOrders,
    recentUsers,
    recentOrders,
    auditLogs,
    orderEvents,
  ] = await Promise.all([
    prisma.user.count({ where: { accountType: "USER" } }),
    daysParam !== "all"
      ? prisma.user.count({
          where: { accountType: "USER", createdAt: { lt: periodStart } },
        })
      : Promise.resolve(0),
    prisma.subscription.findMany({
      select: { status: true, expiryDate: true, createdAt: true },
    }),
    prisma.product.count({ where: { status: "PENDING_VERIFICATION" } }),
    prisma.user.count({
      where: {
        accountType: "USER",
        OR: [{ address: null }, { address: "" }, { qcFrontPhoto: null }],
      },
    }),
    prisma.order.findMany({
      where: daysParam === "all" ? undefined : { createdAt: { gte: periodStart } },
      select: {
        id: true,
        status: true,
        buyerTotal: true,
        price: true,
        createdAt: true,
      },
    }),
    daysParam !== "all"
      ? prisma.order.findMany({
          where: { createdAt: { gte: prevStart, lt: periodStart } },
          select: { buyerTotal: true, price: true },
        })
      : Promise.resolve([]),
    prisma.user.findMany({
      where: { accountType: "USER" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        shopName: true,
        username: true,
        subscription: { select: { status: true, expiryDate: true } },
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        orderNumber: true,
        productTitle: true,
        buyerTotal: true,
        price: true,
        status: true,
        returnStatus: true,
        buyer: { select: { shopName: true } },
        seller: { select: { shopName: true } },
      },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        actorName: true,
        action: true,
        targetType: true,
        createdAt: true,
      },
    }),
    prisma.orderEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        message: true,
        orderId: true,
        createdAt: true,
      },
    }),
  ]);

  let activeShops = 0;
  let attentionSubs = 0;
  for (const s of subscriptions) {
    const eff = effectiveSubscriptionStatus(s, now);
    if (eff === "ACTIVE") {
      activeShops += 1;
      if (s.expiryDate <= soon) attentionSubs += 1;
    } else {
      attentionSubs += 1;
    }
  }

  const gmvTotal = allOrdersInPeriod.reduce(
    (sum, o) => sum + (o.buyerTotal > 0 ? o.buyerTotal : o.price),
    0
  );
  const prevGmv = prevOrders.reduce(
    (sum, o) => sum + (o.buyerTotal > 0 ? o.buyerTotal : o.price),
    0
  );

  // Build 8 chart buckets across the selected window
  const bucketCount = 8;
  const chartStart =
    daysParam === "all"
      ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      : periodStart;
  const spanMs = Math.max(1, now.getTime() - chartStart.getTime());
  const stepMs = spanMs / bucketCount;
  const series: OverviewSeriesPoint[] = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = new Date(chartStart.getTime() + i * stepMs);
    const bEnd = new Date(chartStart.getTime() + (i + 1) * stepMs);
    const inBucket = allOrdersInPeriod.filter(
      (o) => o.createdAt >= bStart && o.createdAt <= bEnd
    );
    const shopsInBucket = subscriptions.filter((s) => s.createdAt <= bEnd).length;
    return {
      dateLabel: bEnd.toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
      orders: inBucket.length,
      gmv: inBucket.reduce(
        (sum, o) => sum + (o.buyerTotal > 0 ? o.buyerTotal : o.price),
        0
      ),
      shops: shopsInBucket,
    };
  });

  // Merge recent audit logs + order events
  const mergedActivity: Array<OverviewActivityItem & { at: number }> = [
    ...auditLogs.map((a) => ({
      id: `audit-${a.id}`,
      title: `${a.actorName}: ${a.action.replace(/_/g, " ").toLowerCase()} (${a.targetType})`,
      timeAgo: formatRelativeTime(a.createdAt, now),
      tone: "sky" as const,
      href: "/admin/reports",
      at: a.createdAt.getTime(),
    })),
    ...orderEvents.map((e) => ({
      id: `evt-${e.id}`,
      title: e.message,
      timeAgo: formatRelativeTime(e.createdAt, now),
      tone: "emerald" as const,
      href: `/admin/orders/${e.orderId}`,
      at: e.createdAt.getTime(),
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);

  // Funnel counts
  const placedCount = allOrdersInPeriod.length;
  const assignedCount = allOrdersInPeriod.filter((o) =>
    ["PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING", "COLLECTED", "HANDOVER_PENDING", "COMPLETED"].includes(o.status)
  ).length;
  const transitCount = allOrdersInPeriod.filter((o) =>
    ["COLLECTED", "HANDOVER_PENDING", "COMPLETED"].includes(o.status)
  ).length;
  const deliveredCount = allOrdersInPeriod.filter((o) => o.status === "COMPLETED").length;
  const pctOf = (n: number) =>
    placedCount > 0 ? Math.round((n / placedCount) * 100) : 0;

  const ordersNeedingAction = recentOrders.filter(
    (o) =>
      o.status === "RECEIVED" ||
      o.status === "PICKUP_ASSIGNED" ||
      o.returnStatus === "REQUESTED"
  ).length;

  const mappedOrders: OverviewOrderRow[] = recentOrders.map((o) => {
    const st = ORDER_STATUS_STYLES[o.status] ?? {
      label: o.status,
      badgeClass: "border-zinc-200 bg-zinc-50 text-zinc-700",
    };
    const bucket: OverviewOrderRow["bucket"] =
      o.status === "COMPLETED"
        ? "DELIVERED"
        : o.status === "CANCELLED"
          ? "CANCELLED"
          : o.status === "COLLECTED" || o.status === "HANDOVER_PENDING"
            ? "IN_TRANSIT"
            : "PENDING";
    const nextActionLabel =
      o.status === "RECEIVED"
        ? "Assign Pickup"
        : o.status === "PICKUP_ASSIGNED"
          ? "Track Pickup"
          : o.status === "COLLECTED" || o.status === "HANDOVER_PENDING"
            ? "Verify Handover"
            : "View Order";
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      sellerShop: o.seller.shopName,
      buyerShop: o.buyer.shopName,
      productTitle: o.productTitle,
      amount: o.buyerTotal > 0 ? o.buyerTotal : o.price,
      status: o.status,
      statusLabel: st.label,
      statusBadgeClass: st.badgeClass,
      bucket,
      nextActionLabel,
    };
  });

  const mappedUsers = recentUsers.map((u) => {
    const eff = u.subscription
      ? effectiveSubscriptionStatus(u.subscription, now)
      : "EXPIRED";
    const subStyle = SUBSCRIPTION_STATUS_STYLES[eff];
    return {
      id: u.id,
      shopName: u.shopName,
      name: u.name,
      username: u.username,
      subLabel: subStyle.label,
      subBadgeClass: subStyle.badgeClass,
    };
  });

  return (
    <AdminShell user={admin} activePath="/admin">
      <AdminOverviewClient
        days={daysParam}
        kpis={{
          activeShops,
          totalOwners,
          ordersCount: allOrdersInPeriod.length,
          gmvTotal,
          shopsDelta: daysParam === "all" ? "Active" : activeShops > 0 ? "+100%" : "0%",
          ownersDelta: daysParam === "all" ? "Total" : calcDelta(totalOwners, prevOwners),
          ordersDelta:
            daysParam === "all"
              ? "Total"
              : calcDelta(allOrdersInPeriod.length, prevOrders.length),
          gmvDelta: daysParam === "all" ? "Total" : calcDelta(gmvTotal, prevGmv),
        }}
        series={series}
        activities={mergedActivity.map((item) => ({
          id: item.id,
          title: item.title,
          timeAgo: item.timeAgo,
          tone: item.tone,
          href: item.href,
        }))}
        queues={{
          ordersNeedingAction,
          pendingListings,
          incompleteShops,
          attentionSubs,
        }}
        funnel={[
          { label: "Placed", count: placedCount, pct: placedCount > 0 ? 100 : 0 },
          { label: "Pickup Assigned", count: assignedCount, pct: pctOf(assignedCount) },
          { label: "In Transit", count: transitCount, pct: pctOf(transitCount) },
          { label: "Delivered", count: deliveredCount, pct: pctOf(deliveredCount) },
        ]}
        orders={mappedOrders}
        users={mappedUsers}
      />
    </AdminShell>
  );
}
