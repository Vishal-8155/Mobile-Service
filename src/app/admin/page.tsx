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
  const chartStart =
    daysParam === "all"
      ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      : periodStart;
  const bucketCount = 8;
  const spanMs = Math.max(1, now.getTime() - chartStart.getTime());
  const stepMs = spanMs / bucketCount;
  const bucketEnds = Array.from({ length: bucketCount }, (_, i) =>
    new Date(chartStart.getTime() + (i + 1) * stepMs)
  );

  // Batch queries (<=4 concurrent) to avoid saturating PgBouncer connection_limit=5
  const [totalOwners, prevOwners, pendingListings, incompleteShops] = await Promise.all([
    prisma.user.count({ where: { accountType: "USER" } }),
    daysParam !== "all"
      ? prisma.user.count({
          where: { accountType: "USER", createdAt: { lt: periodStart } },
        })
      : Promise.resolve(0),
    prisma.product.count({ where: { status: "PENDING_VERIFICATION" } }),
    prisma.user.count({
      where: {
        accountType: "USER",
        OR: [{ address: null }, { address: "" }, { qcFrontPhoto: null }],
      },
    }),
  ]);

  const [subSummaryRows, orderKpiRows, prevOrderAgg, orderBucketRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{ active_shops: bigint | number; attention_subs: bigint | number }>
    >`
      SELECT
        COUNT(*) FILTER (WHERE status <> 'CANCELLED' AND "expiryDate" > ${now})::bigint AS active_shops,
        COUNT(*) FILTER (WHERE status = 'CANCELLED' OR "expiryDate" <= ${soon})::bigint AS attention_subs
      FROM "Subscription"
    `,
    prisma.$queryRaw<
      Array<{
        placed_count: bigint | number;
        assigned_count: bigint | number;
        transit_count: bigint | number;
        delivered_count: bigint | number;
        gmv_total: bigint | number;
      }>
    >`
      SELECT
        COUNT(*)::bigint AS placed_count,
        COUNT(*) FILTER (WHERE status IN ('PICKUP_ASSIGNED','PICKUP_VERIFICATION_PENDING','COLLECTED','HANDOVER_PENDING','COMPLETED'))::bigint AS assigned_count,
        COUNT(*) FILTER (WHERE status IN ('COLLECTED','HANDOVER_PENDING','COMPLETED'))::bigint AS transit_count,
        COUNT(*) FILTER (WHERE status = 'COMPLETED')::bigint AS delivered_count,
        COALESCE(SUM(CASE WHEN "buyerTotal" > 0 THEN "buyerTotal" ELSE price END), 0)::bigint AS gmv_total
      FROM "Order"
      WHERE "createdAt" >= ${periodStart}
    `,
    daysParam !== "all"
      ? prisma.$queryRaw<Array<{ prev_gmv: bigint | number; prev_placed: bigint | number }>>`
          SELECT
            COALESCE(SUM(CASE WHEN "buyerTotal" > 0 THEN "buyerTotal" ELSE price END), 0)::bigint AS prev_gmv,
            COUNT(*)::bigint AS prev_placed
          FROM "Order"
          WHERE "createdAt" >= ${prevStart} AND "createdAt" < ${periodStart}
        `
      : Promise.resolve([{ prev_gmv: 0, prev_placed: 0 }]),
    prisma.$queryRaw<
      Array<{
        idx: number;
        order_count: bigint | number;
        bucket_gmv: bigint | number;
        shop_count: bigint | number;
      }>
    >`
      WITH buckets AS (
        SELECT
          gs AS idx,
          (${chartStart}::timestamptz + (gs * (${stepMs}::double precision) / 1000.0) * interval '1 second') AS b_start,
          (${chartStart}::timestamptz + ((gs + 1) * (${stepMs}::double precision) / 1000.0) * interval '1 second') AS b_end
        FROM generate_series(0, 7) AS gs
      )
      SELECT
        b.idx,
        COUNT(o.id)::bigint AS order_count,
        COALESCE(SUM(CASE WHEN o."buyerTotal" > 0 THEN o."buyerTotal" ELSE o.price END), 0)::bigint AS bucket_gmv,
        (SELECT COUNT(*)::bigint FROM "Subscription" s WHERE s."createdAt" <= b.b_end) AS shop_count
      FROM buckets b
      LEFT JOIN "Order" o ON o."createdAt" >= b.b_start AND o."createdAt" <= b.b_end
      GROUP BY b.idx, b.b_end
      ORDER BY b.idx ASC
    `,
  ]);

  const [recentUsers, recentOrders, auditLogs, orderEvents] = await Promise.all([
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

  const activeShops = Number(subSummaryRows[0]?.active_shops ?? 0);
  const attentionSubs = Number(subSummaryRows[0]?.attention_subs ?? 0);

  const gmvTotal = Number(orderKpiRows[0]?.gmv_total ?? 0);
  const prevGmv = Number(prevOrderAgg[0]?.prev_gmv ?? 0);
  const prevPlacedCount = Number(prevOrderAgg[0]?.prev_placed ?? 0);

  const series: OverviewSeriesPoint[] = bucketEnds.map((bEnd, i) => {
    const row = orderBucketRows.find((r) => Number(r.idx) === i);
    return {
      dateLabel: bEnd.toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
      orders: Number(row?.order_count ?? 0),
      gmv: Number(row?.bucket_gmv ?? 0),
      shops: Number(row?.shop_count ?? 0),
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
  const placedCount = Number(orderKpiRows[0]?.placed_count ?? 0);
  const assignedCount = Number(orderKpiRows[0]?.assigned_count ?? 0);
  const transitCount = Number(orderKpiRows[0]?.transit_count ?? 0);
  const deliveredCount = Number(orderKpiRows[0]?.delivered_count ?? 0);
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
          ordersCount: placedCount,
          gmvTotal,
          shopsDelta: daysParam === "all" ? "Active" : activeShops > 0 ? "+100%" : "0%",
          ownersDelta: daysParam === "all" ? "Total" : calcDelta(totalOwners, prevOwners),
          ordersDelta:
            daysParam === "all"
              ? "Total"
              : calcDelta(placedCount, prevPlacedCount),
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
