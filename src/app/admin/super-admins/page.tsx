import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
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
            Manage Super Admin and Admin accounts. Use &ldquo;Change Password&rdquo; to issue new credentials.
          </p>
        </div>

        <SuperAdminManager owners={owners} admins={admins} />
      </div>
    </AdminShell>
  );
}
