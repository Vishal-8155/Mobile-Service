import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { getVerifiedSession, requireActivePageUser } from "@/backend/lib/auth";
import { CONDITION_LABELS } from "@/backend/lib/format";
import { formatDateIST } from "@/backend/lib/time";
import { ImageCarousel } from "@/frontend/components/ImageCarousel";
import { CheckingWarrantyBadge } from "@/frontend/components/CheckingWarrantyBadge";
import { PortalSwitchButton } from "@/frontend/components/PortalSwitchButton";
import { SimilarPhonesTabs } from "@/frontend/components/SimilarPhonesTabs";
import { DeviceHeading } from "@/frontend/components/DeviceHeading";
import { TradeWordmark } from "@/frontend/components/TradeWordmark";

export const metadata: Metadata = {
  title: "Smartphone Specifications",
};

export default async function CustomerDisplayProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [session, { slug }] = await Promise.all([getVerifiedSession(), params]);

  const [user, product, otherPhones] = await Promise.all([
    requireActivePageUser(),
    prisma.product.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        modelName: true,
        ram: true,
        storage: true,
        networkType: true,
        condition: true,
        status: true,
        usageDuration: true,
        buyingDate: true,
        manufacturingDate: true,
        hasBilling: true,
        description: true,
        specifications: true,
        brand: { select: { name: true, slug: true } },
        videos: true,
        images: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true } },
      },
    }),
    session
      ? prisma.product.findMany({
          where: {
            status: "PUBLISHED",
            slug: { not: slug },
          },
          orderBy: { createdAt: "desc" },
          take: 24,
          select: {
            id: true,
            slug: true,
            title: true,
            modelName: true,
            ram: true,
            storage: true,
            networkType: true,
            condition: true,
            status: true,
            brand: { select: { name: true, slug: true } },
            images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  if (
    !product ||
    product.status === "ARCHIVED" ||
    product.status === "PENDING_VERIFICATION" ||
    product.status === "REJECTED"
  ) {
    notFound();
  }


  return (
    <div className="min-h-screen bg-[#f6f7f3]">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              prefetch
              className="text-xl font-bold tracking-tight text-zinc-900"
            >
              <TradeWordmark />
            </Link>
          </div>

          <PortalSwitchButton hasPortalPin={user.hasPortalPin} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Smartphones
        </Link>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8">
          <DeviceHeading product={product} />
          <div className="min-w-0 rounded-3xl border border-[#dfe5df] bg-white p-2.5 sm:p-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-24">
            <ImageCarousel
              images={product.images}
              videos={product.videos}
              title={product.title}
              slug={product.slug}
            />
          </div>

          <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:grid-cols-4">
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">Network</p>
                  <p className="mt-0.5 text-sm font-bold text-zinc-900">
                    {product.networkType}
                  </p>
                </div>
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">Storage</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">
                    {product.storage}
                  </p>
                </div>
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">RAM</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                    {product.ram}
                  </p>
                </div>
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">Condition</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                    {CONDITION_LABELS[product.condition]}
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 text-xs sm:grid-cols-3">
                <div className="bg-white px-3 py-2.5">
                  <p className="text-xs text-zinc-600">Time in use</p>
                  <p className="mt-0.5 font-semibold text-zinc-900">
                    {product.usageDuration || "Not specified"}
                  </p>
                </div>
                <div className="bg-white px-3 py-2.5">
                  <p className="text-xs text-zinc-600">Purchase date</p>
                  <p className="mt-0.5 font-semibold text-zinc-900">
                    {product.buyingDate ? formatDateIST(product.buyingDate) : "—"}
                  </p>
                </div>
                <div className="bg-white px-3 py-2.5">
                  <p className="text-xs text-zinc-600">Billing / Invoice</p>
                  <p className="mt-0.5 font-semibold text-zinc-900">
                    {product.hasBilling ? "Available" : "Not Available"}
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <CheckingWarrantyBadge />
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Condition &amp; Overview
                </h2>
                <p className="mt-1.5 whitespace-pre-line text-sm text-zinc-600">
                  {product.description}
                </p>
              </div>

              {product.specifications && (
                <div className="border-t border-zinc-100 pt-4">
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Product Specifications
                  </h2>
                  <pre className="mt-1.5 whitespace-pre-wrap font-mono text-xs text-zinc-600">
                    {product.specifications}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>

        <SimilarPhonesTabs
          currentPrice={0}
          currentBrandSlug={product.brand.slug}
          currentBrandName={product.brand.name}
          phones={otherPhones.map((p) => ({ ...p, price: 0 }))}
          cardBasePath="/display"
          hidePrice
        />
      </main>
    </div>
  );
}
