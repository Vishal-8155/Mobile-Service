import type { Metadata } from "next";
import Link from "next/link";
import { Award, CheckCircle2, Info, Laptop, Lock, ShoppingBag } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireActivePageUser } from "@/backend/lib/auth";
import { AppHeader } from "@/frontend/components/AppHeader";

export const metadata: Metadata = {
  title: "Rewards",
};

const REWARD_TIERS = [
  {
    target: 100,
    reward: "Business Laptop",
    purpose:
      "Not a gift — provided as a dedicated business & marketing tool to make buying, selling, and managing your mobile shop inventory faster and easier.",
    unlocked: true,
  },
  {
    target: 200,
    reward: "Tier 2 Business Milestone",
    purpose: "Upcoming marketing & shop growth support milestone.",
    unlocked: false,
  },
  {
    target: 500,
    reward: "Tier 3 Partner Milestone",
    purpose: "Upcoming high-volume partner growth milestone.",
    unlocked: false,
  },
];

export default async function RewardsPage() {
  const user = await requireActivePageUser();

  const completedBuys = await prisma.order.count({
    where: { buyerId: user.id, status: "COMPLETED" },
  });

  const currentTarget = 100;
  const progressPct = Math.min(100, Math.round((completedBuys / currentTarget) * 100));
  const remaining = Math.max(0, currentTarget - completedBuys);
  const eligibleForLaptop = completedBuys >= currentTarget;

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-zinc-900">
              <Award className="h-6 w-6 text-amber-500" />
              Shop Owner Rewards
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              Earn business &amp; marketing tools by completing Buy Mobiles orders on TRADe.
            </p>
          </div>
          <Link
            href="/mobiles"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Buy Mobiles
          </Link>
        </div>

        {/* Highlight Card for Active 100 Buy Mobiles -> Laptop Milestone */}
        <section className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                <Laptop className="h-3.5 w-3.5" />
                Active Milestone: 100 Buy Mobiles → Laptop
              </span>
              <h2 className="text-xl font-bold">
                Complete 100 Buy Mobiles to Receive a Business Laptop
              </h2>
              <p className="text-xs leading-relaxed text-emerald-50">
                We do <strong>not</strong> give this as a personal gift — we provide a Laptop as a dedicated business &amp; marketing support tool so your shop can easily buy, sell, list phones, and grow your mobile business.
              </p>
            </div>

            <div className="rounded-2xl bg-black/20 px-4 py-3 text-right">
              <p className="text-[11px] text-emerald-100">Your Completed Buys</p>
              <p className="tabular-nums text-2xl font-bold">
                {completedBuys} / {currentTarget}
              </p>
              <p className="text-[11px] text-emerald-100">
                {eligibleForLaptop
                  ? "Milestone Reached!"
                  : `${remaining} more to unlock`}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-amber-300 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Marketing Purpose Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <strong>Business &amp; Marketing Purpose:</strong> Rewards are provided strictly to help partner shops manage listings, orders, and marketing operations smoothly — not as a personal gift.
          </p>
        </div>

        {/* Rewards Milestone Table */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-zinc-900">
              Rewards Milestone Table
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Target</th>
                  <th className="px-5 py-3 font-semibold">Reward</th>
                  <th className="px-5 py-3 font-semibold">Description &amp; Purpose</th>
                  <th className="px-5 py-3 font-semibold">Your Progress</th>
                  <th className="px-5 py-3 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {REWARD_TIERS.map((tier) => {
                  const reached = completedBuys >= tier.target;
                  return (
                    <tr key={tier.target} className={tier.unlocked ? "bg-white" : "bg-zinc-50/60"}>
                      <td className="px-5 py-4 font-bold text-zinc-900">
                        {tier.target} Buy Mobiles
                      </td>
                      <td className="px-5 py-4 font-semibold text-zinc-900">
                        {tier.unlocked ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700">
                            <Laptop className="h-4 w-4" />
                            {tier.reward}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-zinc-400">
                            <Lock className="h-3.5 w-3.5" />
                            {tier.reward}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-zinc-600 max-w-md">
                        {tier.purpose}
                      </td>
                      <td className="tabular-nums px-5 py-4 font-medium text-zinc-700">
                        {tier.unlocked ? `${Math.min(completedBuys, tier.target)} / ${tier.target}` : "—"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {!tier.unlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-500">
                            <Lock className="h-3 w-3" />
                            Locked
                          </span>
                        ) : reached ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Eligible
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Active
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
