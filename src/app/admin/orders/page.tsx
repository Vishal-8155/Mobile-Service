"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, Eye } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN, formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface OrderRow {
  id: string;
  orderNumber: string;
  shippingName: string;
  shippingPhone: string;
  totalAmount: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  items: Array<{ id: string; productTitle: string; quantity: number }>;
  assignedEmployee: { user: { name: string } } | null;
}

export default function AdminOrdersPage() {
  const { showToast } = useStore();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [paymentStatus, setPaymentStatus] = useState("ALL");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("PROCESSING");

  const loadOrders = useCallback(async () => {
    const qs = new URLSearchParams();
    if (q.trim()) qs.set("q", q.trim());
    if (status !== "ALL") qs.set("status", status);
    if (paymentStatus !== "ALL") qs.set("paymentStatus", paymentStatus);
    const res = await fetch(`/api/admin/orders?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setOrders(d.orders ?? []);
    }
  }, [q, status, paymentStatus]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadOrders();
    }, 0);
    return () => clearTimeout(t);
  }, [loadOrders]);

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderIds: selectedIds, status: bulkStatus }),
    });
    if (res.ok) {
      showToast(`Updated ${selectedIds.length} orders`);
      setSelectedIds([]);
      loadOrders();
    } else {
      const d = await res.json();
      showToast(d.error || "Bulk update failed", "error");
    }
  };

  return (
    <AdminShell title="Order Management" subtitle="Track, process, assign, and print invoices for customer orders">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Order #, customer name, phone..."
              className="w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Order Statuses</option>
            {[
              "ORDER_PLACED",
              "PAYMENT_CONFIRMED",
              "PROCESSING",
              "QUALITY_CHECK",
              "PACKED",
              "SHIPPED",
              "OUT_FOR_DELIVERY",
              "DELIVERED",
              "CANCELLED",
              "RETURN_REQUESTED",
              "RETURNED",
              "REFUNDED",
            ].map((s) => (
              <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
            ))}
          </select>
          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Payments</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-1.5">
            <span className="text-xs font-bold">{selectedIds.length} selected</span>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="rounded-lg border border-zinc-200 px-2 py-1 text-xs"
            >
              <option value="PROCESSING">Processing</option>
              <option value="QUALITY_CHECK">Quality Check</option>
              <option value="PACKED">Packed</option>
              <option value="SHIPPED">Shipped</option>
            </select>
            <button
              type="button"
              onClick={handleBulkUpdate}
              className="rounded-lg bg-zinc-950 px-3 py-1 text-xs font-bold text-white"
            >
              Apply
            </button>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase">
              <tr>
                <th className="px-4 py-3 w-8">
                  <input
                    type="checkbox"
                    checked={orders.length > 0 && selectedIds.length === orders.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? orders.map((o) => o.id) : [])
                    }
                  />
                </th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-zinc-400">No orders match your filters.</td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(o.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, o.id] : prev.filter((x) => x !== o.id)
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-zinc-950">{o.orderNumber}</div>
                      <div className="text-[10px] text-zinc-400">{formatDateTimeIN(o.createdAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900">{o.shippingName}</div>
                      <div className="text-[11px] text-zinc-500">{o.shippingPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-zinc-600 max-w-[200px] truncate">
                      {o.items.map((i) => `${i.productTitle} (x${i.quantity})`).join(", ")}
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{formatINR(o.totalAmount)}</td>
                    <td className="px-4 py-3">
                      <div>{o.paymentMethod}</div>
                      <div className="text-[10px] font-bold text-zinc-500">{o.paymentStatus}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        {o.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {o.assignedEmployee?.user.name || "Unassigned"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-semibold hover:bg-zinc-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Manage
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
