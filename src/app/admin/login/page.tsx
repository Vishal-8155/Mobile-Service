"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Loader2 } from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";
import { GoogleLoginButton } from "@/components/auth/GoogleLoginButton";

const OAUTH_ERRORS: Record<string, string> = {
  no_admin_account: "No authorized staff or owner account found for this Google email.",
  customer_forbidden: "Customer accounts cannot access the admin dashboard.",
  inactive_account: "This staff/owner account is currently inactive.",
  unauthorized_owner: "Owner account validation failed.",
  oauth_failed: "Google sign-in could not be completed. Please try again.",
};

function AdminLoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const redirect = sp.get("redirect") || "/admin";
  const oauthError = sp.get("error");
  const { refreshAuth, showToast } = useStore();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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

        {oauthError && OAUTH_ERRORS[oauthError] && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {OAUTH_ERRORS[oauthError]}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Email or 10-Digit Mobile
            </label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter email or mobile number"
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
              placeholder="Enter password"
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? "Signing in..." : "Sign In to Dashboard"}</span>
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200" />
          <span>or</span>
          <div className="h-px flex-1 bg-zinc-200" />
        </div>

        <GoogleLoginButton
          portal="admin"
          redirectTo={redirect}
          label="Sign in with Google"
        />

        <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
          <Link href="/" className="hover:text-zinc-950">← Customer Store</Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          <span>Loading...</span>
        </div>
      }
    >
      <AdminLoginInner />
    </Suspense>
  );
}
