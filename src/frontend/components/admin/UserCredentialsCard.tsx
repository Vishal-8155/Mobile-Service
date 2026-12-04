"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, RefreshCw } from "lucide-react";

export function UserCredentialsCard({
  userId,
  username,
  initialPassword,
}: {
  userId: string;
  username: string;
  initialPassword: string | null;
}) {
  const router = useRouter();
  const [password, setPassword] = useState<string | null>(initialPassword);
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState<"id" | "pw" | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCopy(text: string, which: "id" | "pw") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleResetPassword() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to generate password");
        return;
      }
      setPassword(json.password);
      setShow(true);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Shop Owner Login Credentials
          </h2>
        </div>

        <button
          type="button"
          onClick={handleResetPassword}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {password ? "Reset Password" : "Generate New Password"}
        </button>
      </div>

      {error && (
        <p className="mt-2 text-xs text-rose-600">{error}</p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
          <div>
            <p className="text-[11px] font-medium text-zinc-500">User ID</p>
            <p className="font-mono text-sm font-bold text-zinc-900">{username}</p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(username, "id")}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
            title="Copy User ID"
          >
            {copied === "id" ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
          <div>
            <p className="text-[11px] font-medium text-zinc-500">Password</p>
            {password ? (
              <p className="font-mono text-sm font-bold text-zinc-900">
                {show ? password : "••••••••••••"}
              </p>
            ) : (
              <p className="text-xs text-amber-700">
                Not stored yet — click Generate New Password
              </p>
            )}
          </div>
          {password && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                title={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => handleCopy(password, "pw")}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                title="Copy password"
              >
                {copied === "pw" ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
