"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";

export function AccountEmailCard({
  initialEmail,
}: {
  initialEmail: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await fetch("/api/account/email", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not update email");
        return;
      }
      setEmail(json.email || email);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network error while saving email");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-zinc-900">
            Email Alerts &amp; Order OTP Receipts
          </h2>
        </div>
        {initialEmail ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            Active
          </span>
        ) : (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            Recommended
          </span>
        )}
      </div>

      <p className="mt-1 text-xs text-zinc-600">
        Receive instant email notifications for new orders, Pickup/Handover OTPs, transit tracking, and subscription renewals.
      </p>

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-700">{error}</p>
      )}
      {saved && (
        <p className="mt-2 text-xs font-medium text-emerald-700">
          Notification email saved and synced.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="shop-alerts@example.com"
          className="input !w-72"
        />
        <button
          type="submit"
          disabled={saving || !email.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {initialEmail ? "Update Email" : "Save Email"}
        </button>
      </form>
    </section>
  );
}
