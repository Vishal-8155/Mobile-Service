"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, CircleHelp, Eye, EyeOff, Loader2, Lock, User as UserIcon } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          size?: "normal" | "flexible" | "compact";
          theme?: "light" | "dark" | "auto";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

export function LoginForm({
  portal = "user",
  dark = false,
}: {
  portal?: "user" | "admin" | "delivery";
  dark?: boolean;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [verificationFailed, setVerificationFailed] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const widgetContainerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !widgetContainerRef.current) return;
    let cancelled = false;

    const verificationError = () => {
      if (cancelled) return;
      setTurnstileToken("");
      setVerificationFailed(true);
    };

    const mountWidget = () => {
      if (cancelled || !widgetContainerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) return;
      const isCompact = widgetContainerRef.current.clientWidth < 300;
      widgetContainerRef.current.classList.toggle("flex", isCompact);
      widgetContainerRef.current.classList.toggle("justify-center", isCompact);
      widgetIdRef.current = window.turnstile.render(widgetContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        size: isCompact ? "compact" : "flexible",
        theme: dark ? "dark" : "light",
        callback: (token) => {
          setVerificationFailed(false);
          setTurnstileToken(token);
        },
        "expired-callback": () => setTurnstileToken(""),
        "error-callback": verificationError,
      });
    };

    let script: HTMLScriptElement | undefined;
    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
      );
      script = existingScript ?? document.createElement("script");
      script.addEventListener("load", mountWidget);
      script.addEventListener("error", verificationError);
      if (!existingScript) {
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      script?.removeEventListener("load", mountWidget);
      script?.removeEventListener("error", verificationError);
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [dark]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the bot verification check.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          portal,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
          setTurnstileToken("");
        }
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

  const help = (
    <details className={portal === "user" ? undefined : "rounded-xl border border-zinc-200 p-3 text-sm text-zinc-700"}>
      <summary className="cursor-pointer font-semibold">
        {portal === "user" && <CircleHelp size={16} />}
        Need help signing in?
        {portal === "user" && <ChevronDown size={15} />}
      </summary>
      <p className="mt-2 text-xs leading-relaxed">If you forgot your credentials, your account is inactive, or your subscription has expired, contact your existing TRADe representative for help. Do not share your password or PIN.</p>
    </details>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="login-user"
          className={`mb-1.5 block text-xs font-medium ${
            dark ? "text-zinc-300" : "text-zinc-700"
          }`}
        >
          User ID
        </label>
        <div className="relative">
          <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="login-user"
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
        <label htmlFor="login-password"
          className={`mb-1.5 block text-xs font-medium ${
            dark ? "text-zinc-300" : "text-zinc-700"
          }`}
        >
          Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className={`w-full rounded-xl border py-2.5 pl-9 ${portal === "user" ? "pr-12" : "pr-3.5"} text-sm outline-none transition ${
              dark
                ? "border-zinc-700 bg-zinc-800 text-white placeholder:text-zinc-500 focus:border-emerald-500"
                : "border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-600"
            }`}
          />
          {portal === "user" && (
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-xl"
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          )}
        </div>
      </div>

      {portal !== "user" && help}

      {TURNSTILE_SITE_KEY && (
        <div className="w-full overflow-x-auto">
          <div ref={widgetContainerRef} className="w-full" />
        </div>
      )}

      {verificationFailed && (
        <p role="alert" className="text-sm text-rose-800">
          Verification failed. Check your connection and{" "}
          <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>reload the page</button>.
        </p>
      )}

      <button
        type="submit"
        disabled={loading || (Boolean(TURNSTILE_SITE_KEY) && !turnstileToken)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading ? "Signing in..." : "Sign in"}
        {portal === "user" && !loading && <ArrowRight size={18} aria-hidden="true" />}
      </button>
      {portal === "user" && help}
    </form>
  );
}
