import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  Info,
  Lock,
  ShoppingBag,
  Sparkles,
  Tablet,
} from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireDealerUnlockedPage } from "@/backend/lib/auth";
import { DELIVERY_FEE, PLATFORM_FEE, formatINR } from "@/backend/lib/format";
import {
  getUpcomingOfferWindowLabel,
  isMonthlyOfferActive,
  PROMO_DELIVERY_FEE,
  PROMO_PLATFORM_FEE,
} from "@/backend/lib/promo";
import { effectiveSubscriptionStatus, SUBSCRIPTION_PRICE } from "@/backend/lib/subscription";
import { formatDateIST } from "@/backend/lib/time";
import { AppHeader } from "@/frontend/components/AppHeader";

export const metadata: Metadata = {
  title: "Rewards & Active Offers",
};

const REWARD_TIERS = [
  {
    target: 100,
    reward: "Business Tablet",
    purpose:
      "Provided as a dedicated business & marketing tool to make buying, selling, and managing your mobile shop inventory faster and easier.",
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
  const user = await requireDealerUnlockedPage();

  const [completedBuys, subscription] = await Promise.all([
    prisma.order.count({
      where: {
        buyerId: user.id,
        status: "COMPLETED",
        returnStatus: "NONE",
        price: { gte: 3000 },
      },
    }),
    prisma.subscription.findUnique({
      where: { userId: user.id },
      select: { amount: true, status: true, expiryDate: true },
    }),
  ]);

  const currentTarget = 100;
  const progressPct = Math.min(100, Math.round((completedBuys / currentTarget) * 100));
  const remaining = Math.max(0, currentTarget - completedBuys);
  const eligibleForTablet = completedBuys >= currentTarget;

  const monthlyOfferLive = isMonthlyOfferActive();
  const upcomingWindowLabel = getUpcomingOfferWindowLabel();
  const regularTotalFee = DELIVERY_FEE + PLATFORM_FEE;
  const promoTotalFee = PROMO_DELIVERY_FEE + PROMO_PLATFORM_FEE;
  const feeSavings = regularTotalFee - promoTotalFee;

  const subStatus = subscription ? effectiveSubscriptionStatus(subscription) : null;

  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      <AppHeader user={user} />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-5 pb-24 sm:px-6 sm:py-6 md:pb-8">
        {/* Page Header + Quick Banner Anchor Jump Pills */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display flex items-center gap-2 text-2xl font-bold tracking-tight text-[#0A2E23] sm:text-3xl">
                <Award className="h-6 w-6 text-amber-500" />
                Rewards &amp; Active Offers
              </h1>
              <p className="mt-1 text-xs text-zinc-600 sm:text-sm">
                Details for every promotional banner, dealer reward milestone, and monthly fee offer on TRADe.
              </p>
            </div>
            <Link
              href="/mobiles"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Buy Mobiles
            </Link>
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <a
              href="#tablet-milestone"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#0B3B2B] hover:bg-emerald-100"
            >
              <Tablet className="h-3.5 w-3.5 text-emerald-700" />
              100 Buy Tablet
            </a>
            <a
              href="#membership-offer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#0142FC]" />
              1st Month Free Plan
            </a>
            <a
              href="#monthly-sale"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-900 hover:bg-orange-100"
            >
              <CalendarClock className="h-3.5 w-3.5 text-orange-600" />
              2nd Sunday 50% OFF
            </a>
          </div>
        </div>

        {/* Offer 1: 100 Buy Mobiles -> Business Tablet */}
        <section
          id="tablet-milestone"
          className="scroll-mt-28 rounded-3xl border border-emerald-200 bg-gradient-to-br from-[#0A2E23] via-[#0B4632] to-emerald-800 p-5 text-white shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-amber-200">
                <Tablet className="h-3.5 w-3.5" />
                Banner 1 • Active Reward Milestone
              </span>
              <h2 className="text-xl font-bold sm:text-2xl">
                100 Buy Mobiles → Get a Business Tablet
              </h2>
              <p className="text-xs leading-relaxed text-emerald-50/95 sm:text-sm">
                Complete 100 qualifying Buy Mobiles orders (device value {formatINR(3000)}+ with completed COD handover and no return) to receive a Business Tablet as a dedicated inventory and marketing tool.
              </p>
            </div>

            <div className="w-full rounded-2xl border border-white/15 bg-black/25 px-4 py-3 sm:w-auto sm:text-right">
              <p className="text-[11px] text-emerald-100">Your Completed Buys</p>
              <p className="tabular-nums text-2xl font-bold">
                {completedBuys} / {currentTarget}
              </p>
              <p className="text-[11px] text-amber-200">
                {eligibleForTablet ? "Milestone Reached!" : `${remaining} more qualifying orders`}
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
            <div className="mt-2 flex items-center justify-between text-[11px] text-emerald-100/85">
              <span>{progressPct}% completed</span>
              <span>Only completed, non-returned orders ≥ {formatINR(3000)} count</span>
            </div>
          </div>
        </section>

        {/* Marketing Purpose Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <strong>Business &amp; Marketing Purpose:</strong> Rewards and promotional plans help verified partner shops grow mobile turnover cleanly across Display Mode and Dealer Buy/Sell Mode.
          </p>
        </div>

        {/* Responsive Milestone Breakdown (Cards on mobile, Table on desktop) */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-4 py-3.5 sm:px-5">
            <h3 className="text-sm font-bold text-[#0A2E23]">Rewards Milestone Tiers</h3>
          </div>

          <div className="divide-y divide-zinc-100 md:hidden">
            {REWARD_TIERS.map((tier) => {
              const reached = completedBuys >= tier.target;
              return (
                <div key={tier.target} className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-zinc-900">
                      {tier.target} Buy Mobiles
                    </span>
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
                  </div>
                  <p className="text-xs font-semibold text-emerald-700">{tier.reward}</p>
                  <p className="text-xs leading-relaxed text-zinc-600">{tier.purpose}</p>
                  <p className="tabular-nums text-[11px] font-medium text-zinc-500">
                    Progress:{" "}
                    {tier.unlocked ? `${Math.min(completedBuys, tier.target)} / ${tier.target}` : "Upcoming"}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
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
                            <Tablet className="h-4 w-4" />
                            {tier.reward}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-zinc-400">
                            <Lock className="h-3.5 w-3.5" />
                            {tier.reward}
                          </span>
                        )}
                      </td>
                      <td className="max-w-md px-5 py-4 text-zinc-600">{tier.purpose}</td>
                      <td className="tabular-nums px-5 py-4 font-medium text-zinc-700">
                        {tier.unlocked
                          ? `${Math.min(completedBuys, tier.target)} / ${tier.target}`
                          : "—"}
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

        {/* Offer 2 & Offer 3 Side-by-Side Details Cards */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Banner 2: 1st Month Free Membership */}
          <section
            id="membership-offer"
            className="scroll-mt-28 flex flex-col justify-between rounded-2xl border border-blue-200 bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#0142FC]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Banner 2 • Shop Membership Offer
                </span>
                {subStatus && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      subStatus === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {subscription?.amount === 0 && subStatus === "ACTIVE"
                      ? "Trial Active"
                      : subStatus}
                  </span>
                )}
              </div>

              <h2 className="text-lg font-bold text-[#0A2E23]">
                1st Month FREE • ₹1,000 OFF Renewal Plan
              </h2>
              <p className="text-xs leading-relaxed text-zinc-600">
                Newly onboarded mobile shops get their first 30 days completely free upon KYC verification. Starting month 2, renew at our discounted partner rate instead of standard pricing.
              </p>

              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 text-xs">
                <div className="bg-zinc-50 px-3.5 py-2.5">
                  <p className="text-[11px] text-zinc-500">1st Month (30 Days)</p>
                  <p className="mt-0.5 font-bold text-emerald-700">₹0 • FREE</p>
                </div>
                <div className="bg-zinc-50 px-3.5 py-2.5">
                  <p className="text-[11px] text-zinc-500">From 2nd Month</p>
                  <p className="mt-0.5 font-bold text-zinc-900">
                    <span className="mr-1 font-normal text-zinc-400 line-through">₹2,999</span>
                    {formatINR(SUBSCRIPTION_PRICE)}/mo
                  </p>
                </div>
              </div>

              {subscription && (
                <p className="text-[11px] text-zinc-500">
                  Current cycle valid until{" "}
                  <strong className="text-zinc-800">
                    {formatDateIST(subscription.expiryDate)} IST
                  </strong>
                  .
                </p>
              )}
            </div>

            <Link
              href="/account"
              className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-semibold text-[#0142FC] transition hover:bg-blue-100"
            >
              View My Membership in Account
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Banner 3: Monthly 2nd Sunday 50% OFF Fee Offer */}
          <section
            id="monthly-sale"
            className="scroll-mt-28 flex flex-col justify-between rounded-2xl border border-orange-200 bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-[11px] font-semibold text-orange-700">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Banner 3 • Monthly 2nd Sunday Offer
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    monthlyOfferLive
                      ? "bg-rose-600 text-white"
                      : "bg-orange-100 text-orange-800"
                  }`}
                >
                  {upcomingWindowLabel}
                </span>
              </div>

              <h2 className="text-lg font-bold text-[#0A2E23]">
                Monthly Mega Sale • 50% OFF Checkout Fees
              </h2>
              <p className="text-xs leading-relaxed text-zinc-600">
                On the <strong>2nd Sunday of every month</strong> (00:00 to 23:59 IST), TRADe cuts both COD delivery and platform service fees by 50% automatically at checkout—no coupon code needed.
              </p>

              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 text-xs">
                <div className="bg-zinc-50 px-3 py-2.5">
                  <p className="text-[11px] text-zinc-500">Delivery Fee</p>
                  <p className="mt-0.5 font-bold text-orange-700">
                    {formatINR(PROMO_DELIVERY_FEE)}
                    <span className="ml-1 text-[10px] font-normal text-zinc-400 line-through">
                      {formatINR(DELIVERY_FEE)}
                    </span>
                  </p>
                </div>
                <div className="bg-zinc-50 px-3 py-2.5">
                  <p className="text-[11px] text-zinc-500">Platform Fee</p>
                  <p className="mt-0.5 font-bold text-orange-700">
                    {formatINR(PROMO_PLATFORM_FEE)}
                    <span className="ml-1 text-[10px] font-normal text-zinc-400 line-through">
                      {formatINR(PLATFORM_FEE)}
                    </span>
                  </p>
                </div>
                <div className="bg-emerald-50/70 px-3 py-2.5">
                  <p className="text-[11px] text-emerald-800">You Save</p>
                  <p className="mt-0.5 font-bold text-emerald-700">
                    {formatINR(feeSavings)}/order
                  </p>
                </div>
              </div>
            </div>

            <Link
              href="/mobiles"
              className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3B2B] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Browse Mobiles for Next Offer Window
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
