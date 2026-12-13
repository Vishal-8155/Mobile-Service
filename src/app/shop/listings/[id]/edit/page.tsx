import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/backend/lib/prisma";
import { requireShopPage } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopSellerFilter,
} from "@/backend/lib/company-shop";
import { ShopShell } from "@/frontend/components/shop/ShopShell";
import { SellForm } from "@/frontend/components/SellForm";

export const metadata: Metadata = {
  title: "Edit Mobile | Company Shop",
};

export const dynamic = "force-dynamic";

export default async function ShopEditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireShopPage();
  const { id } = await params;
  const companyShop = await ensureCompanyShopUser();

  const [product, brands] = await Promise.all([
    prisma.product.findFirst({
      where: {
        id,
        ...getCompanyShopSellerFilter(companyShop.id),
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <ShopShell user={user} shopName={companyShop.shopName} activePath="/shop/listings">
      <div className="mx-auto max-w-3xl space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Edit Company Shop Mobile
          </h1>
          <p className="text-sm text-zinc-500">{product.title}</p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-7">
          <SellForm
            brands={brands}
            mode="shop"
            initialListing={{
              id: product.id,
              brandId: product.brandId,
              title: product.title,
              modelName: product.modelName,
              ram: product.ram,
              storage: product.storage,
              networkType: product.networkType === "4G" ? "4G" : "5G",
              price: product.price,
              condition: product.condition,
              description: product.description,
              specifications: product.specifications || "",
              images: product.images.map((i) => i.url),
              videos: product.videos || [],
            }}
          />
        </div>
      </div>
    </ShopShell>
  );
}
