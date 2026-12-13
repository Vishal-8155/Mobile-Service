import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireShopPage } from "@/backend/lib/auth";
import { ensureCompanyShopUser } from "@/backend/lib/company-shop";
import { ShopShell } from "@/frontend/components/shop/ShopShell";
import { SellForm } from "@/frontend/components/SellForm";

export const metadata: Metadata = {
  title: "Add Mobile | Company Shop",
};

export const dynamic = "force-dynamic";

export default async function ShopNewListingPage() {
  const user = await requireShopPage();
  const [companyShop, brands] = await Promise.all([
    ensureCompanyShopUser(),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <ShopShell
      user={user}
      shopName={companyShop.shopName}
      activePath="/shop/listings/new"
    >
      <div className="mx-auto max-w-3xl space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Add Mobile to Company Shop
          </h1>
          <p className="text-sm text-zinc-500">
            Listed devices publish immediately to the main Marketplace under{" "}
            {companyShop.shopName} with Seller Pickup OTP enabled.
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-7">
          <SellForm brands={brands} mode="shop" />
        </div>
      </div>
    </ShopShell>
  );
}
