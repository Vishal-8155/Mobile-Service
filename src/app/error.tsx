"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs">
        <h1 className="text-xl font-bold text-zinc-900">Something went wrong</h1>
        <p className="text-xs text-zinc-600">
          We hit a temporary issue loading this page. Your data is safe—please retry or return home.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
