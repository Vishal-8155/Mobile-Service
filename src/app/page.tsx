import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BatteryCharging,
  Cpu,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  RefreshCcw,
  Tag,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { InventoryStatus, ProductStatus, ReviewStatus } from "@prisma/client";
import { getBusinessSettings } from "@/lib/settings";
import { calcDiscountPercent, formatINR } from "@/lib/format";
import { getAvailableCountMap } from "@/lib/inventory";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { ProductSectionGrid } from "@/components/store/ProductSectionGrid";
import { FaqAccordion } from "@/components/store/FaqAccordion";
import { ProductCardData } from "@/components/store/ProductCard";

export const dynamic = "force-dynamic";

function mapToCardData(
  rows: Array<{
    id: string;
    slug: string;
    title: string;
    ram: string;
    storage: string;
    color: string;
    conditionGrade: string;
    batteryHealth: number | null;
    mrp: number | null;
    sellingPrice: number;
    promoPrice: number | null;
    warrantyMonths: number;
    isVerified: boolean;
    isSampleData: boolean;
    brand: { name: string; slug: string };
    images: Array<{ url: string; altText: string | null }>;
  }>,
  stockMap: Map<string, number>
): ProductCardData[] {
  return rows.map((p) => ({
    ...p,
    availableStock: stockMap.get(p.id) ?? 0,
    discountPercent: calcDiscountPercent(p.mrp, p.promoPrice ?? p.sellingPrice),
  }));
}

