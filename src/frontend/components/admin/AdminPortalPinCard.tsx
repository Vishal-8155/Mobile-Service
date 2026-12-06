"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { PasswordRevealCell } from "./PasswordRevealCell";

export function AdminPortalPinCard({
  userId,
  initialPin,
  hasPin,
}: {
  userId: string;
  initialPin: string | null;
  hasPin: boolean;
}) {
  const router = useRouter();
  const [currentPin, setCurrentPin] = useState<string | null>(initialPin);
  const [pinExists, setPinExists] = useState(hasPin);
  const [newPin, setNewPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/portal-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: newPin }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update Portal PIN");
        return;
      }
      setCurrentPin(json.pin);
      setPinExists(true);
      setNewPin("");
      setSuccess("Portal PIN updated successfully.");
      router.refresh();
    } catch {
      setError("Network error while updating PIN");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-zinc-900">
              Shop Owner Portal Security PIN
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {pinExists
              ? "Shop owner Portal Security PIN (required for Dealer Portal, selling & buying)."
              : "Shop owner has not set up a Portal PIN yet."}
          </p>
        </div>

        {pinExists ? (
          <PasswordRevealCell
            password={currentPin}
            fallbackText="Set (change PIN below to view)"
          />
        ) : (
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
            Not Set
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          required
          value={newPin}
          onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
          placeholder="Set / Change 4–6 digit PIN"
          className="input !w-56 font-mono text-sm tracking-widest"
        />
        <button
          type="submit"
          disabled={saving || newPin.length < 4 || newPin.length > 6}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {pinExists ? "Change PIN" : "Set PIN"}
        </button>
      </form>
    </div>
  );
}
