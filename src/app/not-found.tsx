import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs">
        <p className="font-mono text-xs font-semibold text-emerald-700">404</p>
        <h1 className="text-xl font-bold text-zinc-900">Page not found</h1>
        <p className="text-xs text-zinc-600">
          The page or listing you requested could not be found or is no longer available.
        </p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          Back to TRADe
        </Link>
      </div>
    </div>
  );
}
