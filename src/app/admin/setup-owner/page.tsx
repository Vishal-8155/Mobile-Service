"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock } from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";

export default function SetupOwnerPage() {
  const router = useRouter();
  const { refreshAuth, showToast } = useStore();
  const [ownerCount, setOwnerCount] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checkStatus = useCallback(async () => {
    const res = await fetch("/api/auth/setup-owner", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setOwnerCount(d.ownerCount);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void checkStatus();
    }, 0);
    return () => clearTimeout(t);
  }, [checkStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/setup-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Owner registration failed", "error");
        return;
      }
      await refreshAuth();
      showToast(`Owner #${data.owner.ownerNumber} registered securely!`);
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      await checkStatus();
      if (data.remainingOwnerSlots === 0) {
        router.push("/admin");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F4F5] px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 items-center justify-center rounded-2xl bg-black px-3.5 py-2">
              <img src="/brand/trade-logo.jpg" alt="TRADe" className="h-6 w-auto object-contain" />
            </div>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
            Owners Registered: {ownerCount ?? "…"} / 2
          </span>
        </div>

        <h1 className="text-2xl font-extrabold text-zinc-950">TRADe Business Owner Onboarding</h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Strictly restricted to the two authorized business owner emails:{" "}
          <strong className="font-mono text-xs text-zinc-950">subhamhirani001@gmail.com</strong> and{" "}
          <strong className="font-mono text-xs text-zinc-950">vishalchavda7781@gmail.com</strong>. Any other email is automatically blocked.
        </p>

        {ownerCount !== null && ownerCount >= 2 ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <div className="text-base font-bold text-emerald-950">
              Both Owner Accounts Are Configured
            </div>
            <p className="text-xs text-emerald-800">
              Owner onboarding is now locked for security. Sign in via the admin portal.
            </p>
            <Link
              href="/admin"
              className="inline-block rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-bold text-white"
            >
              Go to Admin Dashboard
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {ownerCount === 1 && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 flex items-start gap-2">
                <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Owner #1 is registered. The second authorized owner email can now complete their registration below using their designated owner email and a strong password.
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Owner #{(ownerCount ?? 0) + 1} Full Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Owner Email
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                10-Digit Mobile Number
              </label>
              <input
                required
                type="tel"
                pattern="[6-9][0-9]{9}"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Strong Password (min 10 characters)
              </label>
              <input
                required
                type="password"
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-zinc-950 py-3 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {submitting
                ? "Registering..."
                : `Create Owner #${(ownerCount ?? 0) + 1} Account`}
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-zinc-100 flex justify-between text-xs text-zinc-500">
          <Link href="/admin/login" className="hover:text-zinc-950">← Admin Login</Link>
          <Link href="/" className="hover:text-zinc-950">Customer Store →</Link>
        </div>
      </div>
    </div>
  );
}
