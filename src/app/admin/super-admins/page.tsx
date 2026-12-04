import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { safeDecryptOtp } from "@/backend/lib/security";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { SuperAdminManager } from "@/frontend/components/admin/SuperAdminManager";

export const metadata: Metadata = {
  title: "Admin & Super Admin Management",
};

export default async function SuperAdminsPage() {
  const user = await requireAdminPage();
  if (user.accountType !== "OWNER") {
    redirect("/admin");
  }

  const [owners, admins] = await Promise.all([
    prisma.user.findMany({
      where: { accountType: "OWNER" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        username: true,
        passwordEnc: true,
        isActive: true,
      },
    }),
    prisma.user.findMany({
      where: { accountType: "SUPER_ADMIN" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        username: true,
        passwordEnc: true,
        isActive: true,
      },
    }),
  ]);

  return (
    <AdminShell user={user} activePath="/admin/super-admins">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            Super Admin &amp; Admin Management
          </h1>
          <p className="text-xs text-zinc-500">
            Super Admin controls to view and update Super Admin and Admin credentials
          </p>
        </div>

        <SuperAdminManager
          owners={owners.map(({ passwordEnc, ...rest }) => ({
            ...rest,
            password: safeDecryptOtp(passwordEnc),
          }))}
          admins={admins.map(({ passwordEnc, ...rest }) => ({
            ...rest,
            password: safeDecryptOtp(passwordEnc),
          }))}
        />
      </div>
    </AdminShell>
  );
}
