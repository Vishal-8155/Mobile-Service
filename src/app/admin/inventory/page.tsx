"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, Boxes } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN, formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface InventoryUnitRow {
  id: string;
  unitCode: string;
  imei: string;
  serialNumber: string | null;
  status: string;
  batteryHealth: number | null;
  purchasePrice?: number;
  supplierName: string | null;
  conditionNotes: string | null;
  createdAt: string;
  product: {
    id: string;
    title: string;
    sku: string;
    sellingPrice: number;
    brand: { name: string };
  };
}

interface MovementRow {
  id: string;
  type: string;
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  createdAt: string;
  unit: { unitCode: string };
  product: { title: string };
  performedBy: { name: string } | null;
}

export default function AdminInventoryPage() {
  const { showToast } = useStore();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [units, setUnits] = useState<InventoryUnitRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [products, setProducts] = useState<Array<{ id: string; title: string; sku: string }>>([]);

  // Add Unit Modal
  const [addOpen, setAddOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [imei, setImei] = useState("");
  const [batteryHealth, setBatteryHealth] = useState("90");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [conditionNotes, setConditionNotes] = useState("");

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams({ status: statusFilter });
    if (q.trim()) qs.set("q", q.trim());
    const [invRes, prodRes] = await Promise.all([
      fetch(`/api/admin/inventory?${qs.toString()}`, { cache: "no-store" }),
      fetch("/api/admin/products", { cache: "no-store" }),
    ]);
    if (invRes.ok) {
      const d = await invRes.json();
      setUnits(d.units ?? []);
      setMovements(d.movements ?? []);
      setCounts(d.counts ?? {});
    }
    if (prodRes.ok) {
      const pd = await prodRes.json();
      setProducts(pd.products ?? []);
      if (!productId && pd.products?.[0]) setProductId(pd.products[0].id);
    }
  }, [statusFilter, q, productId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        imei,
        batteryHealth: batteryHealth ? Number(batteryHealth) : null,
        purchasePrice: purchasePrice ? Number(purchasePrice) : 0,
        supplierName,
        conditionNotes,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not add unit", "error");
      return;
    }
    showToast(`Added unit ${d.unit.unitCode}`);
    setAddOpen(false);
    setImei("");
    setConditionNotes("");
    loadData();
  };

  const handleStatusChange = async (unitId: string, nextStatus: string) => {
    const reason = window.prompt(`Reason for marking unit as ${nextStatus}:`, "Manual stock adjustment");
    if (!reason) return;
    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unitId, status: nextStatus, reason }),
    });
    if (res.ok) {
      showToast("Inventory unit updated");
      loadData();
    } else {
      const d = await res.json();
      showToast(d.error || "Update failed", "error");
    }
  };

  return (
    <AdminShell
      title="Inventory Management"
      subtitle="Unique unit & IMEI tracking, reservations, and stock movement history"
      actions={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
        >
          <Plus className="h-3.5 w-3.5" /> Add Unit
        </button>
      }
    >
      {/* KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
        {["AVAILABLE", "RESERVED", "SOLD", "DAMAGED", "RETURNED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(statusFilter === st ? "ALL" : st)}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              statusFilter === st
                ? "border-zinc-950 bg-zinc-950 text-white"
                : "border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50"
            }`}
          >
            <div className="text-[11px] font-semibold uppercase opacity-70">{st}</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums">{counts[st] ?? 0}</div>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search unit code, IMEI, model..."
            className="w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
        {statusFilter !== "ALL" && (
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Show All Statuses
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-2xl border border-zinc-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Unit Code</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">IMEI (Private)</th>
                  <th className="px-4 py-3">Battery / Cost</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {units.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-mono font-bold text-zinc-950">{u.unitCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900">{u.product.title}</div>
                      <div className="text-[11px] text-zinc-500">{u.supplierName || "Shop Stock"}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-600">{u.imei}</td>
                    <td className="px-4 py-3">
                      <div>{u.batteryHealth ? `${u.batteryHealth}%` : "—"}</div>
                      {u.purchasePrice !== undefined && (
                        <div className="text-[11px] text-zinc-400">Cost: {formatINR(u.purchasePrice)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold">
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={u.status}
                        onChange={(e) => handleStatusChange(u.id, e.target.value)}
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="AVAILABLE">AVAILABLE</option>
                        <option value="RESERVED">RESERVED</option>
                        <option value="SOLD">SOLD</option>
                        <option value="DAMAGED">DAMAGED</option>
                        <option value="RETURNED">RETURNED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-950 mb-4">
            <Boxes className="h-4 w-4 text-emerald-600" />
            <span>Recent Stock Movements</span>
          </div>
          <div className="space-y-3 max-h-[520px] overflow-y-auto">
            {movements.map((m) => (
              <div key={m.id} className="border-b border-zinc-100 pb-2.5 text-xs">
                <div className="flex items-center justify-between font-bold text-zinc-900">
                  <span className="font-mono">{m.unit.unitCode}</span>
                  <span className="text-emerald-700">{m.type}</span>
                </div>
                <div className="text-zinc-600 mt-0.5">{m.product.title}</div>
                <div className="text-[11px] text-zinc-500">{m.reason}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">
                  {formatDateTimeIN(m.createdAt)} {m.performedBy ? `• ${m.performedBy.name}` : ""}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <form
            onSubmit={handleAddUnit}
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-2xl"
          >
            <h2 className="text-base font-bold text-zinc-950">Add Individual Device Unit</h2>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.title} ({p.sku})</option>
              ))}
            </select>
            <input
              required
              value={imei}
              onChange={(e) => setImei(e.target.value)}
              placeholder="Unique IMEI Number *"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-mono"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={batteryHealth}
                onChange={(e) => setBatteryHealth(e.target.value)}
                placeholder="Battery %"
                className="rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="Purchase Cost ₹"
                className="rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="Supplier / Trade-in Source"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={conditionNotes}
              onChange={(e) => setConditionNotes(e.target.value)}
              placeholder="Unit-specific condition notes"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white"
              >
                Add to Inventory
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
