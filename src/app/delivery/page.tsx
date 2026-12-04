import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Phone } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { buildGoogleMapsDirectionsUrl } from "@/backend/lib/maps";
import { formatIST } from "@/backend/lib/time";
import { DeliveryShell } from "@/frontend/components/delivery/DeliveryShell";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Delivery Dashboard",
};

export default async function DeliveryDashboardPage() {
  const user = await requireDeliveryPage();

  const orders = await prisma.order.findMany({
    where: { deliveryPartnerId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      seller: {
        select: {
          shopName: true,
          name: true,
          phone: true,
          address: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
      buyer: {
        select: {
          shopName: true,
          name: true,
          phone: true,
          address: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  });

  const pendingPickups = orders.filter(
    (o) =>
      o.status === "PICKUP_ASSIGNED" ||
      o.status === "PICKUP_VERIFICATION_PENDING"
  );
  const inTransit = orders.filter(
    (o) => o.status === "COLLECTED" || o.status === "HANDOVER_PENDING"
  );
  const completed = orders.filter((o) => o.status === "COMPLETED");

  const stats = [
    { label: "Assigned Deliveries", value: orders.length },
    { label: "Pending Pickups", value: pendingPickups.length },
    { label: "In Transit", value: inTransit.length },
    { label: "Completed", value: completed.length },
  ];

  return (
    <DeliveryShell user={user} activePath="/delivery">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            Delivery Dashboard
          </h1>
          <p className="text-xs text-zinc-500">
            Manage assigned pickups, in-transit deliveries, and OTP verifications
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <p className="text-xs font-medium text-zinc-500">{s.label}</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-zinc-900">
                {s.value}
              </p>
            </div>
          ))}
        </div>

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">
            No deliveries assigned to you yet.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const oStyle = ORDER_STATUS_STYLES[ord.status];
              const pickupMap = buildGoogleMapsDirectionsUrl(ord.seller);
              const dropMap = buildGoogleMapsDirectionsUrl(ord.buyer);

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-emerald-700">
                        {ord.orderNumber}
                      </p>
                      <h2 className="text-base font-bold text-zinc-900">
                        {ord.productTitle}
                      </h2>
                      <p className="text-xs text-zinc-500">
                        {ord.brandName} • {ord.ram} • {ord.storage} •{" "}
                        {formatIST(ord.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${oStyle.badgeClass}`}
                      >
                        {oStyle.label}
                      </span>
                      <p className="tabular-nums mt-1 text-xs font-bold text-zinc-900">
                        COD Collect:{" "}
                        {formatINR(
                          ord.buyerTotal ||
                            ord.price + ord.deliveryFee + ord.platformFee
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 space-y-1">
                      <p className="font-semibold uppercase tracking-wider text-zinc-500">
                        Pickup Shop (Seller)
                      </p>
                      <p className="font-semibold text-zinc-900">
                        {ord.seller.shopName}
                      </p>
                      <p className="text-zinc-600">{ord.seller.address || "—"}</p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {ord.seller.phone && (
                          <span className="inline-flex items-center gap-1 text-zinc-700">
                            <Phone className="h-3 w-3" />
                            {ord.seller.phone}
                          </span>
                        )}
                        {pickupMap && (
                          <a
                            href={pickupMap}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                          >
                            <MapPin className="h-3 w-3" />
                            Google Maps
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 space-y-1">
                      <p className="font-semibold uppercase tracking-wider text-zinc-500">
                        Destination Shop (Buyer)
                      </p>
                      <p className="font-semibold text-zinc-900">
                        {ord.buyer.shopName}
                      </p>
                      <p className="text-zinc-600">{ord.buyer.address || "—"}</p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {(ord.buyerPhone || ord.buyer.phone) && (
                          <span className="inline-flex items-center gap-1 text-zinc-700">
                            <Phone className="h-3 w-3" />
                            {ord.buyerPhone || ord.buyer.phone}
                          </span>
                        )}
                        {dropMap && (
                          <a
                            href={dropMap}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                          >
                            <MapPin className="h-3 w-3" />
                            Google Maps
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Link
                      href={`/delivery/orders/${ord.id}`}
                      prefetch
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Open Delivery &amp; Verify OTP →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DeliveryShell>
  );
}
