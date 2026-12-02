"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingCart,
  Smartphone,
  Users,
  MessageSquareMore,
  Truck,
  AlertTriangle,
  RotateCcw,
  Plus,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN, formatINR } from "@/lib/format";

interface DashboardResponse {
  canSeeFinancials: boolean;
  stats: {
    totalRevenue: number | null;
    todaySales: number | null;
    monthlySales: number | null;
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalProducts: number;
    availableStock: number;
    lowStockCount: number;
    soldPhones: number;
    totalCustomers: number;
    newEnquiries: number;
    pendingDeliveries: number;
    returnsCount: number;
  };
  charts: {
    revenueSeries: Array<{ date: string; revenue: number; orders: number }>;
    orderStatusDistribution: Array<{ status: string; count: number }>;
    bestSellingBrands: Array<{ brand: string; units: number; revenue: number }>;
    bestSellingModels: Array<{
      id: string;
      title: string;
      salesCount: number;
      sellingPrice: number;
      brand: { name: string };
    }>;
    inventoryDistribution: Array<{ status: string; count: number }>;
  };
  lowStockProducts: Array<{ id: string; title: string; sku: string; available: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    shippingName: string;
    totalAmount: number;
    status: string;
    paymentStatus: string;
    createdAt: string;
  }>;
  recentEnquiries: Array<{
    id: string;
    enquiryNumber: string;
    customerName: string;
    interestedModel: string | null;
    status: string;
    source: string;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    summary: string;
    createdAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range });
      if (range === "custom" && from) qs.set("from", from);
      if (range === "custom" && to) qs.set("to", to);
      const res = await fetch(`/api/admin/dashboard?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [range, from, to]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(t);
  }, [loadDashboard]);

  const maxRev = Math.max(
    1,
    ...(data?.charts.revenueSeries.map((r) => (data.canSeeFinancials ? r.revenue : r.orders)) ?? [1])
  );

  return (
    <AdminShell
      title="Business Overview"
      subtitle="Live database metrics across sales, stock, enquiries, and deliveries"
      actions={
        <Link
          href="/admin/products/add"
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Add Phone</span>
        </Link>
      }
    >
      {/* Date Filter Bar */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {[
          { id: "today", label: "Today" },
          { id: "yesterday", label: "Yesterday" },
          { id: "7d", label: "Last 7 Days" },
          { id: "30d", label: "Last 30 Days" },
          { id: "month", label: "This Month" },
          { id: "custom", label: "Custom Range" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setRange(f.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
              range === f.id
                ? "bg-zinc-950 text-white border-zinc-950"
                : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            {f.label}
          </button>
        ))}

        {range === "custom" && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
            />
            <span className="text-xs text-zinc-400">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>
        )}
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-zinc-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Primary KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
            {[
              ...(data.canSeeFinancials
                ? [
                    { label: "Range Revenue", value: formatINR(data.stats.totalRevenue), icon: IndianRupee, accent: "text-emerald-600" },
                    { label: "Today's Sales", value: formatINR(data.stats.todaySales), icon: IndianRupee, accent: "text-emerald-600" },
                    { label: "Monthly Sales", value: formatINR(data.stats.monthlySales), icon: IndianRupee, accent: "text-sky-600" },
                  ]
                : []),
              { label: "Total Orders", value: data.stats.totalOrders, sub: `${data.stats.pendingOrders} pending • ${data.stats.deliveredOrders} delivered`, icon: ShoppingCart, accent: "text-zinc-900" },
              { label: "Available Stock", value: data.stats.availableStock, sub: `${data.stats.totalProducts} models • ${data.stats.soldPhones} sold`, icon: Smartphone, accent: "text-emerald-600" },
              { label: "Low Stock Alerts", value: data.stats.lowStockCount, sub: `${data.stats.cancelledOrders} cancelled orders`, icon: AlertTriangle, accent: "text-amber-600" },
              { label: "Total Customers", value: data.stats.totalCustomers, icon: Users, accent: "text-sky-600" },
              { label: "New Enquiries", value: data.stats.newEnquiries, icon: MessageSquareMore, accent: "text-emerald-600" },
              { label: "Pending Deliveries", value: data.stats.pendingDeliveries, icon: Truck, accent: "text-amber-600" },
              { label: "Active Returns", value: data.stats.returnsCount, icon: RotateCcw, accent: "text-rose-600" },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-zinc-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between min-w-0"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-semibold text-zinc-500">
                  <span className="truncate">{kpi.label}</span>
                  <kpi.icon className={`h-4 w-4 shrink-0 ${kpi.accent}`} />
                </div>
                <div className="mt-2 text-lg sm:text-xl lg:text-2xl font-extrabold text-zinc-950 tabular-nums truncate">
                  {kpi.value}
                </div>
                {kpi.sub && <div className="mt-1 text-[11px] text-zinc-400">{kpi.sub}</div>}
              </div>
            ))}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-zinc-950">
                    {data.canSeeFinancials ? "Revenue Over Time" : "Orders Over Time"}
                  </h2>
                  <p className="text-xs text-zinc-500">Daily trend for selected period</p>
                </div>
              </div>
              {data.charts.revenueSeries.length === 0 ? (
                <div className="h-44 flex items-center justify-center text-xs text-zinc-400 border border-dashed border-zinc-200 rounded-xl">
                  No orders recorded in this date range yet.
                </div>
              ) : (
                <div className="h-44 flex items-end gap-2 pt-4 overflow-x-auto">
                  {data.charts.revenueSeries.map((pt) => {
                    const val = data.canSeeFinancials ? pt.revenue : pt.orders;
                    const pct = Math.max(8, Math.round((val / maxRev) * 100));
                    return (
                      <div key={pt.date} className="flex-1 flex flex-col items-center gap-1 min-w-[20px]">
                        <div
                          title={`${pt.date}: ${data.canSeeFinancials ? formatINR(pt.revenue) : `${pt.orders} orders`}`}
                          className="w-full max-w-[32px] rounded-t-lg bg-emerald-600/85 hover:bg-zinc-950 transition-colors"
                          style={{ height: `${pct}%` }}
                        />
                        <span className="text-[10px] text-zinc-400 truncate w-full text-center">
                          {pt.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="xl:col-span-5 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-zinc-950 mb-3">Inventory Status</h2>
                <div className="space-y-2">
                  {data.charts.inventoryDistribution.map((row) => (
                    <div key={row.status} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-600">{row.status}</span>
                      <span className="font-bold text-zinc-950 tabular-nums">{row.count} units</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-100 pt-4">
                <h2 className="text-sm font-bold text-zinc-950 mb-3">Best-Selling Brands</h2>
                {data.charts.bestSellingBrands.length === 0 ? (
                  <p className="text-xs text-zinc-400">No completed sales yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.charts.bestSellingBrands.map((b) => (
                      <div key={b.brand} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-700">{b.brand}</span>
                        <span className="font-bold text-zinc-950">{b.units} sold</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Operational Queues */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
            {/* Recent Orders */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-zinc-950">Recent Orders</h2>
                <Link href="/admin/orders" className="text-xs font-semibold text-emerald-700 hover:underline">
                  View all →
                </Link>
              </div>
              {data.recentOrders.length === 0 ? (
                <p className="text-xs text-zinc-400 py-6 text-center">No orders yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.recentOrders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/admin/orders/${o.id}`}
                      className="flex items-center justify-between py-2.5 hover:bg-zinc-50 rounded-lg px-1"
                    >
                      <div>
                        <div className="text-xs font-bold font-mono text-zinc-950">{o.orderNumber}</div>
                        <div className="text-[11px] text-zinc-500">{o.shippingName}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold tabular-nums">{formatINR(o.totalAmount)}</div>
                        <div className="text-[10px] font-semibold text-emerald-700">{o.status}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Enquiries */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-zinc-950">Recent Enquiries</h2>
                <Link href="/admin/enquiries" className="text-xs font-semibold text-emerald-700 hover:underline">
                  CRM →
                </Link>
              </div>
              {data.recentEnquiries.length === 0 ? (
                <p className="text-xs text-zinc-400 py-6 text-center">No customer enquiries yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.recentEnquiries.map((e) => (
                    <Link
                      key={e.id}
                      href={`/admin/enquiries/${e.id}`}
                      className="flex items-center justify-between py-2.5 hover:bg-zinc-50 rounded-lg px-1"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-950 truncate">{e.customerName}</div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {e.interestedModel || e.source}
                        </div>
                      </div>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-700">
                        {e.status}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Low Stock & Activity */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-zinc-950">Low Stock Alerts</h2>
                  <Link href="/admin/inventory" className="text-xs font-semibold text-emerald-700 hover:underline">
                    Inventory →
                  </Link>
                </div>
                {data.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-zinc-400">All active models have healthy stock.</p>
                ) : (
                  <div className="space-y-2 max-h-36 overflow-y-auto">
                    {data.lowStockProducts.slice(0, 5).map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-xs bg-amber-50/70 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        <span className="font-medium text-zinc-900 truncate max-w-[180px]">{p.title}</span>
                        <span className="font-bold text-amber-800">{p.available} left</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-zinc-100 pt-4">
                <h2 className="text-sm font-bold text-zinc-950 mb-3">Recent Team Activity</h2>
                <div className="space-y-2.5 max-h-44 overflow-y-auto">
                  {data.recentActivity.map((act) => (
                    <div key={act.id} className="text-xs">
                      <span className="font-bold text-zinc-900">{act.actorName}</span>{" "}
                      <span className="text-zinc-600">{act.summary}</span>
                      <div className="text-[10px] text-zinc-400">{formatDateTimeIN(act.createdAt)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
