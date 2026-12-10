import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { effectiveSubscriptionStatus } from "@/backend/lib/subscription";
import { formatDateIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { AdminCreateUserForm } from "@/frontend/components/admin/AdminCreateUserForm";
import { SUBSCRIPTION_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "User Management",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const q = sp.q?.trim() || "";

  const users = await prisma.user.findMany({
    where: {
      accountType: "USER",
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { shopName: { contains: q, mode: "insensitive" } },
              { username: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      subscription: true,
      _count: {
        select: { products: true, purchases: true, sales: true },
      },
    },
  });

  return (
    <AdminShell user={admin} activePath="/admin/users">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-zinc-900">Shop Owners</h1>
              {admin.accountType === "OWNER" && (
                <Link
                  href="/admin/super-admins"
                  prefetch
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Super Admins
                </Link>
              )}
            </div>
            <p className="text-xs text-zinc-500">
              Create shop-owner accounts and manage ₹1,999 / 30-day subscriptions
            </p>
          </div>

          <form method="GET" action="/admin/users" className="flex w-full gap-2 sm:w-auto">
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Search shop, name, username..."
              className="input min-w-0 flex-1 sm:w-64"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Search
            </button>
          </form>
        </div>

        <AdminCreateUserForm />

        {/* Mobile & Tablet Stacked Cards */}
        <div className="space-y-3 lg:hidden">
          {users.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
              No shop owner accounts found.
            </div>
          ) : (
            users.map((u) => {
              const eff = effectiveSubscriptionStatus(u.subscription);
              const sStyle = SUBSCRIPTION_STATUS_STYLES[eff];
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{u.shopName}</p>
                      <p className="text-xs text-zinc-500">
                        {u.name} • <span className="font-mono">@{u.username}</span>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${sStyle.badgeClass}`}
                    >
                      {sStyle.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-600">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        u.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {u.isActive ? "Active" : "Disabled"}
                    </span>
                    <span>• PIN: {u.portalPinHash ? "Set" : "Not set"}</span>
                    <span>
                      • {u._count.products} listings • {u._count.purchases + u._count.sales} orders
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] text-zinc-500">
                    <span>
                      Expiry:{" "}
                      {u.subscription ? formatDateIST(u.subscription.expiryDate) : "—"}
                    </span>
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white lg:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Shop / Owner</th>
                <th className="px-4 py-3 font-semibold">Username</th>
                <th className="px-4 py-3 font-semibold">Password</th>
                <th className="px-4 py-3 font-semibold">Portal PIN</th>
                <th className="px-4 py-3 font-semibold">Account</th>
                <th className="px-4 py-3 font-semibold">Subscription</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="px-4 py-3 font-semibold">Listings / Orders</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {users.map((u) => {
                const eff = effectiveSubscriptionStatus(u.subscription);
                const sStyle = SUBSCRIPTION_STATUS_STYLES[eff];
                return (
                  <tr key={u.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-zinc-900">{u.shopName}</p>
                      <p className="text-zinc-500">{u.name}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">
                      @{u.username}
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      Hashed (reset in detail)
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      {u.portalPinHash ? "Set (manage)" : "Not set"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${sStyle.badgeClass}`}
                      >
                        {sStyle.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {u.subscription
                        ? formatDateIST(u.subscription.expiryDate)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {u._count.products} listings •{" "}
                      {u._count.purchases + u._count.sales} orders
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                    No shop owners found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
