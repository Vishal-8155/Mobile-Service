import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminPage } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { SuperAdminManager } from "@/components/admin/SuperAdminManager";

export const metadata: Metadata = {
  title: "Super Admins",
};

export default async function SuperAdminsPage() {
  const user = await requireAdminPage();
  if (user.accountType !== "OWNER") {
    redirect("/admin");
  }

  const admins = await prisma.user.findMany({
    where: { accountType: "SUPER_ADMIN" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      username: true,
      isActive: true,
    },
  });

  return (
    <AdminShell user={user} activePath="/admin/super-admins">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Super Admin Management</h1>
          <p className="text-xs text-zinc-500">
            Owner-only controls to generate and manage Super Admin credentials for operations teams
          </p>
        </div>

        <SuperAdminManager admins={admins} />
      </div>
    </AdminShell>
  );
}
