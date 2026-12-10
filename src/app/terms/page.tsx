import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-sm text-zinc-700">
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
        Draft template — pending final legal counsel sign-off before public launch.
      </div>
      <h1 className="text-2xl font-bold text-zinc-900">TRADe Terms of Use</h1>
      <p>
        TRADe is a B2B marketplace for verified smartphone dealers (18+ only). Dealers must list only lawfully owned devices with valid, non-blacklisted IMEIs and no activation, MDM, or finance locks.
      </p>
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">Key Marketplace Rules</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Monthly dealer membership (₹1,999 / 30 days) is required to list and purchase devices.</li>
          <li>All physical handoffs require 6-digit OTP verification and condition checks.</li>
          <li>Seller payouts are held for 7 days post-handover to cover the checking warranty window.</li>
          <li>See also our <Link href="/policies/returns" className="text-emerald-700 underline">Return Policy</Link> and <Link href="/policies/imei" className="text-emerald-700 underline">IMEI &amp; Prohibited Goods Policy</Link>.</li>
        </ul>
      </section>
      <Link href="/login" className="inline-block text-xs font-semibold text-emerald-700 hover:underline">
        ← Back to Sign In
      </Link>
    </main>
  );
}
