"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateIN, formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  tags: string[];
  notes: string | null;
  totalOrders: number;
  totalSpent: number;
  lastPurchaseAt: string | null;
  createdAt: string;
}

export default function AdminCustomersPage() {
  const { showToast } = useStore();
  const [q, setQ] = useState("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [canSeePhones, setCanSeePhones] = useState(false);

  const load = useCallback(async () => {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    const res = await fetch(`/api/admin/customers${qs}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCustomers(d.customers ?? []);
      setCanSeePhones(Boolean(d.canSeePhones));
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleEditNotes = async (cust: CustomerRow) => {
    const notes = window.prompt(`Internal notes for ${cust.name}:`, cust.notes ?? "");
    if (notes === null) return;
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: cust.id, notes }),
    });
    if (res.ok) {
      showToast("Customer notes updated");
      load();
    }
  };

  return (
    <AdminShell
      title="Customer Database"
      subtitle={
        canSeePhones
          ? "Purchase history, spending, and customer relationship notes"
          : "Phone numbers and emails are masked based on your employee permissions"
      }
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer..."
            className="w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <div className="text-xs text-zinc-500 flex items-center gap-1.5">
          <Users className="h-4 w-4" />
          <span>{customers.length} customers</span>
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone &amp; Email</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Total Spent</th>
                <th className="px-4 py-3">Last Purchase</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3 text-right">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-400">No customers yet.</td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-bold text-zinc-950">{c.name}</td>
                    <td className="px-4 py-3">
                      <div>{c.phone}</div>
                      <div className="text-[11px] text-zinc-500">{c.email || "—"}</div>
                    </td>
                    <td className="px-4 py-3 font-bold">{c.totalOrders}</td>
                    <td className="px-4 py-3 font-bold tabular-nums">{formatINR(c.totalSpent)}</td>
                    <td className="px-4 py-3 text-zinc-500">{formatDateIN(c.lastPurchaseAt)}</td>
                    <td className="px-4 py-3 text-zinc-500">{formatDateIN(c.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleEditNotes(c)}
                        className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-semibold hover:bg-zinc-50"
                      >
                        {c.notes ? "Edit Note" : "Add Note"}
                      </button>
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
