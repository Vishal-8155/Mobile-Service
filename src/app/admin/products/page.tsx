"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Download,
  Upload,
  Copy,
  Archive,
  Trash2,
  Edit,
  ExternalLink,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface AdminProductRow {
  id: string;
  slug: string;
  sku: string;
  title: string;
  ram: string;
  storage: string;
  color: string;
  sellingPrice: number;
  purchasePrice?: number;
  conditionGrade: string;
  status: string;
  availableUnits: number;
  totalUnits: number;
  brand: { name: string };
  images: Array<{ url: string }>;
}

const STATUS_TABS = [
  { id: "ALL", label: "All Products" },
  { id: "PUBLISHED", label: "Published" },
  { id: "DRAFT", label: "Drafts" },
  { id: "OUT_OF_STOCK", label: "Out of Stock" },
  { id: "ARCHIVED", label: "Archived" },
];

export default function AdminProductsPage() {
  const { showToast } = useStore();
  const [statusTab, setStatusTab] = useState("ALL");
  const [q, setQ] = useState("");
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusTab });
      if (q.trim()) qs.set("q", q.trim());
      const res = await fetch(`/api/admin/products?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setProducts(d.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusTab, q]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => clearTimeout(t);
  }, [loadProducts]);

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DUPLICATE" }),
    });
    if (res.ok) {
      showToast("Product duplicated as draft");
      loadProducts();
    }
  };

  const handleArchive = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ARCHIVED" }),
    });
    if (res.ok) {
      showToast("Product archived");
      loadProducts();
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"? Products with orders will be archived.`)) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (res.ok) {
      showToast(d.message || "Product deleted");
      loadProducts();
    } else {
      showToast(d.error || "Delete failed", "error");
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        showToast("CSV must include a header row and at least 1 data row.", "error");
        return;
      }
      const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] ?? "";
        });
        return obj;
      });
      const res = await fetch("/api/admin/products/import-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Imported ${d.createdCount} products`);
        loadProducts();
      } else {
        showToast(d.error || "Import failed", "error");
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <AdminShell
      title="Products"
      subtitle="Manage refurbished & second-hand smartphone listings"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              window.location.assign("/api/admin/products/import-export");
            }}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <label className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> {importing ? "Importing..." : "Import CSV"}
            <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
          </label>
          <Link
            href="/admin/products/add"
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product
          </Link>
        </div>
      }
    >
      <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusTab(t.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold border ${
                statusTab === t.id
                  ? "bg-zinc-950 text-white border-zinc-950"
                  : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search SKU, model, brand..."
            className="w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-semibold">Device</th>
                <th className="px-4 py-3 font-semibold">SKU</th>
                <th className="px-4 py-3 font-semibold">Condition</th>
                <th className="px-4 py-3 font-semibold">Selling Price</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-400">Loading products...</td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-400">No products found.</td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.images[0]?.url || "/samples/iphone-15-pro.svg"}
                          alt={p.title}
                          className="h-10 w-10 rounded-lg bg-zinc-50 object-contain p-1 border border-zinc-100"
                        />
                        <div>
                          <div className="font-bold text-zinc-950">{p.title}</div>
                          <div className="text-[11px] text-zinc-500">
                            {p.brand.name} • {p.ram}/{p.storage} • {p.color}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-600">{p.sku}</td>
                    <td className="px-4 py-3">{p.conditionGrade}</td>
                    <td className="px-4 py-3 font-bold tabular-nums">
                      {formatINR(p.sellingPrice)}
                      {p.purchasePrice !== undefined && (
                        <div className="text-[10px] font-normal text-zinc-400">
                          Cost: {formatINR(p.purchasePrice)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-zinc-900">{p.availableUnits}</span>
                      <span className="text-zinc-400"> / {p.totalUnits}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          p.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-700"
                            : p.status === "DRAFT"
                            ? "bg-zinc-100 text-zinc-700"
                            : p.status === "OUT_OF_STOCK"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/product/${p.slug}`}
                          target="_blank"
                          title="Preview"
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          href={`/admin/products/${p.id}`}
                          title="Edit"
                          className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(p.id)}
                          title="Duplicate"
                          className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(p.id)}
                          title="Archive"
                          className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.title)}
                          title="Delete"
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
