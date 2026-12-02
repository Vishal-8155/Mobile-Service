"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatINR } from "@/lib/format";

export default function AdminReportsPage() {
  const [analytics, setAnalytics] = useState<{
    canSeeFinancial: boolean;
    overview: Record<string, number | null>;
    brandPerformance: Array<{
      brand: string;
      unitsSold: number;
      revenue: number | null;
      profit: number | null;
    }>;
    monthlySeries: Array<{ month: string; orders: number; revenue: number }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAnalytics(d));
  }, []);

  const downloadCsv = () => {
    if (!analytics) return;
    const rows = [
      ["Month", "Orders", ...(analytics.canSeeFinancial ? ["Revenue_INR"] : [])],
      ...analytics.monthlySeries.map((m) => [
        m.month,
        m.orders,
        ...(analytics.canSeeFinancial ? [m.revenue] : []),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vericell-sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell
      title="Reports & Exports"
      subtitle="Export business revenue, inventory valuation, and performance reports to CSV or PDF"
      actions={
        <div className="flex gap-2 print:hidden">
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      }
    >
      {!analytics ? (
        <div className="p-8 text-sm text-zinc-500">Generating report...</div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-6">
          <div className="border-b border-zinc-100 pb-4">
            <h2 className="text-lg font-extrabold text-zinc-950">VeriCell Business Summary Report</h2>
            <p className="text-xs text-zinc-500">
              Generated {new Date().toLocaleDateString("en-IN")}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl bg-zinc-50 p-4">
              <div className="text-zinc-500">Valid Orders</div>
              <div className="mt-1 text-lg font-extrabold">{analytics.overview.validOrders}</div>
            </div>
            <div className="rounded-xl bg-zinc-50 p-4">
              <div className="text-zinc-500">Available Units</div>
              <div className="mt-1 text-lg font-extrabold">{analytics.overview.inventoryAvailableCount}</div>
            </div>
            {analytics.canSeeFinancial && (
              <>
                <div className="rounded-xl bg-zinc-50 p-4">
                  <div className="text-zinc-500">Gross Revenue</div>
                  <div className="mt-1 text-lg font-extrabold">{formatINR(analytics.overview.grossRevenue)}</div>
                </div>
                <div className="rounded-xl bg-zinc-50 p-4">
                  <div className="text-zinc-500">Net Profit</div>
                  <div className="mt-1 text-lg font-extrabold text-emerald-700">{formatINR(analytics.overview.netProfit)}</div>
                </div>
              </>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-zinc-950 mb-3">Monthly Revenue Breakdown</h3>
            {analytics.monthlySeries.length === 0 ? (
              <p className="text-xs text-zinc-400">No monthly transactions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[360px] text-left text-xs">
                  <thead className="border-b border-zinc-200 text-zinc-500">
                    <tr>
                      <th className="py-2 pr-3">Month</th>
                      <th className="py-2 pr-3">Orders</th>
                      {analytics.canSeeFinancial && <th className="py-2">Revenue</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {analytics.monthlySeries.map((m) => (
                      <tr key={m.month}>
                        <td className="py-2.5 pr-3 font-mono font-bold">{m.month}</td>
                        <td className="py-2.5 pr-3">{m.orders}</td>
                        {analytics.canSeeFinancial && (
                          <td className="py-2.5 font-bold tabular-nums">{formatINR(m.revenue)}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
