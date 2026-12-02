"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";

export function RevealOtp({
  orderId,
  type,
  label,
  hint,
}: {
  orderId: string;
  type: "PICKUP" | "HANDOVER";
  label: string;
  hint: string;
}) {
  const [otp, setOtp] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReveal() {
    if (otp) {
      setOtp(null);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/otp?type=${type}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to reveal OTP");
        return;
      }
      setOtp(json.otp);
      setExpiresAt(json.expiresAt);
    } catch {
      setError("Network error while fetching OTP");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
            <KeyRound className="h-4 w-4 text-emerald-700" />
            {label}
          </div>
          <p className="mt-1 text-xs text-emerald-800">{hint}</p>
        </div>
        <button
          type="button"
          onClick={handleReveal}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {otp ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {loading ? "Loading..." : otp ? "Hide OTP" : "Reveal OTP"}
        </button>
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-700">{error}</p>
      )}

      {otp && (
        <div className="mt-3 rounded-xl border border-emerald-300 bg-white px-4 py-3">
          <p className="font-mono text-2xl font-bold tracking-[0.35em] text-zinc-900">
            {otp}
          </p>
          {expiresAt && (
            <p className="mt-1 text-[11px] text-zinc-500">
              Valid until {new Date(expiresAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
            </p>
          )}
        </div>
      )}
    </div>
  );
}
