import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { safeDecryptOtp } from "@/backend/lib/security";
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

  const partners = await prisma.user.findMany({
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
      passwordEnc: true,
      isActive: true,
      isOnline: true,
      assignedDeliveries: {
        select: { status: true },
      },
    },
  });

  const rows = partners.map(({ passwordEnc, assignedDeliveries, ...rest }, idx) => {
    const total = assignedDeliveries.length;
    const completedTrips = assignedDeliveries.filter(
      (o) => o.status === "COMPLETED"
    ).length;
    const activeTrips = assignedDeliveries.filter(
      (o) => o.status !== "COMPLETED" && o.status !== "CANCELLED"
    ).length;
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
      activeTrips,
      totalTrips: total,
      performancePct,
      password: safeDecryptOtp(passwordEnc),
    };
  });

  return (
    <AdminShell user={admin} activePath="/admin/delivery">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Delivery Partners</h1>
          <p className="text-xs text-zinc-500">
            Manage rider accounts, performance, city coverage, and `/delivery/login` credentials
          </p>
        </div>

        <DeliveryPartnerManager partners={rows} />
      </div>
    </AdminShell>
  );
}
