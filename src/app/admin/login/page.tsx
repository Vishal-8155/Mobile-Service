"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";

function AdminLoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const redirect = sp.get("redirect") || "/admin";
  const { refreshAuth, showToast } = useStore();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [setupInfo, setSetupInfo] = useState<{ ownerCount: number; canSetupMore: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/auth/setup-owner")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setSetupInfo(d);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, portal: "admin" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Sign in failed", "error");
        return;
      }
      await refreshAuth();
      showToast(`Signed in as ${data.user.name}`);
      router.push(redirect);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F4F5] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-11 items-center justify-center rounded-2xl bg-black px-3.5 py-2">
            <img src="/brand/trade-logo.jpg" alt="TRADe" className="h-6 w-auto object-contain" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>

        <h1 className="text-2xl font-extrabold text-zinc-950">TRADe Staff &amp; Owner Portal</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Authorized access only. All admin actions are logged.
        </p>

        {setupInfo && setupInfo.ownerCount === 0 && (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 space-y-2">
            <div className="font-bold">Initial Setup Required</div>
            <p>
              No business owner accounts have been registered yet. Complete secure initial owner onboarding to unlock the dashboard.
            </p>
            <Link
              href="/admin/setup-owner"
              className="inline-flex items-center gap-1.5 font-bold text-emerald-800 hover:underline"
            >
              <span>Register Owner Accounts (0 / 2)</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Staff Email or Mobile
            </label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="subhamhirani001@gmail.com"
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-zinc-950 py-3 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In to Dashboard"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
          <Link href="/" className="hover:text-zinc-950">← Customer Store</Link>
          {setupInfo && setupInfo.canSetupMore && (
            <Link href="/admin/setup-owner" className="font-semibold text-emerald-700 hover:underline">
              Owner Setup ({setupInfo.ownerCount}/2)
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-zinc-500">Loading...</div>}>
      <AdminLoginInner />
    </Suspense>
  );
}
