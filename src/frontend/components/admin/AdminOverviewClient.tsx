"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Clock,
  FileCheck2,
  IndianRupee,
  Layers,
  Package,
  Plus,
  Search,
  Store,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { formatINR } from "@/backend/lib/format";

export interface OverviewSeriesPoint {
  dateLabel: string;
  orders: number;
  gmv: number;
  shops: number;
}

export interface OverviewActivityItem {
  id: string;
  title: string;
  timeAgo: string;
  tone: "emerald" | "amber" | "sky" | "zinc";
  href?: string;
}

export interface OverviewOrderRow {
  id: string;
  orderNumber: string;
  sellerShop: string;
  buyerShop: string;
  productTitle: string;
  amount: number;
  status: string;
  statusLabel: string;
  statusBadgeClass: string;
  bucket: "PENDING" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";
  nextActionLabel: string;
}

export interface OverviewUserRow {
  id: string;
  shopName: string;
  name: string;
  username: string;
  subLabel: string;
  subBadgeClass: string;
}

export interface OverviewFunnelStep {
  label: string;
  count: number;
  pct: number;
}

export interface OverviewProps {
  days: "7" | "30" | "all";
  kpis: {
    activeShops: number;
    totalOwners: number;
    ordersCount: number;
    gmvTotal: number;
    shopsDelta: string;
    ownersDelta: string;
    ordersDelta: string;
    gmvDelta: string;
  };
  series: OverviewSeriesPoint[];
  activities: OverviewActivityItem[];
  queues: {
    ordersNeedingAction: number;
    pendingListings: number;
    incompleteShops: number;
    attentionSubs: number;
  };
  funnel: OverviewFunnelStep[];
  orders: OverviewOrderRow[];
  users: OverviewUserRow[];
}

