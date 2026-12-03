"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

export function WelcomeGate({
  ownerName,
  shopName,
}: {
  ownerName: string;
  shopName: string;
}) {
  const router = useRouter();
  const [accepted, setAccepted] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContinue() {
    if (!accepted) {
      setError("Please confirm the Privacy Policy & Terms to continue.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/accept-welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepted: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not continue");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Welcome, {ownerName}
        </h1>
        <p className="text-sm text-zinc-600">
          Your shop portal for <span className="font-medium text-zinc-900">{shopName}</span> is active. Browse inspected smartphones and settle orders via COD with OTP verification.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2.5">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-zinc-300 text-emerald-600 accent-emerald-600"
        />
        <span className="text-[11px] leading-snug text-zinc-500">
          I agree to the TRADe Privacy Policy and Shop Terms for verified trading and COD OTP settlement.
        </span>
      </label>

      <button
        type="button"
        onClick={handleContinue}
        disabled={loading || !accepted}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Opening portal...
          </>
        ) : (
          <>
            Continue
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </>
        )}
      </button>
    </div>
  );
}
