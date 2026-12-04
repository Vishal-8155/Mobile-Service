import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { ORDER_STEPS, formatINR, getOrderStepIndex } from "@/backend/lib/format";
import { formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { TrackingOtpBox } from "@/frontend/components/admin/TrackingOtpBox";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Order Tracking",
};

export default async function AdminTrackingPage() {
  const admin = await requireAdminPage();

  const liveOrders = await prisma.order.findMany({
    where: {
      status: { notIn: ["COMPLETED", "CANCELLED"] },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      buyer: { select: { shopName: true } },
      seller: { select: { shopName: true } },
    },
  });

  return (
    <AdminShell user={admin} activePath="/admin/tracking">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Live Order Tracking</h1>
          <p className="text-xs text-zinc-500">
            {liveOrders.length} active COD order{liveOrders.length === 1 ? "" : "s"} in progress
          </p>
        </div>

        {liveOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">
            No live orders in progress right now.
          </div>
        ) : (
          <div className="space-y-4">
            {liveOrders.map((ord) => {
              const currentIdx = getOrderStepIndex(ord.status);
              const oStyle = ORDER_STATUS_STYLES[ord.status];

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/admin/orders/${ord.id}`}
                        className="font-mono text-xs font-bold text-emerald-700 hover:underline"
                      >
                        {ord.orderNumber}
                      </Link>
                      <h2 className="text-base font-bold text-zinc-900">
                        {ord.productTitle}{" "}
                        <span className="font-normal text-zinc-500">
                          ({formatINR(ord.price)})
                        </span>
                      </h2>
                      <p className="text-xs text-zinc-500">
                        {ord.seller.shopName} → {ord.buyer.shopName}
                        {ord.pickupPersonName
                          ? ` • Agent: ${ord.pickupPersonName}`
                          : ""}
                      </p>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${oStyle.badgeClass}`}
                      >
                        {oStyle.label}
                      </span>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        Updated {formatIST(ord.updatedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-6">
                    {ORDER_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx;
                      return (
                        <div key={step.status} className="space-y-1.5">
                          <div
                            className={`h-2 rounded-full ${
                              done ? "bg-emerald-600" : "bg-zinc-200"
                            }`}
                          />
                          <p
                            className={`text-[11px] font-medium ${
                              done ? "text-emerald-700" : "text-zinc-400"
                            }`}
                          >
                            {idx + 1}. {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {!ord.pickupVerifiedAt ? (
                    <TrackingOtpBox orderId={ord.id} mode="PICKUP" />
                  ) : !ord.handoverVerifiedAt ? (
                    <TrackingOtpBox orderId={ord.id} mode="HANDOVER" />
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
