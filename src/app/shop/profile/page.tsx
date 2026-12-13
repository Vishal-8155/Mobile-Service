import type { Metadata } from "next";
import { requireShopPage } from "@/backend/lib/auth";
import { ensureCompanyShopUser } from "@/backend/lib/company-shop";
import { ShopShell } from "@/frontend/components/shop/ShopShell";
import { ShopProfileForm } from "@/frontend/components/shop/ShopProfileForm";

export const metadata: Metadata = {
  title: "Company Shop Profile",
};

export const dynamic = "force-dynamic";

export default async function ShopProfilePage() {
  const user = await requireShopPage();
  const companyShop = await ensureCompanyShopUser();

  return (
    <ShopShell user={user} shopName={companyShop.shopName} activePath="/shop/profile">
      <div className="mx-auto max-w-2xl space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Company Shop Pickup Profile
          </h1>
          <p className="text-sm text-zinc-500">
            Configure the address, phone, and Google Maps pin shown to Delivery Partners
            when collecting Company Shop orders.
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6">
          <ShopProfileForm
            initialShopName={companyShop.shopName}
            initialPhone={companyShop.phone}
            initialAddress={companyShop.address}
            initialGoogleMapsUrl={companyShop.googleMapsUrl}
            initialLatitude={companyShop.latitude}
            initialLongitude={companyShop.longitude}
          />
        </div>
      </div>
    </ShopShell>
  );
}
