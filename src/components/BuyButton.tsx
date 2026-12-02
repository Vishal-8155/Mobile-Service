"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShoppingBag } from "lucide-react";

export function BuyButton({
  productId,
  defaultPhone,
}: {
  productId: string;
  defaultPhone?: string | null;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(defaultPhone || "");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          phone: phone.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not place order");
        return;
      }
      router.push(`/orders/${json.order.id}`);
      router.refresh();
    } catch {
      setError("Network error while placing order");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleOrder} className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
          Cash on Delivery (COD)
        </span>
        <span className="text-xs text-zinc-500">OTP verified handover</span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-zinc-700">
          Contact Phone (optional)
        </label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit mobile number"
          className="input"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-zinc-700">
          Delivery Notes (optional)
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Preferred delivery window or instructions..."
          className="input"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        <ShoppingBag className="h-4 w-4" />
        {loading ? "Placing COD Order..." : "Place COD Order"}
      </button>
    </form>
  );
}
