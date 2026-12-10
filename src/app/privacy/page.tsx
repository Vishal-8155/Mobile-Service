import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Notice",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-sm text-zinc-700">
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
        Draft template — pending final legal counsel sign-off before public launch.
      </div>
      <h1 className="text-2xl font-bold text-zinc-900">TRADe Privacy Notice (DPDP Act 2023)</h1>
      <p>
        TRADe collects business identity, contact, shop location, order, and verification records solely to operate our B2B smartphone marketplace, verify device authenticity (IMEI), prevent fraud, and fulfill Cash-on-Delivery logistics.
      </p>
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">Data We Collect &amp; Purpose</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Shop owner &amp; rider identity/contact details for onboarding, OTP verification, and delivery coordination.</li>
          <li>Shop address and map pin coordinates for seller pickup and buyer handover navigation.</li>
          <li>Device IMEI hashes and inspection photos to comply with Telecom Cyber Security Rules and resolve disputes.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">Your Rights &amp; Grievance Officer</h2>
        <p>
          You may request access, correction, or erasure of personal data (subject to statutory tax and ledger retention rules) or withdraw consent by contacting our Grievance Officer.
        </p>
      </section>
      <Link href="/login" className="inline-block text-xs font-semibold text-emerald-700 hover:underline">
        ← Back to Sign In
      </Link>
    </main>
  );
}
