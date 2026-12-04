"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";

export function PortalPinSetupCard({
  hasPortalPin,
}: {
  hasPortalPin: boolean;
}) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/portal-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setup", pin }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save PIN");
        return;
      }
      setSaved(true);
      setPin("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="portal-pin"
      className={`rounded-2xl border p-4 sm:p-5 ${
        hasPortalPin
          ? "border-zinc-200 bg-white"
          : "border-amber-300 bg-amber-50/60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound
            className={`h-4 w-4 ${
              hasPortalPin ? "text-emerald-600" : "text-amber-600"
            }`}
          />
          <h2 className="text-sm font-bold text-zinc-900">
            Portal Security PIN
          </h2>
        </div>
        {hasPortalPin ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3 w-3" />
            PIN Active
          </span>
        ) : (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            Setup Required
          </span>
        )}
      </div>

      <p className="mt-1 text-xs text-zinc-600">
        {hasPortalPin
          ? "Used when switching from Customer View to Dealer Portal, listing a mobile, or placing a COD order."
          : "Set a 4–6 digit PIN to protect switching out of Customer Display, selling, and buying."}
      </p>

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-700">{error}</p>
      )}
      {saved && (
        <p className="mt-2 text-xs font-medium text-emerald-700">
          Portal PIN saved successfully.
        </p>
      )}

      <form onSubmit={handleSave} className="mt-3 flex flex-wrap gap-2">
        <input
          type="password"
          inputMode="numeric"
          pattern="^\d{4,6}$"
          maxLength={6}
          required
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          placeholder={hasPortalPin ? "Enter new 4–6 digit PIN" : "Create 4–6 digit PIN"}
          className="input !w-56 font-mono"
        />
        <button
          type="submit"
          disabled={loading || pin.length < 4}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {hasPortalPin ? "Update PIN" : "Setup PIN"}
        </button>
      </form>
    </section>
  );
}