export function AdminOverviewClient({
  days,
  kpis,
  series,
  activities,
  queues,
  funnel,
  orders,
  users,
}: OverviewProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [chartMetric, setChartMetric] = useState<"orders" | "gmv" | "shops">("orders");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [bottomTab, setBottomTab] = useState<"orders" | "users">("orders");
  const [orderBucket, setOrderBucket] = useState<
    "ALL" | "PENDING" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED"
  >("ALL");

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderBucket !== "ALL" && o.bucket !== orderBucket) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.sellerShop.toLowerCase().includes(q) ||
        o.buyerShop.toLowerCase().includes(q) ||
        o.productTitle.toLowerCase().includes(q)
      );
    });
  }, [orders, orderBucket, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.shopName.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const bucketCounts = useMemo(() => {
    return {
      ALL: orders.length,
      PENDING: orders.filter((o) => o.bucket === "PENDING").length,
      IN_TRANSIT: orders.filter((o) => o.bucket === "IN_TRANSIT").length,
      DELIVERED: orders.filter((o) => o.bucket === "DELIVERED").length,
      CANCELLED: orders.filter((o) => o.bucket === "CANCELLED").length,
    };
  }, [orders]);

  // SVG chart geometry
  const chartW = 560;
  const chartH = 165;
  const padX = 28;
  const padY = 18;
  const values = series.map((pt) => pt[chartMetric]);
  const maxVal = Math.max(1, ...values);
  const points = series.map((pt, idx) => {
    const x =
      series.length <= 1
        ? chartW / 2
        : padX + (idx / (series.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (pt[chartMetric] / maxVal) * (chartH - padY * 2);
    return { x, y, pt, val: pt[chartMetric] };
  });
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(chartH - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(chartH - padY).toFixed(1)} Z`
      : "";

  const activeHover =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points[points.length - 1] ?? null;

  const periodLabel =
    days === "7" ? "vs previous 7 days" : days === "30" ? "vs previous 30 days" : "all time";

  return (
    <div className="space-y-5">
      <section aria-label="Action queue shortcuts" className="rounded-2xl border border-emerald-200 bg-white p-4">
        <h2 className="text-sm font-bold text-zinc-900">Action queue</h2>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          <Link href="/admin/orders?status=RECEIVED" className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Unassigned orders</Link>
          <Link href="/admin/listings?status=pending" className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">Listings awaiting review ({queues.pendingListings})</Link>
          <Link href="/admin/orders?status=RETURNS" className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Returns</Link>
          <Link href="/admin/orders?status=ISSUES" className="rounded-lg bg-zinc-100 px-3 py-2 text-zinc-800">Delivery issues</Link>
        </div>
      </section>
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Operations
          </h1>
          <p className="text-xs text-zinc-500">
            Run, review, and resolve TRADe operations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative inline-flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-zinc-500" />
            <select
              aria-label="Time range"
              value={days}
              onChange={(e) => router.push(`/admin?days=${e.target.value}`)}
              className="h-9 rounded-xl border border-zinc-200 bg-white pl-8 pr-7 text-xs font-medium text-zinc-700 outline-none focus:border-emerald-600"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="all">All time</option>
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) {
                router.push(`/admin/orders?q=${encodeURIComponent(searchQuery.trim())}`);
              }
            }}
            className="relative flex-1 sm:w-64 sm:flex-none"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search orders, shops, users..."
              className="h-9 w-full rounded-xl border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-emerald-600"
            />
          </form>

          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setCreateOpen((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Create
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>
            {createOpen && (
              <div className="absolute right-0 z-20 mt-1.5 w-44 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg">
                <Link
                  href="/admin/listings/new"
                  onClick={() => setCreateOpen(false)}
                  className="block rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  + New Listing
                </Link>
                <Link
                  href="/admin/users"
                  onClick={() => setCreateOpen(false)}
                  className="block rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  + New Shop Owner
                </Link>
                <Link
                  href="/admin/delivery"
                  onClick={() => setCreateOpen(false)}
                  className="block rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  + New Delivery Rider
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          {
            label: "Active Shops",
            value: kpis.activeShops.toLocaleString("en-IN"),
            delta: kpis.shopsDelta,
            icon: Store,
          },
          {
            label: "Shop Owners",
            value: kpis.totalOwners.toLocaleString("en-IN"),
            delta: kpis.ownersDelta,
            icon: Users,
          },
          {
            label: "Orders",
            value: kpis.ordersCount.toLocaleString("en-IN"),
            delta: kpis.ordersDelta,
            icon: Package,
          },
          {
            label: "GMV",
            value: formatINR(kpis.gmvTotal),
            delta: kpis.gmvDelta,
            icon: IndianRupee,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span>{card.label}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
                <span className="tabular-nums text-xl font-bold text-zinc-900 sm:text-2xl">
                  {card.value}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <TrendingUp className="h-3 w-3" />
                  {card.delta}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">{periodLabel}</p>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Chart + Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                <Package className="h-4 w-4 text-emerald-700" />
                Orders over time
              </h2>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="tabular-nums text-xl font-bold text-zinc-900">
                  {chartMetric === "gmv"
                    ? formatINR(kpis.gmvTotal)
                    : chartMetric === "shops"
                      ? kpis.activeShops.toLocaleString("en-IN")
                      : kpis.ordersCount.toLocaleString("en-IN")}
                </span>
                <span className="text-xs font-semibold text-emerald-700">
                  {chartMetric === "gmv"
                    ? kpis.gmvDelta
                    : chartMetric === "shops"
                      ? kpis.shopsDelta
                      : kpis.ordersDelta}{" "}
                  <span className="font-normal text-zinc-400">{periodLabel}</span>
                </span>
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
              {(
                [
                  ["orders", "Orders"],
                  ["gmv", "GMV"],
                  ["shops", "Shops"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setChartMetric(key)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    chartMetric === key
                      ? "bg-emerald-700 text-white shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-4">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-44 w-full overflow-visible"
              role="img"
              aria-label="Operations trend chart"
            >
              <defs>
                <linearGradient id="tradeChartFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((step) => {
                const y = chartH - padY - step * (chartH - padY * 2);
                return (
                  <line
                    key={step}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="#E4E4E7"
                    strokeDasharray="3 3"
                  />
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#tradeChartFill)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#047857"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((p, idx) => (
                <g key={p.pt.dateLabel}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={activeHover === p ? 5 : 3}
                    fill={activeHover === p ? "#047857" : "#10B981"}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <rect
                    x={p.x - 16}
                    y={0}
                    width={32}
                    height={chartH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                </g>
              ))}
            </svg>

            {activeHover && (
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <span>
                  {series[0]?.dateLabel} — {series[series.length - 1]?.dateLabel}
                </span>
                <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-medium text-zinc-800">
                  {activeHover.pt.dateLabel}:{" "}
                  {chartMetric === "gmv"
                    ? formatINR(activeHover.val)
                    : `${activeHover.val} ${chartMetric}`}
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
              <Zap className="h-4 w-4 text-emerald-700" />
              Recent admin activity
            </h2>
            <Link
              href="/admin/activity"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View all
            </Link>
          </div>

          {activities.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              No recent activity recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {activities.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        item.tone === "emerald"
                          ? "bg-emerald-500"
                          : item.tone === "amber"
                            ? "bg-amber-500"
                            : item.tone === "sky"
                              ? "bg-sky-500"
                              : "bg-zinc-400"
                      }`}
                    />
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="truncate font-medium text-zinc-800 hover:text-emerald-700"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <span className="truncate font-medium text-zinc-800">
                        {item.title}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-zinc-400">
                    {item.timeAgo}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Prioritized Work Queues */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-zinc-900">
          <Layers className="h-4 w-4 text-emerald-700" />
          Prioritized work queues
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Orders needing action",
              count: queues.ordersNeedingAction,
              href: "/admin/orders",
              tone: "border-amber-200 bg-amber-50/70 text-amber-800",
              icon: Clock,
            },
            {
              label: "Listings awaiting review",
              count: queues.pendingListings,
              href: "/admin/listings",
              tone: "border-emerald-200 bg-emerald-50/70 text-emerald-800",
              icon: FileCheck2,
            },
            {
              label: "Shop details incomplete",
              count: queues.incompleteShops,
              href: "/admin/users",
              tone: "border-teal-200 bg-teal-50/70 text-teal-800",
              icon: Store,
            },
            {
              label: "Subscriptions needing attention",
              count: queues.attentionSubs,
              href: "/admin/users",
              tone: "border-sky-200 bg-sky-50/70 text-sky-800",
              icon: Users,
            },
          ].map((q) => {
            const Icon = q.icon;
            return (
              <Link
                key={q.label}
                href={q.href}
                className={`flex items-center justify-between rounded-xl border p-3.5 transition hover:shadow-xs ${q.tone}`}
              >
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium">
                    <Icon className="h-3.5 w-3.5" />
                    {q.label}
                  </p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-zinc-900">
                    {q.count}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 opacity-70" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bottom Tabs: Orders | Users */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-200">
          <button
            type="button"
            onClick={() => setBottomTab("orders")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition ${
              bottomTab === "orders"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Orders
          </button>
          <button
            type="button"
            onClick={() => setBottomTab("users")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition ${
              bottomTab === "users"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Users
          </button>
        </div>

        {bottomTab === "orders" ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Order Status Funnel */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-zinc-900">
                <Clock className="h-4 w-4 text-emerald-700" />
                Order status funnel
              </h3>
              <div className="space-y-2.5">
                {funnel.map((step, i) => {
                  const bgShades = [
                    "bg-emerald-50 text-emerald-950",
                    "bg-emerald-100 text-emerald-950",
                    "bg-emerald-200 text-emerald-950",
                    "bg-emerald-700 text-white",
                  ];
                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-700">{step.label}</span>
                        <span className="tabular-nums text-zinc-500">
                          {step.count} ({step.pct}%)
                        </span>
                      </div>
                      <div className="h-7 w-full overflow-hidden rounded-lg bg-zinc-100">
                        <div
                          className={`flex h-full items-center justify-end rounded-lg px-2.5 text-[11px] font-bold transition-all ${bgShades[i % bgShades.length]}`}
                          style={{ width: `${Math.max(12, step.pct)}%` }}
                        >
                          {step.count}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Orders Grouped by Status */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-8">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-zinc-900">
                  Orders <span className="font-normal text-zinc-400">• Grouped by status</span>
                </h3>
                <Link
                  href="/admin/orders"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  View all orders
                </Link>
              </div>

              <div className="mb-4 flex flex-wrap gap-1.5">
                {(
                  [
                    ["ALL", "All"],
                    ["PENDING", "Pending"],
                    ["IN_TRANSIT", "In Transit"],
                    ["DELIVERED", "Delivered"],
                    ["CANCELLED", "Cancelled"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setOrderBucket(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      orderBucket === key
                        ? "bg-emerald-700 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                    }`}
                  >
                    {label} ({bucketCounts[key]})
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500">
                  No orders match this filter.
                </p>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-100 text-zinc-400">
                          <th className="pb-2 font-medium">Order ID</th>
                          <th className="pb-2 font-medium">Seller</th>
                          <th className="pb-2 font-medium">Buyer</th>
                          <th className="pb-2 font-medium">Amount</th>
                          <th className="pb-2 font-medium">Status</th>
                          <th className="pb-2 text-right font-medium">Next action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredOrders.slice(0, 8).map((o) => (
                          <tr key={o.id} className="hover:bg-zinc-50/80">
                            <td className="py-2.5 font-mono font-semibold text-sky-700">
                              <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                                #{o.orderNumber}
                              </Link>
                            </td>
                            <td className="py-2.5 text-zinc-800">{o.sellerShop}</td>
                            <td className="py-2.5 text-zinc-600">{o.buyerShop}</td>
                            <td className="tabular-nums py-2.5 font-semibold text-zinc-900">
                              {formatINR(o.amount)}
                            </td>
                            <td className="py-2.5">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${o.statusBadgeClass}`}
                              >
                                {o.statusLabel}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              <Link
                                href={`/admin/orders/${o.id}`}
                                className="inline-flex rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                              >
                                {o.nextActionLabel}
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Cards (No Horizontal Scroll Clipping) */}
                  <div className="space-y-3 md:hidden">
                    {filteredOrders.slice(0, 6).map((o) => (
                      <div
                        key={o.id}
                        className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-xs font-bold text-sky-700">
                              #{o.orderNumber}
                            </p>
                            <p className="mt-0.5 text-xs font-medium text-zinc-900">
                              {o.sellerShop} • {formatINR(o.amount)}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              Buyer: {o.buyerShop}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${o.statusBadgeClass}`}
                          >
                            {o.statusLabel}
                          </span>
                        </div>
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="mt-3 flex w-full items-center justify-center rounded-xl bg-emerald-700 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                        >
                          {o.nextActionLabel}
                        </Link>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        ) : (
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900">Recent Shop Owners</h3>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Manage all users
              </Link>
            </div>
            <div className="divide-y divide-zinc-100">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-zinc-900">{u.shopName}</p>
                    <p className="text-[11px] text-zinc-500">
                      {u.name} • @{u.username}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${u.subBadgeClass}`}
                    >
                      {u.subLabel}
                    </span>
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
