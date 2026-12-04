"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SubscriptionActions({
  userId,
  isActive,
}: {
  userId: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("1999");
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runAction(action: "renew" | "activate" | "deactivate") {
    setError(null);
    setMessage(null);
    setLoading(action);
    try {
      const res = await fetch(`/api/admin/users/${userId}/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "renew" ? { amount: Number(amount) || 1999 } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Action failed");
        return;
      }
      setMessage(
        action === "renew"
          ? "Subscription renewed for 30 days."
          : action === "activate"
            ? "Account activated."
            : "Account deactivated and sessions invalidated."
      );
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
      <h3 className="text-sm font-semibold text-zinc-900">Subscription Controls</h3>

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">
            Renewal Amount (₹)
          </label>
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input !w-36"
          />
        </div>

        <button
          type="button"
          onClick={() => runAction("renew")}
          disabled={loading !== null}
          className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading === "renew" ? "Renewing..." : "Renew +30 Days"}
        </button>

        {isActive ? (
          <button
            type="button"
            onClick={() => runAction("deactivate")}
            disabled={loading !== null}
            className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            {loading === "deactivate" ? "Deactivating..." : "Deactivate Account"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => runAction("activate")}
            disabled={loading !== null}
            className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            {loading === "activate" ? "Activating..." : "Activate Account"}
          </button>
        )}
      </div>
    </div>
  );
}
