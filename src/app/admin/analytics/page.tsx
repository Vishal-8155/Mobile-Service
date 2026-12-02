"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, TrendingUp, Package, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatINR } from "@/lib/format";

interface AnalyticsData {
  canSeeFinancial: boolean;
  overview: {
    totalOrders: number;
    validOrders: number;
    grossRevenue: number | null;
    totalCost: number | null;
    netProfit: number | null;
    inventoryAvailableCount: number;
    inventoryRetailValue: number | null;
    inventoryCostValue: number | null;
    totalEnquiries: number;
    convertedEnquiries: number;
    totalReturns: number;
    totalRefundsAmount: number | null;
    deliveredCount: number;
    totalDeliveries: number;
  };
  brandPerformance: Array<{
    brand: string;
    unitsSold: number;
    revenue: number | null;
    profit: number | null;
  }>;
  monthlySeries: Array<{ month: string; orders: number; revenue: number }>;
  employeePerformance: Array<{
    id: string;
    name: string;
    role: string;
    handledOrders: number;
    assignedEnquiries: number;
    convertedEnquiries: number;
    completedDeliveries: number;
  }>;
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, []);

  return (
    <AdminShell
      title="Business Analytics"
      subtitle="Brand performance, inventory valuation, enquiry conversion, and team productivity"
    >
      {!data ? (
        <div className="p-8 text-sm text-zinc-500">Loading analytics...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {data.canSeeFinancial && (
              <>
                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                  <div className="text-xs font-semibold text-zinc-500 flex items-center justify-between">
                    Gross Revenue <TrendingUp className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold tabular-nums">
                    {formatINR(data.overview.grossRevenue)}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                  <div className="text-xs font-semibold text-zinc-500">Estimated Net Profit</div>
                  <div className="mt-2 text-2xl font-extrabold text-emerald-700 tabular-nums">
                    {formatINR(data.overview.netProfit)}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                  <div className="text-xs font-semibold text-zinc-500">Inventory Retail Value</div>
                  <div className="mt-2 text-2xl font-extrabold tabular-nums">
                    {formatINR(data.overview.inventoryRetailValue)}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Cost basis: {formatINR(data.overview.inventoryCostValue)}
                  </div>
                </div>
              </>
            )}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="text-xs font-semibold text-zinc-500 flex items-center justify-between">
                Lead Conversion <Users className="h-4 w-4 text-sky-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold tabular-nums">
                {data.overview.totalEnquiries > 0
                  ? `${Math.round((data.overview.convertedEnquiries / data.overview.totalEnquiries) * 100)}%`
                  : "0%"}
              </div>
              <div className="text-[11px] text-zinc-400">
                {data.overview.convertedEnquiries} / {data.overview.totalEnquiries} leads converted
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6">
              <h2 className="text-sm font-bold text-zinc-950 mb-4 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-emerald-600" /> Brand Performance
              </h2>
              {data.brandPerformance.length === 0 ? (
                <p className="text-xs text-zinc-400">No sales data yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[400px] text-left text-xs">
                    <thead className="border-b border-zinc-100 text-zinc-500">
                      <tr>
                        <th className="py-2 pr-3">Brand</th>
                        <th className="py-2 pr-3">Units Sold</th>
                        {data.canSeeFinancial && <th className="py-2 pr-3">Revenue</th>}
                        {data.canSeeFinancial && <th className="py-2">Profit</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {data.brandPerformance.map((b) => (
                        <tr key={b.brand}>
                          <td className="py-2.5 pr-3 font-bold">{b.brand}</td>
                          <td className="py-2.5 pr-3">{b.unitsSold}</td>
                          {data.canSeeFinancial && (
                            <td className="py-2.5 pr-3 tabular-nums">{formatINR(b.revenue)}</td>
                          )}
                          {data.canSeeFinancial && (
                            <td className="py-2.5 tabular-nums text-emerald-700 font-bold">
                              {formatINR(b.profit)}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6">
              <h2 className="text-sm font-bold text-zinc-950 mb-4 flex items-center gap-2">
                <Package className="h-4 w-4 text-emerald-600" /> Employee Performance
              </h2>
              {data.employeePerformance.length === 0 ? (
                <p className="text-xs text-zinc-400">No staff accounts created yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-xs">
                    <thead className="border-b border-zinc-100 text-zinc-500">
                      <tr>
                        <th className="py-2 pr-3">Staff</th>
                        <th className="py-2 pr-3">Orders</th>
                        <th className="py-2 pr-3">Leads (Conv.)</th>
                        <th className="py-2">Deliveries</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {data.employeePerformance.map((e) => (
                        <tr key={e.id}>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold">{e.name}</div>
                            <div className="text-[10px] text-zinc-400">{e.role}</div>
                          </td>
                          <td className="py-2.5 pr-3">{e.handledOrders}</td>
                          <td className="py-2.5 pr-3">
                            {e.assignedEnquiries} ({e.convertedEnquiries})
                          </td>
                          <td className="py-2.5">{e.completedDeliveries}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