export default async function HomePage() {
  const settings = await getBusinessSettings();

  const productSelect = {
    id: true,
    slug: true,
    title: true,
    ram: true,
    storage: true,
    color: true,
    conditionGrade: true,
    batteryHealth: true,
    mrp: true,
    sellingPrice: true,
    promoPrice: true,
    warrantyMonths: true,
    isVerified: true,
    isSampleData: true,
    brand: { select: { name: true, slug: true } },
    images: {
      orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }],
      take: 1,
      select: { url: true, altText: true },
    },
  };

  const publishedWhere = {
    status: ProductStatus.PUBLISHED,
    units: { some: { status: InventoryStatus.AVAILABLE } },
  };

  const [
    brands,
    trendingRaw,
    bestSellingRaw,
    recentRaw,
    premiumRaw,
    budgetRaw,
    dealsRaw,
    approvedReviews,
    activeCoupons,
  ] = await Promise.all([
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({
      where: { ...publishedWhere, isTrending: true },
      select: productSelect,
      take: 4,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { ...publishedWhere, isBestSeller: true },
      select: productSelect,
      take: 4,
      orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
    }),
    prisma.product.findMany({
      where: publishedWhere,
      select: productSelect,
      take: 4,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { ...publishedWhere, sellingPrice: { gte: 35000 } },
      select: productSelect,
      take: 4,
      orderBy: { sellingPrice: "desc" },
    }),
    prisma.product.findMany({
      where: { ...publishedWhere, sellingPrice: { lte: 20000 } },
      select: productSelect,
      take: 4,
      orderBy: { sellingPrice: "asc" },
    }),
    prisma.product.findMany({
      where: { ...publishedWhere, mrp: { not: null } },
      select: productSelect,
      take: 8,
    }),
    prisma.review.findMany({
      where: { status: ReviewStatus.APPROVED },
      include: {
        customer: { select: { name: true } },
        product: { select: { title: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.coupon.findMany({
      where: { isActive: true },
      take: 3,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const sortedDealsRaw = [...dealsRaw]
    .sort(
      (a, b) =>
        calcDiscountPercent(b.mrp, b.promoPrice ?? b.sellingPrice) -
        calcDiscountPercent(a.mrp, a.promoPrice ?? a.sellingPrice)
    )
    .slice(0, 4);

  const allProductIds = Array.from(
    new Set([
      ...trendingRaw.map((p) => p.id),
      ...bestSellingRaw.map((p) => p.id),
      ...recentRaw.map((p) => p.id),
      ...premiumRaw.map((p) => p.id),
      ...budgetRaw.map((p) => p.id),
      ...sortedDealsRaw.map((p) => p.id),
    ])
  );
  const stockMap = await getAvailableCountMap(allProductIds);

  const trending = mapToCardData(trendingRaw, stockMap);
  const bestSelling = mapToCardData(bestSellingRaw, stockMap);
  const recent = mapToCardData(recentRaw, stockMap);
  const premium = mapToCardData(premiumRaw, stockMap);
  const budget = mapToCardData(budgetRaw, stockMap);
  const deals = mapToCardData(sortedDealsRaw, stockMap);

  const heroPhone = premium[0] ?? recent[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar
        businessName={settings.businessName}
        announcementText={settings.announcementText}
        announcementActive={settings.announcementActive}
      />

      <main className="flex-1">
        {/* Hero Campaign */}
        <section className="border-b border-zinc-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold tracking-wide text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{settings.heroBadge}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-950 leading-[1.1]">
                {settings.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-zinc-600 max-w-2xl leading-relaxed">
                {settings.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/mobiles"
                  className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-600 transition-colors"
                >
                  <span>Browse Certified Phones</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-6 py-3.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors"
                >
                  <span>40-Point QC Report</span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-zinc-100 max-w-lg">
                <div>
                  <div className="text-xl font-extrabold text-zinc-950">40-Point</div>
                  <div className="text-xs text-zinc-500">Lab Hardware Check</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-zinc-950">Up to 12M</div>
                  <div className="text-xs text-zinc-500">Hardware Warranty</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-zinc-950">7-Day</div>
                  <div className="text-xs text-zinc-500">Easy Replacement</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              {heroPhone ? (
                <Link
                  href={`/product/${heroPhone.slug}`}
                  className="block rounded-3xl border border-zinc-200 bg-zinc-50/70 p-6 hover:border-zinc-300 transition-all group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
                    <span className="uppercase tracking-wider">{heroPhone.brand.name} Spotlight</span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
                      {heroPhone.conditionGrade}
                    </span>
                  </div>
                  <div className="my-4 flex items-center justify-center">
                    <img
                      src={heroPhone.images[0]?.url || "/samples/iphone-15-pro.svg"}
                      alt={heroPhone.title}
                      className="h-64 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex items-end justify-between border-t border-zinc-200/80 pt-4">
                    <div>
                      <h2 className="text-lg font-bold text-zinc-950">{heroPhone.title}</h2>
                      <p className="text-xs text-zinc-500">
                        {heroPhone.ram} • {heroPhone.storage} • {heroPhone.batteryHealth ?? 90}% Battery
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-extrabold text-zinc-950 tabular-nums">
                        {formatINR(heroPhone.promoPrice ?? heroPhone.sellingPrice)}
                      </div>
                      {heroPhone.mrp && (
                        <div className="text-xs text-zinc-400 line-through tabular-nums">
                          {formatINR(heroPhone.mrp)}
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {/* Shop by Brand */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Shop by Brand</h2>
              <p className="text-sm text-zinc-500 mt-0.5">
                Pick from India&apos;s most trusted smartphone makers
              </p>
            </div>
            <Link href="/mobiles" className="text-sm font-semibold text-emerald-700 hover:underline">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {brands.map((brand) => (
              <Link
                key={brand.id}
                href={`/brand/${brand.slug}`}
                className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 hover:border-zinc-950 hover:shadow-xs transition-all"
              >
                <span className="text-sm font-bold text-zinc-900">{brand.name}</span>
                <ArrowRight className="h-4 w-4 text-zinc-400" />
              </Link>
            ))}
          </div>
        </section>

        {/* Shop by Budget Tiers */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="text-xl font-bold text-zinc-950">Shop by Budget</h2>
                <p className="text-sm text-zinc-500">
                  Quality-checked devices for every price bracket in INR
                </p>
              </div>
              {activeCoupons.length > 0 && (
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                  <Tag className="h-3.5 w-3.5" />
                  <span>Use code <strong className="font-mono">{activeCoupons[0].code}</strong> at checkout</span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { label: "Under ₹5,000", desc: "Reliable daily 4G/5G phones", href: "/mobiles?maxPrice=5000" },
                { label: "Under ₹10,000", desc: "Value performers & 128GB", href: "/mobiles?maxPrice=10000" },
                { label: "Under ₹15,000", desc: "AMOLED & 5G mid-rangers", href: "/mobiles?maxPrice=15000" },
                { label: "Under ₹20,000", desc: "OIS cameras & fast charging", href: "/mobiles?maxPrice=20000" },
              ].map((tier) => (
                <Link
                  key={tier.label}
                  href={tier.href}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-colors group"
                >
                  <div className="text-base font-bold">{tier.label}</div>
                  <div className="text-xs text-zinc-500 group-hover:text-zinc-300 mt-1">
                    {tier.desc}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Trending Smartphones */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Trending Smartphones</h2>
              <p className="text-sm text-zinc-500">Most viewed lab-certified devices this week</p>
            </div>
            <Link href="/mobiles?sort=recommended" className="text-sm font-semibold text-emerald-700 hover:underline">
              Explore →
            </Link>
          </div>
          <ProductSectionGrid products={trending} />
        </section>

        {/* Best-Selling Phones */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Best-Selling Phones</h2>
              <p className="text-sm text-zinc-500">Customer favourites with proven value</p>
            </div>
            <Link href="/mobiles?sort=best_selling" className="text-sm font-semibold text-emerald-700 hover:underline">
              See Best Sellers →
            </Link>
          </div>
          <ProductSectionGrid products={bestSelling} />
        </section>

        {/* Premium Refurbished Flagships */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Premium Flagships</h2>
              <p className="text-sm text-zinc-500">Like-New &amp; Excellent Pro models with up to 12M warranty</p>
            </div>
            <Link href="/mobiles?minPrice=35000" className="text-sm font-semibold text-emerald-700 hover:underline">
              All Flagships →
            </Link>
          </div>
          <ProductSectionGrid products={premium} />
        </section>

        {/* Budget Smartphones */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Budget Smartphones</h2>
              <p className="text-sm text-zinc-500">Verified phones under ₹20,000</p>
            </div>
            <Link href="/mobiles?maxPrice=20000" className="text-sm font-semibold text-emerald-700 hover:underline">
              Shop Budget →
            </Link>
          </div>
          <ProductSectionGrid products={budget} />
        </section>

        {/* Recently Added & Special Deals */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 gap-12">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Special Deals &amp; Big Savings</h2>
                <p className="text-sm text-zinc-500">Highest markdowns against original retail MRP</p>
              </div>
              <Link href="/mobiles?sort=discount" className="text-sm font-semibold text-emerald-700 hover:underline">
                All Deals →
              </Link>
            </div>
            <ProductSectionGrid products={deals} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Recently Added</h2>
                <p className="text-sm text-zinc-500">Freshly inspected units added to inventory</p>
              </div>
              <Link href="/mobiles?sort=newest" className="text-sm font-semibold text-emerald-700 hover:underline">
                Newest Arrivals →
              </Link>
            </div>
            <ProductSectionGrid products={recent} />
          </div>
        </section>

        {/* Why Buy From Us + 40-Point Quality Check + Warranty */}
        <section className="border-y border-zinc-200 bg-white py-16 mt-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                The {settings.businessName} Standard
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-zinc-950">
                40-Point Hardware Verification. Zero Guesswork.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-zinc-600">
                Unlike unverified marketplaces, every individual device is inspected by our certified technicians before it goes live.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  icon: Cpu,
                  title: "40-Point Lab Diagnostics",
                  desc: "Display touch grid, Face ID/fingerprint, 5G antennas, speakers, mics, and charging IC tested individually.",
                },
                {
                  icon: BatteryCharging,
                  title: "Verified Battery Health",
                  desc: "Actual battery health percentage measured and disclosed transparently on every product page.",
                },
                {
                  icon: BadgeCheck,
                  title: "Clean IMEI & Ownership Check",
                  desc: "Every unit passes legal IMEI verification and full multi-pass privacy data wipe.",
                },
                {
                  icon: ShieldCheck,
                  title: "Up to 12 Months Warranty",
                  desc: "Comprehensive motherboard, display malfunction, and component warranty backed by our service desk.",
                },
                {
                  icon: RefreshCcw,
                  title: "7-Day Easy Replacement",
                  desc: "Not satisfied with the condition grade? Request a smooth return or replacement within 7 days.",
                },
                {
                  icon: Truck,
                  title: "Insured Pan-India Delivery",
                  desc: "Tamper-evident packaging with live order tracking and Cash on Delivery across India.",
                },
              ].map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-950">{feature.title}</h3>
                  <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Customer Reviews (Only authentic approved reviews from DB) */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Verified Buyer Reviews</h2>
              <p className="text-sm text-zinc-500">
                Real feedback from customers who purchased through {settings.businessName}
              </p>
            </div>
          </div>

          {approvedReviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {approvedReviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl border border-zinc-200 bg-white p-6">
                  <div className="flex items-center gap-1 text-amber-500 mb-2">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-amber-500" />
                    ))}
                  </div>
                  {rev.title && (
                    <h3 className="text-sm font-bold text-zinc-950">{rev.title}</h3>
                  )}
                  <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">{rev.comment}</p>
                  <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-800">{rev.customer.name}</span>
                    {rev.isVerifiedBuyer && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <BadgeCheck className="h-3.5 w-3.5" /> Verified Buyer
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-950">
                    We only publish authentic, moderated buyer reviews
                  </p>
                  <p className="text-xs text-zinc-500">
                    Once customers receive their delivered devices and submit reviews, approved feedback appears here.
                  </p>
                </div>
              </div>
              <Link
                href="/mobiles"
                className="shrink-0 rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Shop Phones
              </Link>
            </div>
          )}
        </section>

        {/* FAQ Section */}
        <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pb-16">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-zinc-950">Frequently Asked Questions</h2>
            <p className="text-sm text-zinc-500 mt-1">
              Everything you need to know about buying a certified pre-owned phone
            </p>
          </div>
          <FaqAccordion />
        </section>
      </main>

      <Footer
        businessName={settings.businessName}
        tagline={settings.tagline}
        contactPhone={settings.contactPhone}
        whatsappNumber={settings.whatsappNumber}
        supportEmail={settings.supportEmail}
        address={settings.address}
        city={settings.city}
        state={settings.state}
        pincode={settings.pincode}
      />
    </div>
  );
}
