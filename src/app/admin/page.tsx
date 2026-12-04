import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/backend/lib/prisma";
import { getVerifiedSession, isAdminRole, requireAdminPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { effectiveSubscriptionStatus } from "@/backend/lib/subscription";
import { formatDateIST, formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { ORDER_STATUS_STYLES, SUBSCRIPTION_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

export default async function AdminDashboardPage() {
  const session = await getVerifiedSession();
  const canQuery = Boolean(session && isAdminRole(session.accountType));
  const now = new Date();
  const soon = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  const [
    admin,
    totalUsers,
    subscriptions,
    publishedListings,
    reservedListings,
    activeOrdersCount,
    completedOrdersCount,
    recentUsers,
    recentOrders,
  ] = await Promise.all([
    requireAdminPage(),
    canQuery ? prisma.user.count({ where: { accountType: "USER" } }) : Promise.resolve(0),
    canQuery
      ? prisma.subscription.findMany({ select: { status: true, expiryDate: true } })
      : Promise.resolve([]),
    canQuery ? prisma.product.count({ where: { status: "PUBLISHED" } }) : Promise.resolve(0),
    canQuery ? prisma.product.count({ where: { status: "RESERVED" } }) : Promise.resolve(0),
    canQuery
      ? prisma.order.count({
          where: { status: { notIn: ["COMPLETED", "CANCELLED"] } },
        })
      : Promise.resolve(0),
    canQuery ? prisma.order.count({ where: { status: "COMPLETED" } }) : Promise.resolve(0),
    canQuery
      ? prisma.user.findMany({
          where: { accountType: "USER" },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            name: true,
            shopName: true,
            username: true,
            subscription: {
              select: { status: true, expiryDate: true },
            },
          },
        })
      : Promise.resolve([]),
    canQuery
      ? prisma.order.findMany({
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            orderNumber: true,
            productTitle: true,
            price: true,
            status: true,
            createdAt: true,
            buyer: { select: { shopName: true } },
            seller: { select: { shopName: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  let activeSubs = 0;
  let expiringSoonSubs = 0;
  let expiredSubs = 0;

  for (const s of subscriptions) {
    const eff = effectiveSubscriptionStatus(s, now);
    if (eff === "ACTIVE") {
      activeSubs += 1;
      if (s.expiryDate <= soon) {
        expiringSoonSubs += 1;
      }
    } else {
      expiredSubs += 1;
    }
  }

  const stats = [
    { label: "Total Shop Owners", value: totalUsers },
    { label: "Active Subscriptions", value: activeSubs },
    { label: "Expiring in 5 Days", value: expiringSoonSubs },
    { label: "Expired / Cancelled", value: expiredSubs },
    { label: "Published Listings", value: publishedListings },
    { label: "Reserved Listings", value: reservedListings },
    { label: "Active COD Orders", value: activeOrdersCount },
    { label: "Completed Orders", value: completedOrdersCount },
  ];

  return (
    <AdminShell user={admin} activePath="/admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Admin Dashboard</h1>
          <p className="text-xs text-zinc-500">
            Subscription overview, active listings, and COD order operations
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {stats.map((st) => (
            <div
              key={st.label}
              className="rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <p className="text-xs font-medium text-zinc-500">{st.label}</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-zinc-900">
                {st.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900">Recent Shop Owners</h2>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Manage Users →
              </Link>
            </div>
            <div className="divide-y divide-zinc-100">
              {recentUsers.map((u) => {
                const eff = effectiveSubscriptionStatus(u.subscription, now);
                const sStyle = SUBSCRIPTION_STATUS_STYLES[eff];
                return (
                  <Link
                    key={u.id}
                    href={`/admin/users/${u.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-zinc-50"
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{u.shopName}</p>
                      <p className="text-xs text-zinc-500">
                        {u.name} • @{u.username}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sStyle.badgeClass}`}
                      >
                        {sStyle.label}
                      </span>
                      {u.subscription && (
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          Exp: {formatDateIST(u.subscription.expiryDate)}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900">Recent Orders</h2>
              <Link
                href="/admin/orders"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Manage Orders →
              </Link>
            </div>
            <div className="divide-y divide-zinc-100">
              {recentOrders.map((ord) => {
                const oStyle = ORDER_STATUS_STYLES[ord.status];
                return (
                  <Link
                    key={ord.id}
                    href={`/admin/orders/${ord.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-zinc-50"
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">
                        {ord.productTitle}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {ord.orderNumber} • {ord.seller.shopName} → {ord.buyer.shopName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tabular-nums text-xs font-bold text-zinc-900">
                        {formatINR(ord.price)}
                      </p>
                      <span
                        className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${oStyle.badgeClass}`}
                      >
                        {oStyle.label}
                      </span>
                      <p className="text-[10px] text-zinc-400">
                        {formatIST(ord.createdAt)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
