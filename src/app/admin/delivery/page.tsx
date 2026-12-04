import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { safeDecryptOtp } from "@/backend/lib/security";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { DeliveryPartnerManager } from "@/frontend/components/admin/DeliveryPartnerManager";

export const metadata: Metadata = {
  title: "Delivery Partners",
};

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
      passwordEnc: true,
      isActive: true,
      _count: { select: { assignedDeliveries: true } },
    },
  });

  const rows = partners.map(({ passwordEnc, ...rest }) => ({
    ...rest,
    password: safeDecryptOtp(passwordEnc),
  }));

  return (
    <AdminShell user={admin} activePath="/admin/delivery">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Delivery Partners</h1>
          <p className="text-xs text-zinc-500">
            Create and manage delivery partner accounts for `/delivery/login`
          </p>
        </div>

        <DeliveryPartnerManager partners={rows} />
      </div>
    </AdminShell>
  );
}
