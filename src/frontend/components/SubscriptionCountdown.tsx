"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

function getRemainingDays(expiryIso: string): number {
  const diff = Math.max(0, new Date(expiryIso).getTime() - Date.now());
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function SubscriptionCountdown({ expiryIso }: { expiryIso: string }) {
  const [days, setDays] = useState<number | null>(null);

  useEffect(() => {
    const initId = setTimeout(() => setDays(getRemainingDays(expiryIso)), 0);
    const id = setInterval(() => {
      setDays(getRemainingDays(expiryIso));
    }, 60_000);
    return () => {
      clearTimeout(initId);
      clearInterval(id);
    };
  }, [expiryIso]);

  if (days !== null && days <= 0) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
        <Clock className="h-3.5 w-3.5" />
        Subscription Expired
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5">
      <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
        <Clock className="h-4 w-4 text-emerald-600" />
        <span>Days Remaining</span>
      </div>
      <p className="tabular-nums text-lg font-bold text-emerald-700">
        {days !== null ? `${days} ${days === 1 ? "Day" : "Days"}` : "-- Days"}
      </p>
    </div>
  );
}
