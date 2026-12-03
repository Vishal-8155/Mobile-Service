"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

function getRemaining(expiryIso: string) {
  const diff = Math.max(0, new Date(expiryIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { diff, days, hours, minutes, seconds };
}

export function SubscriptionCountdown({ expiryIso }: { expiryIso: string }) {
  const [rem, setRem] = useState<ReturnType<typeof getRemaining> | null>(null);

  useEffect(() => {
    const initId = setTimeout(() => setRem(getRemaining(expiryIso)), 0);
    const id = setInterval(() => {
      setRem(getRemaining(expiryIso));
    }, 1000);
    return () => {
      clearTimeout(initId);
      clearInterval(id);
    };
  }, [expiryIso]);

  if (rem && rem.diff <= 0) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
        <Clock className="h-3.5 w-3.5" />
        Subscription Expired
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {[
        { label: "Days", value: rem?.days },
        { label: "Hours", value: rem?.hours },
        { label: "Mins", value: rem?.minutes },
        { label: "Secs", value: rem?.seconds },
      ].map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2 py-2"
        >
          <p className="tabular-nums text-lg font-bold text-emerald-700">
            {item.value !== undefined ? String(item.value).padStart(2, "0") : "--"}
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-emerald-800">
            {item.label}
          </p>
        </div>
      ))}
    </div>
  );
}
