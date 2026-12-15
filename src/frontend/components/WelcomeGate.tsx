"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

export function WelcomeGate({
  ownerName,
}: {
  ownerName: string;
  shopName?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [confirmedAdult18, setConfirmedAdult18] = useState(false);

  async function handleContinue() {
    setError(null);
    if (!acceptedTerms || !acceptedPrivacy || !confirmedAdult18) {
      setError("Please check all required confirmations to continue.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/accept-welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acceptedTerms,
          acceptedPrivacy,
          confirmedAdult18,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not continue");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5 text-center">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
        Welcome, {ownerName}!
      </h1>

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-left text-xs text-emerald-900">
        <p className="font-semibold">Your next steps</p>
        <p className="mt-1">Show phones in Customer View. When you are ready to buy or sell, open Dealer Portal and set your PIN. Your Account page helps you add your shop location and optional email alerts.</p>
      </div>
      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-left text-xs text-zinc-700">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600"
          />
          <span>
            I accept the{" "}
            <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline">
              Terms of Use
            </a>
            ,{" "}
            <a href="/policies/returns" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline">
              Return Policy
            </a>
            , and{" "}
            <a href="/policies/imei" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline">
              IMEI Policy
            </a>
            .
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={acceptedPrivacy}
            onChange={(e) => setAcceptedPrivacy(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600"
          />
          <span>
            I consent to data processing as described in the{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline">
              Privacy Notice (DPDP)
            </a>
            .
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedAdult18}
            onChange={(e) => setConfirmedAdult18(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600"
          />
          <span>I confirm that I am 18 years or older and authorized to trade on behalf of my shop.</span>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleContinue}
        disabled={loading || !acceptedTerms || !acceptedPrivacy || !confirmedAdult18}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Opening Customer View...
          </>
        ) : (
          <>
            Continue to Customer View
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </>
        )}
      </button>
    </div>
  );
}
