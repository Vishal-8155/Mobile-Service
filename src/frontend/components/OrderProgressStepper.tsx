import type { OrderStatus } from "@prisma/client";
import { Check } from "lucide-react";

const STEPS = [
  { key: "ORDERED", label: "Ordered" },
  { key: "PICKUP", label: "Out for Pickup" },
  { key: "DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
] as const;

function getStepState(status: OrderStatus): {
  activeIndex: number;
  headline: string;
  cancelled: boolean;
} {
  switch (status) {
    case "RECEIVED":
      return { activeIndex: 0, headline: "Ordered", cancelled: false };
    case "PICKUP_ASSIGNED":
      return { activeIndex: 1, headline: "Pickup Assigned", cancelled: false };
    case "PICKUP_VERIFICATION_PENDING":
      return { activeIndex: 1, headline: "Out for Pickup", cancelled: false };
    case "COLLECTED":
    case "HANDOVER_PENDING":
      return { activeIndex: 2, headline: "Out for Delivery", cancelled: false };
    case "COMPLETED":
      return { activeIndex: 3, headline: "Delivered", cancelled: false };
    case "FAILED":
      return { activeIndex: 2, headline: "Delivery Failed", cancelled: true };
    case "CANCELLED":
      return { activeIndex: 0, headline: "Cancelled", cancelled: true };
  }
}

export function OrderProgressStepper({ status }: { status: OrderStatus }) {
  const { activeIndex, headline, cancelled } = getStepState(status);

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="mb-4 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Track Order
        </p>
        <h2
          className={`mt-0.5 text-lg font-bold ${
            cancelled
              ? "text-rose-600"
              : status === "COMPLETED"
                ? "text-emerald-700"
                : "text-zinc-900"
          }`}
        >
          {headline}
        </h2>
      </div>

      {cancelled ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-center text-xs font-medium text-rose-700">
          {status === "FAILED"
            ? "Delivery failed or paused due to a reported issue. Admin review pending."
            : "This order was cancelled."}
        </div>
      ) : (
        <div className="relative mx-auto max-w-xl px-2">
          <div className="grid grid-cols-4 items-start">
            {STEPS.map((step, i) => {
              const isDone = i < activeIndex || (i === 3 && activeIndex === 3);
              const isCurrent = i === activeIndex && activeIndex < 3;
              const lineFilled = i < activeIndex;

              return (
                <div key={step.key} className="relative flex flex-col items-center">
                  {i < STEPS.length - 1 && (
                    <div
                      className={`absolute left-1/2 top-3.5 h-1 w-full ${
                        lineFilled ? "bg-teal-600" : "bg-zinc-200"
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors ${
                      isDone
                        ? "border-teal-600 bg-teal-600 text-white"
                        : isCurrent
                          ? "border-teal-600 bg-white ring-4 ring-teal-100"
                          : "border-zinc-200 bg-zinc-200 text-zinc-400"
                    }`}
                  >
                    {isDone ? (
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    ) : isCurrent ? (
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal-600" />
                    ) : null}
                  </div>
                  <p
                    className={`mt-2 text-center text-[11px] leading-tight ${
                      isDone || isCurrent
                        ? "font-bold text-zinc-900"
                        : "font-medium text-zinc-400"
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
