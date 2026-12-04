"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

export function WelcomeGate({
  ownerName,
}: {
  ownerName: string;
  shopName?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContinue() {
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
    <div className="space-y-6 text-center">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
        Welcome, {ownerName}!
      </h1>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleContinue}
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Opening Customer View...
          </>
        ) : (
          <>
            Continue to Customer View
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </>
        )}
      </button>
    </div>
  );
}
