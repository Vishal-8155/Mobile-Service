import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/backend/lib/prisma";
import { getVerifiedSession, requireAdminPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Revenue & Profit Split Report",
};

export default async function AdminReportsPage() {
  const session = await getVerifiedSession("admin");
  const canQuery = Boolean(session && session.accountType === "OWNER");

  const admin = await requireAdminPage();
  if (admin.accountType !== "OWNER") {
    redirect("/admin");
  }

  const [renewalAgg, orderAgg, renewals, orders] = await Promise.all([
    canQuery
      ? prisma.subscriptionRenewal.aggregate({
          _sum: { amount: true },
          _count: { id: true },
        })
      : Promise.resolve({ _sum: { amount: 0 }, _count: { id: 0 } }),
    canQuery
      ? prisma.order.aggregate({
          where: {
            status: "COMPLETED",
            returnStatus: { in: ["NONE", "REJECTED"] },
          },
          _sum: { deliveryFee: true, buyerTotal: true, sellerPayout: true },
          _count: { id: true },
        })
      : Promise.resolve({
          _sum: { deliveryFee: 0, buyerTotal: 0, sellerPayout: 0 },
          _count: { id: 0 },
        }),
    canQuery
      ? prisma.subscriptionRenewal.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            amount: true,
            createdAt: true,
            subscription: {
              select: {
                user: { select: { name: true, shopName: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    canQuery
      ? prisma.order.findMany({
          where: {
            status: "COMPLETED",
            returnStatus: { in: ["NONE", "REJECTED"] },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            orderNumber: true,
            productTitle: true,
            price: true,
            deliveryFee: true,
            platformFee: true,
            buyerTotal: true,
            sellerPayout: true,
            buyer: { select: { shopName: true } },
            seller: { select: { shopName: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const renewalCount = renewalAgg._count.id;
  const orderCount = orderAgg._count.id;
  const subscriptionRevenue = renewalAgg._sum.amount ?? 0;
  const deliveryFeeRevenue = orderAgg._sum.deliveryFee ?? 0;
  const netOrderRevenue =
    (orderAgg._sum.buyerTotal ?? 0) - (orderAgg._sum.sellerPayout ?? 0);
  const platformFeeRevenue = netOrderRevenue - deliveryFeeRevenue;

  const totalRevenue =
    subscriptionRevenue + deliveryFeeRevenue + platformFeeRevenue;
  const companyGrowthAmount = Math.round(totalRevenue * 0.4);
  const subhamShare = Math.round(totalRevenue * 0.2);
  const vishalShare = Math.round(totalRevenue * 0.2);
  const harishShare = Math.round(totalRevenue * 0.2);
  const partnerRoleLabel = admin.accountType === "OWNER" ? "Super Admin" : "Admin";

  return (
    <AdminShell user={admin} activePath="/admin/reports">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            Revenue &amp; Profit Split Report
          </h1>
          <p className="text-xs text-zinc-500">
            Subscriptions + Delivery Fees + Platform Fees • 40% Platform Growth &amp; 20-20-20% Partner Split
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-semibold text-emerald-800">
              Total Revenue
            </p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">
              {formatINR(totalRevenue)}
            </p>
            <p className="mt-1 text-[11px] text-emerald-700">
              Subscriptions + Delivery + Platform Fees
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs font-medium text-zinc-500">
              Total Subscription Revenue ({renewalCount})
            </p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-zinc-900">
              {formatINR(subscriptionRevenue)}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs font-medium text-zinc-500">
              Total Delivery Fees Revenue ({orderCount} orders)
            </p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-zinc-900">
              {formatINR(deliveryFeeRevenue)}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs font-medium text-zinc-500">
              Total Platform Fees Revenue ({orderCount} orders)
            </p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-zinc-900">
              {formatINR(platformFeeRevenue)}
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-zinc-900">
            Revenue Distribution (40% Platform Growth • 20% / 20% / 20% Partners)
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-xs font-semibold text-emerald-800">
                Platform Growth (40%)
              </p>
              <p className="tabular-nums mt-1 text-xl font-bold text-emerald-700">
                {formatINR(companyGrowthAmount)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-xs font-semibold text-zinc-700">
                Subham — {partnerRoleLabel} (20%)
              </p>
              <p className="tabular-nums mt-1 text-xl font-bold text-zinc-900">
                {formatINR(subhamShare)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-xs font-semibold text-zinc-700">
                Vishal — {partnerRoleLabel} (20%)
              </p>
              <p className="tabular-nums mt-1 text-xl font-bold text-zinc-900">
                {formatINR(vishalShare)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-xs font-semibold text-zinc-700">
                Harish — Admin (20%)
              </p>
              <p className="tabular-nums mt-1 text-xl font-bold text-zinc-900">
                {formatINR(harishShare)}
              </p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">
              Subscription Purchases ({renewalCount})
            </h2>
            <div className="max-h-96 divide-y divide-zinc-100 overflow-y-auto text-xs">
              {renewals.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-zinc-900">
                      {r.subscription.user.shopName}
                    </p>
                    <p className="text-zinc-500">
                      {r.subscription.user.name} • {formatIST(r.createdAt)}
                    </p>
                  </div>
                  <span className="tabular-nums font-bold text-emerald-700">
                    +{formatINR(r.amount)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">
              Mobile Order Revenue ({orders.length})
            </h2>
            <div className="max-h-96 divide-y divide-zinc-100 overflow-y-auto text-xs">
              {orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-zinc-900">
                      {o.orderNumber} • {o.productTitle}
                    </p>
                    <p className="text-zinc-500">
                      {o.seller.shopName} → {o.buyer.shopName} • Device {formatINR(o.price)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums font-bold text-emerald-700">
                      +{formatINR(o.platformFee * 2)} fee
                    </p>
                    <p className="tabular-nums text-[11px] text-zinc-400">
                      Del: {formatINR(o.deliveryFee * 2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
