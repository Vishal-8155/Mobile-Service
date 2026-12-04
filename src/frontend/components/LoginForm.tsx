"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Lock, User as UserIcon } from "lucide-react";

export function LoginForm({
  portal = "user",
  dark = false,
}: {
  portal?: "user" | "admin" | "delivery";
  dark?: boolean;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, portal }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Sign in failed");
        return;
      }
      if (portal === "admin") {
        router.push("/admin");
      } else if (portal === "delivery") {
        router.push("/delivery");
      } else if (json.needsWelcome) {
        router.push("/welcome");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div>
        <label
          className={`mb-1.5 block text-xs font-medium ${
            dark ? "text-zinc-300" : "text-zinc-700"
          }`}
        >
          User ID
        </label>
        <div className="relative">
          <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your User ID"
            className={`w-full rounded-xl border py-2.5 pl-9 pr-3.5 text-sm outline-none transition ${
              dark
                ? "border-zinc-700 bg-zinc-800 text-white placeholder:text-zinc-500 focus:border-emerald-500"
                : "border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-600"
            }`}
          />
        </div>
      </div>

      <div>
        <label
          className={`mb-1.5 block text-xs font-medium ${
            dark ? "text-zinc-300" : "text-zinc-700"
          }`}
        >
          Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className={`w-full rounded-xl border py-2.5 pl-9 pr-3.5 text-sm outline-none transition ${
              dark
                ? "border-zinc-700 bg-zinc-800 text-white placeholder:text-zinc-500 focus:border-emerald-500"
                : "border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-600"
            }`}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
