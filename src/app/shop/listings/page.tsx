import type { Metadata } from "next";
import Link from "next/link";
import { PlusCircle, Smartphone } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireShopPage } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopSellerFilter,
} from "@/backend/lib/company-shop";
import { formatINR } from "@/backend/lib/format";
import { ShopShell } from "@/frontend/components/shop/ShopShell";
import { ShopListingActions } from "@/frontend/components/shop/ShopListingActions";

export const metadata: Metadata = {
  title: "Company Shop Inventory",
};

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  PUBLISHED: "bg-emerald-50 text-emerald-700",
  RESERVED: "bg-amber-50 text-amber-700",
  SOLD: "bg-blue-50 text-blue-700",
  ARCHIVED: "bg-zinc-100 text-zinc-600",
};

export default async function ShopListingsPage() {
  const user = await requireShopPage();
  const companyShop = await ensureCompanyShopUser();

  const products = await prisma.product.findMany({
    where: getCompanyShopSellerFilter(companyShop.id),
    include: {
      brand: { select: { id: true, name: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <ShopShell user={user} shopName={companyShop.shopName} activePath="/shop/listings">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              Company Shop Inventory
            </h1>
            <p className="text-sm text-zinc-500">
              {products.length} mobile{products.length === 1 ? "" : "s"} managed by{" "}
              {companyShop.shopName}
            </p>
          </div>
          <Link
            href="/shop/listings/new"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <PlusCircle className="h-4 w-4" />
            Add Mobile
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
            <Smartphone className="mx-auto h-8 w-8 text-zinc-300" />
            <p className="mt-2 text-sm font-semibold text-zinc-800">
              No mobiles in Company Shop inventory yet
            </p>
            <Link
              href="/shop/listings/new"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <PlusCircle className="h-4 w-4" />
              Add First Mobile
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-100">
                    {product.images[0]?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.images[0].url}
                        alt={product.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Smartphone className="h-6 w-6 text-zinc-400" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-zinc-900">
                        {product.title}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE[product.status] || "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {product.status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      {product.brand.name} • {product.modelName} • {product.ram} /{" "}
                      {product.storage} • {product.networkType}
                    </p>
                    <p className="mt-1 text-sm font-bold text-emerald-700">
                      {formatINR(product.price)}
                    </p>
                  </div>
                </div>

                <ShopListingActions productId={product.id} status={product.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </ShopShell>
  );
}
