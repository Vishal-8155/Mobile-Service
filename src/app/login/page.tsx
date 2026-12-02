"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";
import { Lock, Loader2 } from "lucide-react";
import { GoogleLoginButton } from "@/components/auth/GoogleLoginButton";

const CUSTOMER_OAUTH_ERRORS: Record<string, string> = {
  inactive_account: "This account has been deactivated. Contact support.",
  oauth_failed: "Google sign-in could not be completed. Please try again.",
};

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const redirect = sp.get("redirect") || "/account";
  const oauthError = sp.get("error");
  const { refreshAuth, refreshCart, showToast } = useStore();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetInfo, setResetInfo] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, portal: "customer" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Sign in failed", "error");
        return;
      }
      await refreshAuth();
      await refreshCart();
      showToast(`Welcome back, ${data.user.name}`);
      if (data.user.accountType === "OWNER" || data.user.accountType === "EMPLOYEE") {
        router.push("/admin");
      } else {
        router.push(redirect);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: resetEmail }),
    });
    const data = await res.json();
    if (res.ok) {
      setResetInfo(
        data.devResetToken
          ? `${data.message} Dev Token: ${data.devResetToken}`
          : data.message
      );
      if (data.devResetToken) setResetToken(data.devResetToken);
    } else {
      showToast(data.error || "Unable to request reset", "error");
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message);
      setResetMode(false);
    } else {
      showToast(data.error || "Reset failed", "error");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-zinc-200 bg-white p-7 sm:p-8 shadow-xs">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-950 text-white mb-5">
          <Lock className="h-5 w-5" />
        </div>

        {!resetMode ? (
          <>
            <h1 className="text-2xl font-extrabold text-zinc-950">Sign in to TRADe</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Track orders, manage wishlist, and view warranty details
            </p>

            {oauthError && CUSTOMER_OAUTH_ERRORS[oauthError] && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {CUSTOMER_OAUTH_ERRORS[oauthError]}
              </div>
            )}

            <div className="mt-6">
              <GoogleLoginButton portal="customer" redirectTo={redirect} />
            </div>

            <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <div className="h-px flex-1 bg-zinc-200" />
              <span>or with email / mobile</span>
              <div className="h-px flex-1 bg-zinc-200" />
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Email or 10-digit Mobile
                </label>
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or 9876543210"
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-700">Password</label>
                  <button
                    type="button"
                    onClick={() => setResetMode(true)}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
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
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer transition-colors"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? "Signing in..." : "Sign In"}</span>
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-zinc-500">
              New customer?{" "}
              <Link href="/register" className="font-bold text-zinc-950 hover:underline">
                Create an account
              </Link>
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-extrabold text-zinc-950">Reset Password</h1>
            <form onSubmit={handleResetRequest} className="mt-4 space-y-3">
              <input
                required
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="Enter your registered email"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 text-xs font-bold text-zinc-900"
              >
                Request Reset Token
              </button>
            </form>
            {resetInfo && (
              <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 break-all">
                {resetInfo}
              </div>
            )}
            <form onSubmit={handleResetConfirm} className="mt-4 space-y-3 border-t border-zinc-100 pt-4">
              <input
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Reset token"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-mono"
              />
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-zinc-950 py-2.5 text-xs font-bold text-white"
              >
                Confirm New Password
              </button>
            </form>
            <button
              type="button"
              onClick={() => setResetMode(false)}
              className="mt-4 text-xs font-semibold text-zinc-500 hover:text-zinc-950"
            >
              ← Back to Sign In
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-12 text-center text-sm text-zinc-500">Loading...</div>}>
          <LoginForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
