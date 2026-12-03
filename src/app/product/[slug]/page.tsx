import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdminRole, requireActivePageUser } from "@/lib/auth";
import { CONDITION_LABELS, formatINR } from "@/lib/format";
import { AppHeader } from "@/components/AppHeader";
import { ImageCarousel } from "@/components/ImageCarousel";
import { BuyButton } from "@/components/BuyButton";
import { SimilarPhonesTabs } from "@/components/SimilarPhonesTabs";
import { PRODUCT_STATUS_STYLES } from "@/components/status";

export const metadata: Metadata = {
  title: "Product Details",
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireActivePageUser();
  const { slug } = await params;

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      brand: true,
      seller: { select: { id: true, name: true, shopName: true } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!product || product.status === "ARCHIVED") {
    notFound();
  }

  const isOwner = product.sellerId === user.id;
  const statusStyle = PRODUCT_STATUS_STYLES[product.status];

  const otherPhones = await prisma.product.findMany({
    where: {
      status: "PUBLISHED",
      id: { not: product.id },
      ...(!isAdminRole(user.accountType) ? { sellerId: { not: user.id } } : {}),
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
      price: true,
      condition: true,
      status: true,
      brand: { select: { name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
    },
  });

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <Link
          href="/mobiles"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Mobiles
        </Link>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <ImageCarousel images={product.images} title={product.title} slug={product.slug} />

          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  {product.brand.name}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyle.badgeClass}`}
                >
                  {statusStyle.label}
                </span>
              </div>

              <h1 className="mt-2 text-2xl font-bold text-zinc-900">
                {product.title}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">{product.modelName}</p>

              <p className="tabular-nums mt-4 text-3xl font-bold text-zinc-900">
                {formatINR(product.price)}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-3 text-center">
                <div>
                  <p className="text-[11px] text-zinc-500">RAM</p>
                  <p className="text-xs font-semibold text-zinc-900">{product.ram}</p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Storage</p>
                  <p className="text-xs font-semibold text-zinc-900">{product.storage}</p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Condition</p>
                  <p className="text-xs font-semibold text-zinc-900">
                    {CONDITION_LABELS[product.condition]}
                  </p>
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
                  <BuyButton productId={product.id} defaultPhone={user.phone} />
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

              {product.specifications && (
                <div className="border-t border-zinc-100 pt-4">
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Technical Specifications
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
          currentPrice={product.price}
          currentBrandSlug={product.brand.slug}
          currentBrandName={product.brand.name}
          phones={otherPhones}
        />
      </main>
    </div>
  );
}
