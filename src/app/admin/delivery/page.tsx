import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { DeliveryPartnerManager } from "@/frontend/components/admin/DeliveryPartnerManager";

export const metadata: Metadata = {
  title: "Delivery Partners",
};

function extractCity(address: string | null): string {
  if (!address?.trim()) return "—";
  const parts = address
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2] || parts[parts.length - 1];
  }
  return parts[0] || "—";
}

export default async function AdminDeliveryPartnersPage() {
  const admin = await requireAdminPage();

  const [partners, openIssuesTotal] = await Promise.all([
    prisma.user.findMany({
      where: { accountType: "DELIVERY" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        username: true,
        phone: true,
        altPhone: true,
        email: true,
        address: true,
        bloodGroup: true,
        livePhoto: true,
        isActive: true,
        isOnline: true,
        assignedDeliveries: {
          select: {
            status: true,
            _count: {
              select: {
                deliveryIssues: { where: { status: "OPEN" } },
              },
            },
          },
        },
      },
    }),
    prisma.deliveryIssue.count({ where: { status: "OPEN" } }),
  ]);

  const rows = partners.map(({ assignedDeliveries, ...rest }, idx) => {
    const total = assignedDeliveries.length;
    const completedTrips = assignedDeliveries.filter(
      (o) => o.status === "COMPLETED"
    ).length;
    const pendingTrips = assignedDeliveries.filter(
      (o) =>
        o.status === "PICKUP_ASSIGNED" ||
        o.status === "PICKUP_VERIFICATION_PENDING"
    ).length;
    const inTransitTrips = assignedDeliveries.filter(
      (o) => o.status === "COLLECTED" || o.status === "HANDOVER_PENDING"
    ).length;
    const failedTrips = assignedDeliveries.filter(
      (o) => o.status === "FAILED"
    ).length;
    const openIssues = assignedDeliveries.reduce(
      (sum, o) => sum + o._count.deliveryIssues,
      0
    );

    const activeTrips = pendingTrips + inTransitTrips;
    const nonCancelled = assignedDeliveries.filter(
      (o) => o.status !== "CANCELLED"
    ).length;
    const performancePct =
      nonCancelled > 0
        ? Math.round((completedTrips / nonCancelled) * 100)
        : rest.isActive
          ? 100
          : 0;
    const codeNumber = String(partners.length - idx).padStart(3, "0");

    return {
      ...rest,
      partnerCode: `PTR-${codeNumber}`,
      city: extractCity(rest.address),
      completedTrips,
      pendingTrips,
      inTransitTrips,
      activeTrips,
      failedTrips,
      openIssues,
      totalTrips: total,
      performancePct,
      password: null,
    };
  });

  const pendingPickupsTotal = rows.reduce((s, r) => s + r.pendingTrips, 0);
  const inTransitTotal = rows.reduce((s, r) => s + r.inTransitTrips, 0);
  const completedTotal = rows.reduce((s, r) => s + r.completedTrips, 0);
  const failedTotal = rows.reduce((s, r) => s + r.failedTrips, 0);

  const activeRiders = partners.filter((p) => p.isActive).length;
  const onlineRiders = partners.filter((p) => p.isActive && p.isOnline).length;

  return (
    <AdminShell user={admin} activePath="/admin/delivery">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Delivery Partners</h1>
          <p className="text-xs text-zinc-500">
            Manage rider accounts, performance, city coverage, issues, and `/delivery/login` credentials
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-medium text-zinc-500">Total Riders</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-zinc-900">
              {partners.length}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-medium text-zinc-500">Active / Online</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-emerald-700">
              {activeRiders}{" "}
              <span className="text-xs font-medium text-zinc-500">
                ({onlineRiders} online)
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-medium text-zinc-500">Pending Pickups</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-amber-700">
              {pendingPickupsTotal}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-medium text-zinc-500">In Transit</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-zinc-900">
              {inTransitTotal}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-medium text-zinc-500">Completed</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-emerald-700">
              {completedTotal}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-[11px] font-medium text-zinc-500">Failed / Open Issues</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-rose-700">
              {failedTotal}{" "}
              <span className="text-xs font-medium text-amber-700">
                ({openIssuesTotal} issues)
              </span>
            </p>
          </div>
        </div>

        <DeliveryPartnerManager partners={rows} />
      </div>
    </AdminShell>
  );
}
