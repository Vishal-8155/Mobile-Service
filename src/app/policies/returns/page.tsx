import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Return & Dispute Policy",
};

export default function ReturnsPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-sm text-zinc-700">
      <h1 className="text-2xl font-bold text-zinc-900">7-Day Checking Warranty &amp; Return Policy</h1>
      <p>
        Buyers may raise a return request with photo evidence within 7 days of handover completion if a device has an undisclosed hardware defect, activation/MDM lock, or IMEI mismatch.
      </p>
      <p>
        Approved returns are collected by an assigned delivery partner using a 6-digit Return Pickup OTP and live condition photo verification.
      </p>
      <Link href="/terms" className="inline-block text-xs font-semibold text-emerald-700 hover:underline">
        ← Back to Terms of Use
      </Link>
    </main>
  );
}
