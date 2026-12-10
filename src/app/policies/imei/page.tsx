import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "IMEI & Prohibited Goods Policy",
};

export default function ImeiPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-sm text-zinc-700">
      <h1 className="text-2xl font-bold text-zinc-900">IMEI &amp; Prohibited Goods Policy</h1>
      <p>
        In accordance with the Telecom Cyber Security Amendment Rules, 2025, every listed smartphone must have a valid 15-digit Luhn-verified IMEI that is not blacklisted, stolen, tampered, or locked (iCloud/FRP/MDM/EMI).
      </p>
      <p>
        Listing stolen or IMEI-tampered devices results in immediate account termination and cooperation with law enforcement requests.
      </p>
      <Link href="/terms" className="inline-block text-xs font-semibold text-emerald-700 hover:underline">
        ← Back to Terms of Use
      </Link>
    </main>
  );
}
