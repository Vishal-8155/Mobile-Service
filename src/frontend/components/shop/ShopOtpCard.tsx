"use client";

import { useState } from "react";
import { Check, Copy, Eye, KeyRound, RefreshCw } from "lucide-react";

export function ShopOtpCard({
  orderId,
  initialOtp,
  initialExpiresAt,
}: {
  orderId: string;
  initialOtp?: string | null;
  initialExpiresAt?: string | null;
}) {
  const [otp, setOtp] = useState<string | null>(initialOtp ?? null);
  const [expiresAt, setExpiresAt] = useState<string | null>(initialExpiresAt ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function fetchOtp() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/shop/orders/${orderId}/otp`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to fetch Pickup OTP");
        return;
      }
      setOtp(json.otp);
      setExpiresAt(json.expiresAt || null);
    } catch {
      setError("Network error while fetching Pickup OTP");
    } finally {
      setLoading(false);
    }
  }

  async function copyOtp() {
    if (!otp) return;
    try {
      await navigator.clipboard.writeText(otp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-emerald-700" />
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Seller Pickup OTP
          </span>
        </div>
        <button
          type="button"
          onClick={fetchOtp}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
        >
          {otp ? <RefreshCw className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {loading ? "Loading..." : otp ? "Refresh" : "Show Pickup OTP"}
        </button>
      </div>

      {otp ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p
              data-testid={`shop-pickup-otp-${orderId}`}
              className="font-mono text-2xl font-bold tracking-[0.28em] text-zinc-900"
            >
              {otp}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-800">
              Share this 6-digit OTP with the Delivery Partner at pickup.
              {expiresAt
                ? ` Valid until ${new Date(expiresAt).toLocaleString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "short",
                  })}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={copyOtp}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-emerald-900/80">
          Click &ldquo;Show Pickup OTP&rdquo; when the Delivery Partner arrives at the
          Company Shop.
        </p>
      )}

      {error && <p className="mt-2 text-xs font-medium text-rose-700">{error}</p>}
    </div>
  );
}
