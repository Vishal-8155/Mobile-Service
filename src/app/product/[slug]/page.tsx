import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShieldCheck, Truck } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import {
  getVerifiedSession,
  isAdminRole,
  requireDealerUnlockedPage,
} from "@/backend/lib/auth";
import { CONDITION_LABELS } from "@/backend/lib/format";
import { formatDateIST } from "@/backend/lib/time";
import { AppHeader } from "@/frontend/components/AppHeader";
import { ImageCarousel } from "@/frontend/components/ImageCarousel";
import { BuyButton } from "@/frontend/components/BuyButton";
import { CheckingWarrantyBadge } from "@/frontend/components/CheckingWarrantyBadge";
import { SimilarPhonesTabs } from "@/frontend/components/SimilarPhonesTabs";
import { DeviceHeading } from "@/frontend/components/DeviceHeading";

export const metadata: Metadata = {
  title: "Product Details",
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [session, { slug }] = await Promise.all([getVerifiedSession(), params]);
  const excludeSellerFilter =
    session && !isAdminRole(session.accountType)
      ? { sellerId: { not: session.sub } }
      : {};

  const [user, product, otherPhones] = await Promise.all([
    requireDealerUnlockedPage(),
    prisma.product.findUnique({
      where: { slug },
      include: {
        brand: true,
        images: { orderBy: { sortOrder: "asc" } },
      },
    }),
    session
      ? prisma.product.findMany({
          where: {
            status: "PUBLISHED",
            slug: { not: slug },
            ...excludeSellerFilter,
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
            price: true,
            condition: true,
            status: true,
            brand: { select: { name: true, slug: true } },
            images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  if (!product || product.status === "ARCHIVED") {
    notFound();
  }

  const isOwner = product.sellerId === user.id;
  const canViewUnpublished = isOwner || isAdminRole(user.accountType);
  if (
    (product.status === "PENDING_VERIFICATION" ||
      product.status === "REJECTED") &&
    !canViewUnpublished
  ) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#f6f7f3]">
      <AppHeader user={user} />

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 pb-24 sm:px-6 sm:py-6 md:pb-8">
        <Link
          href="/mobiles"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Mobiles
        </Link>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8">
          <DeviceHeading product={product} dealerPrice={product.price} />
          <div className="min-w-0 rounded-3xl border border-[#dfe5df] bg-white p-2.5 sm:p-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-36">
            <ImageCarousel
              images={product.images}
              videos={product.videos}
              title={product.title}
              slug={product.slug}
            />
          </div>

          <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
            <div className="rounded-3xl border border-[#dfe5df] bg-white p-4 sm:p-6">
              <CheckingWarrantyBadge />

              <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:grid-cols-4">
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">Network</p>
                  <p className="mt-0.5 text-xs font-bold text-zinc-900">{product.networkType}</p>
                </div>
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">Storage</p>
                  <p className="mt-0.5 text-xs font-bold text-emerald-700">{product.storage}</p>
                </div>
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">RAM</p>
                  <p className="mt-0.5 text-xs font-semibold text-zinc-900">{product.ram}</p>
                </div>
                <div className="bg-white px-3.5 py-3">
                  <p className="text-xs font-medium text-zinc-600">Condition</p>
                  <p className="mt-0.5 text-xs font-semibold text-zinc-900">
                    {CONDITION_LABELS[product.condition]}
                  </p>
                </div>
              </div>

              <div className="mt-3 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white text-xs sm:grid sm:grid-cols-4 sm:gap-px sm:divide-y-0 sm:bg-zinc-200">
                <div className="flex items-center justify-between bg-white px-3.5 py-2.5 sm:block sm:px-3">
                  <p className="text-xs text-zinc-600">Time in use</p>
                  <p className="font-semibold text-zinc-900 sm:mt-0.5">
                    {product.usageDuration || "—"}
                  </p>
                </div>
                <div className="flex items-center justify-between bg-white px-3.5 py-2.5 sm:block sm:px-3">
                  <p className="text-xs text-zinc-600">Purchase date</p>
                  <p className="font-semibold text-zinc-900 sm:mt-0.5">
                    {product.buyingDate ? formatDateIST(product.buyingDate) : "—"}
                  </p>
                </div>
                <div className="flex items-center justify-between bg-white px-3.5 py-2.5 sm:block sm:px-3">
                  <p className="text-xs text-zinc-600">Manufactured</p>
                  <p className="font-semibold text-zinc-900 sm:mt-0.5">
                    {product.manufacturingDate
                      ? formatDateIST(product.manufacturingDate)
                      : "—"}
                  </p>
                </div>
                <div className="flex items-center justify-between bg-white px-3.5 py-2.5 sm:block sm:px-3">
                  <p className="text-xs text-zinc-600">Billing</p>
                  <div className="text-right sm:mt-0.5 sm:text-left">
                    <p className="font-semibold text-zinc-900">
                      {product.hasBilling
                        ? product.billNumber
                          ? `Available (#${product.billNumber})`
                          : "Available"
                        : "No"}
                    </p>
                    {product.hasBilling && product.billingPhoto && (
                      <a
                        href={product.billingPhoto}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-block text-[11px] font-medium text-emerald-700 hover:underline"
                      >
                        View Bill Photo
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                {isOwner ? (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs font-medium text-zinc-700">
                    This is your own listing. Manage it from your{" "}
                    <Link href="/account" className="font-semibold text-emerald-700 underline">
                      Account
                    </Link>
                    .
                  </div>
                ) : product.status === "PUBLISHED" ? (
                  <BuyButton
                    productId={product.id}
                    productPrice={product.price}
                    defaultPhone={user.phone}
                    hasPortalPin={user.hasPortalPin}
                  />
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                    This device is currently {product.status.toLowerCase()} and unavailable for ordering.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Description</h2>
                <p className="mt-1.5 whitespace-pre-line text-sm text-zinc-600">
                  {product.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-2.5 rounded-2xl border border-emerald-100 bg-[#f0f8f4] p-3.5 sm:grid-cols-3 sm:p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <p className="text-xs font-semibold text-[#0B3B2B]">Dealer-verified listing</p>
              <p className="mt-0.5 text-[11px] text-emerald-900/70">Photos and core specs are provided by the seller.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <p className="text-xs font-semibold text-[#0B3B2B]">Review before you buy</p>
              <p className="mt-0.5 text-[11px] text-emerald-900/70">Inspect the gallery, condition, billing, and warranty cues.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <p className="text-xs font-semibold text-[#0B3B2B]">COD delivery flow</p>
              <p className="mt-0.5 text-[11px] text-emerald-900/70">Place an order with OTP-verified handover.</p>
            </div>
          </div>
        </div>

        <SimilarPhonesTabs
          currentPrice={product.price}
          currentBrandSlug={product.brand.slug}
          currentBrandName={product.brand.name}
          phones={otherPhones}
        />
      </main>
    </div>
  );
}
