import { ShieldCheck } from "lucide-react";

export function CheckingWarrantyBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 ${
        compact ? "px-3 py-2" : "px-4 py-3"
      }`}
    >
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
      <div className="text-xs">
        <p className="font-semibold text-emerald-900">
          7 Days Checking Warranty Included
        </p>
        <p className="text-emerald-800/90">
          Inspect the mobile for 7 days after delivery. If any issue is found, submit a Return Order directly from your order page.
        </p>
      </div>
    </div>
  );
}
