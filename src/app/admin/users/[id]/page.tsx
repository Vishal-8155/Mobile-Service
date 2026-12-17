import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { buildGoogleMapsDirectionsUrl } from "@/backend/lib/maps";
import { formatINR } from "@/backend/lib/format";
import { effectiveSubscriptionStatus } from "@/backend/lib/subscription";
import { formatDateIST, formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { SubscriptionActions } from "@/frontend/components/admin/SubscriptionActions";
import { UserCredentialsCard } from "@/frontend/components/admin/UserCredentialsCard";
import { AdminPortalPinCard } from "@/frontend/components/admin/AdminPortalPinCard";
import { ShopLocationEditor } from "@/frontend/components/ShopLocationEditor";
import {
  ORDER_STATUS_STYLES,
  PRODUCT_STATUS_STYLES,
  SUBSCRIPTION_STATUS_STYLES,
} from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "User Details",
};

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      subscription: {
        include: { renewals: { orderBy: { createdAt: "desc" } } },
      },
      products: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { brand: { select: { name: true } } },
      },
      purchases: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      sales: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!user || user.accountType !== "USER") {
    notFound();
  }

  const eff = effectiveSubscriptionStatus(user.subscription);
  const sStyle = SUBSCRIPTION_STATUS_STYLES[eff];
  const directionsUrl = buildGoogleMapsDirectionsUrl({
    googleMapsUrl: user.googleMapsUrl,
    latitude: user.latitude,
    longitude: user.longitude,
    address: user.address,
  });
  const recentOrders = [...user.purchases, ...user.sales]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10);

  return (
    <AdminShell user={admin} activePath="/admin/users">
      <div className="space-y-6">
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Users
        </Link>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h1 className="text-xl font-bold text-zinc-900">{user.shopName}</h1>
            <p className="mt-1 text-xs text-zinc-500">
              Owner: {user.name} • @{user.username}
              {user.phone ? ` • ${user.phone}` : ""}
              {user.email ? ` • ${user.email}` : ""}
            </p>
            {user.address && (
              <p className="mt-1 text-xs text-zinc-600">Address: {user.address}</p>
            )}
            {directionsUrl && (
              <p className="mt-1 text-xs">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-700 underline"
                >
                  Get Shop Directions in Google Maps →
                </a>
              </p>
            )}
            {(user.gstNumber ||
              user.aadhaarNumber ||
              user.panNumber ||
              user.licenseNumber ||
              user.idProof) && (
              <p className="mt-1 text-xs text-zinc-600">
                {[
                  user.gstNumber ? `GST: ${user.gstNumber}` : null,
                  user.aadhaarNumber ? `Aadhaar: ${user.aadhaarNumber}` : null,
                  user.panNumber ? `PAN: ${user.panNumber}` : null,
                  user.licenseNumber ? `License: ${user.licenseNumber}` : null,
                  !user.aadhaarNumber && !user.panNumber && user.idProof
                    ? `Aadhar/PAN: ${user.idProof}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  user.isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {user.isActive ? "Account Active" : "Account Deactivated"}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-semibold ${sStyle.badgeClass}`}
              >
                Subscription: {sStyle.label}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900">
              Current Subscription
            </h2>
            {user.subscription ? (
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-zinc-500">Amount</p>
                  <p className="font-bold text-zinc-900">
                    {formatINR(user.subscription.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Start</p>
                  <p className="font-medium text-zinc-800">
                    {formatDateIST(user.subscription.startDate)}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Expiry</p>
                  <p className="font-medium text-zinc-800">
                    {formatDateIST(user.subscription.expiryDate)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-zinc-500">No subscription yet.</p>
            )}
          </div>
        </div>

        <UserCredentialsCard
          userId={user.id}
          username={user.username}
          initialPassword={null}
        />

        <AdminPortalPinCard
          userId={user.id}
          initialPin={null}
          hasPin={Boolean(user.portalPinHash)}
        />

        <ShopLocationEditor
          endpoint={`/api/admin/users/${user.id}/location`}
          initialAddress={user.address}
          initialGoogleMapsUrl={user.googleMapsUrl}
          initialLatitude={user.latitude}
          initialLongitude={user.longitude}
        />

        <SubscriptionActions userId={user.id} isActive={user.isActive} />

        {(user.qcFrontPhoto ||
          user.shopBackPhoto ||
          user.innerPhoto ||
          user.shopPhoto ||
          user.aadhaarPhoto ||
          user.panPhoto ||
          user.licensePhoto ||
          user.idProofPhoto) && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-zinc-900">
              Shop KYC &amp; verification photos
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Front photo", url: user.qcFrontPhoto },
                { label: "Inside shop photo", url: user.innerPhoto },
                { label: "Back photo", url: user.shopBackPhoto },
                { label: "Shop photo", url: user.shopPhoto },
                { label: "Aadhaar card", url: user.aadhaarPhoto },
                { label: "PAN card", url: user.panPhoto },
                { label: "Shop license", url: user.licensePhoto },
                { label: "ID document", url: user.idProofPhoto },
              ].map((photo) =>
                photo.url ? (
                  <div key={photo.label} className="space-y-1.5">
                    <p className="text-xs font-medium text-zinc-600">{photo.label}</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.url}
                      alt={photo.label}
                      className="h-44 w-full rounded-xl border border-zinc-200 object-cover"
                    />
                  </div>
                ) : null
              )}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">
              Renewal History ({user.subscription?.renewals.length ?? 0})
            </h2>
            {!user.subscription || user.subscription.renewals.length === 0 ? (
              <p className="text-xs text-zinc-500">No renewals recorded.</p>
            ) : (
              <div className="divide-y divide-zinc-100 text-xs">
                {user.subscription.renewals.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-zinc-900">
                        {formatINR(r.amount)} • {formatDateIST(r.startDate)} →{" "}
                        {formatDateIST(r.expiryDate)}
                      </p>
                      {r.note && <p className="text-zinc-500">{r.note}</p>}
                    </div>
                    <span className="text-zinc-400">{formatIST(r.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">
              Listings ({user.products.length})
            </h2>
            {user.products.length === 0 ? (
              <p className="text-xs text-zinc-500">No listings.</p>
            ) : (
              <div className="divide-y divide-zinc-100 text-xs">
                {user.products.map((p) => {
                  const pStyle = PRODUCT_STATUS_STYLES[p.status];
                  return (
                    <div key={p.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-zinc-900">{p.title}</p>
                        <p className="text-zinc-500">
                          {p.brand.name} • {formatINR(p.price)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${pStyle.badgeClass}`}
                      >
                        {pStyle.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-bold text-zinc-900">
            Recent Orders ({recentOrders.length})
          </h2>
          {recentOrders.length === 0 ? (
            <p className="text-xs text-zinc-500">No orders yet.</p>
          ) : (
            <div className="divide-y divide-zinc-100 text-xs">
              {recentOrders.map((ord) => {
                const oStyle = ORDER_STATUS_STYLES[ord.status];
                return (
                  <Link
                    key={ord.id}
                    href={`/admin/orders/${ord.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-zinc-50"
                  >
                    <div>
                      <p className="font-semibold text-zinc-900">
                        {ord.orderNumber} • {ord.productTitle}
                      </p>
                      <p className="text-zinc-500">{formatIST(ord.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-zinc-900">
                        {formatINR(ord.price)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${oStyle.badgeClass}`}
                      >
                        {oStyle.label}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
