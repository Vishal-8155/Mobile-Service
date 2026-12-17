"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowUp, KeyRound, Loader2, X } from "lucide-react";

export function PortalSwitchButton({
  hasPortalPin,
  showSpotlight = false,
}: {
  hasPortalPin: boolean;
  showSpotlight?: boolean;
}) {
  const router = useRouter();
  const [pinConfigured, setPinConfigured] = useState(hasPortalPin);
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"verify" | "setup">(
    hasPortalPin ? "verify" : "setup"
  );

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    element.showModal();
    element.querySelector("input")?.focus();
    return () => element.close();
  }, [open]);

  const spotlightActive = showSpotlight && !pinConfigured;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/portal-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, pin }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.needsSetup) setMode("setup");
        setError(json.error || "Invalid PIN");
        return;
      }

      setPinConfigured(true);
      setMode("verify");
      setOpen(false);
      setPin("");

      router.push("/mobiles");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {spotlightActive && !open && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/75 transition-opacity"
        />
      )}

      <div className={`relative ${spotlightActive ? "z-50" : ""}`}>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setPin("");
            setMode(pinConfigured ? "verify" : "setup");
            setOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            spotlightActive
              ? "bg-white text-emerald-700 ring-4 ring-emerald-400 shadow-2xl hover:bg-emerald-50"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
          }`}
        >
          {spotlightActive ? (
            <>
              <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
              Setup Portal PIN
            </>
          ) : (
            <>
              <ArrowLeft className="h-3.5 w-3.5" />
              Dealer Portal
            </>
          )}
        </button>

        {spotlightActive && !open && (
          <div className="absolute right-0 top-full z-50 mt-3 w-64 rounded-2xl border border-emerald-300 bg-white p-3.5 text-left shadow-2xl">
            <div className="flex items-center gap-2 text-emerald-700">
              <ArrowUp className="h-5 w-5 shrink-0 motion-safe:animate-bounce text-emerald-600" />
              <span className="motion-safe:animate-pulse text-xs font-bold uppercase tracking-wide">
                First Setup PIN
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-600">
              Tap <strong>Setup Portal PIN</strong> above to create your 4–6 digit PIN before continuing.
            </p>
          </div>
        )}
      </div>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <dialog
            ref={dialog}
            aria-labelledby="pin-heading"
            onCancel={() => setOpen(false)}
            className="fixed inset-0 m-auto w-full max-w-md bg-transparent p-4 backdrop:bg-black/60"
            onClick={() => setOpen(false)}
          >
            <div
              className="mx-auto w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-emerald-600" />
                  <h2 id="pin-heading" className="text-lg font-bold text-zinc-900">
                    {mode === "setup" ? "Setup Portal PIN" : "Enter Portal PIN"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close PIN dialog"
                  className="rounded-lg p-2.5 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-1.5 text-xs text-zinc-500">
                {mode === "setup"
                  ? "Create a 4–6 digit Portal PIN to protect switching to Dealer View, selling, and buying."
                  : "Verify your Portal PIN to switch from Customer View to Dealer Portal."}
              </p>

              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {error && (
                  <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <input
                  type="password"
                  inputMode="numeric"
                  pattern="^\d{4,6}$"
                  maxLength={6}
                  required
                  aria-label="Portal PIN"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="4–6 digit PIN"
                  className="input text-center font-mono text-lg tracking-[0.4em]"
                />

                <button
                  type="submit"
                  disabled={loading || pin.length < 4}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === "setup" ? "Save PIN" : "Unlock Dealer Portal"}
                </button>
              </form>
            </div>
          </dialog>,
          document.body
        )}
    </>
  );
}
