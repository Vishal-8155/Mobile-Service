"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Tag } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateIN, formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  brand: { name: string } | null;
  product: { title: string } | null;
}

export default function AdminCouponsPage() {
  const { showToast } = useStore();
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [brands, setBrands] = useState<Array<{ id: string; name: string }>>([]);
  const [products, setProducts] = useState<Array<{ id: string; title: string }>>([]);

  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [discountValue, setDiscountValue] = useState("500");
  const [minOrderAmount, setMinOrderAmount] = useState("10000");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [brandId, setBrandId] = useState("");
  const [productId, setProductId] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/coupons", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCoupons(d.coupons ?? []);
      setBrands(d.brands ?? []);
      setProducts(d.products ?? []);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        description,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount || 0),
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        brandId: brandId || null,
        productId: productId || null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        expiresAt: expiresAt || null,
        isActive: true,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not create coupon", "error");
      return;
    }
    showToast(`Created coupon ${d.coupon.code}`);
    setCode("");
    setDescription("");
    load();
  };

  const toggleActive = async (c: CouponRow) => {
    await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    load();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast("Coupon deleted");
    load();
  };

  return (
    <AdminShell title="Coupons & Promotions" subtitle="Create fixed or percentage discount codes">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 rounded-2xl border border-zinc-200 bg-white p-6 space-y-3 h-fit">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-950">
            <Plus className="h-4 w-4 text-emerald-600" /> Create Coupon
          </div>
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code (e.g. DIWALI1000)" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-mono uppercase" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={discountType} onChange={(e) => setDiscountType(e.target.value as "FIXED" | "PERCENTAGE")} className="rounded-xl border border-zinc-200 px-3 py-2 text-xs bg-white">
              <option value="FIXED">Fixed ₹</option>
              <option value="PERCENTAGE">Percentage %</option>
            </select>
            <input required type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="Value" className="rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} placeholder="Min Order ₹" className="rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
            <input type="number" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} placeholder="Max Cap ₹" className="rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
          </div>
          <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs bg-white">
            <option value="">All Brands</option>
            {brands.map((b) => <option key={b.id} value={b.id}>Brand: {b.name}</option>)}
          </select>
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs bg-white">
            <option value="">All Products</option>
            {products.map((p) => <option key={p.id} value={p.id}>Phone: {p.title}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Usage Limit" className="rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-zinc-950 py-2.5 text-xs font-bold text-white hover:bg-emerald-600">
            Create Coupon
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {coupons.map((c) => (
            <div key={c.id} className="rounded-2xl border border-zinc-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-emerald-600" />
                  <span className="font-mono text-sm font-extrabold text-zinc-950">{c.code}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"}`}>
                    {c.isActive ? "ACTIVE" : "PAUSED"}
                  </span>
                </div>
                <div className="text-xs text-zinc-600 mt-1">
                  {c.discountType === "PERCENTAGE" ? `${c.discountValue}% off` : `${formatINR(c.discountValue)} off`} • Min {formatINR(c.minOrderAmount)}
                  {c.brand ? ` • ${c.brand.name} only` : ""}
                  {c.product ? ` • ${c.product.title} only` : ""}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Used {c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""} • Expires: {formatDateIN(c.expiresAt)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => toggleActive(c)} className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold">
                  {c.isActive ? "Pause" : "Activate"}
                </button>
                <button type="button" onClick={() => handleDelete(c.id)} className="rounded-xl border border-red-200 p-2 text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
