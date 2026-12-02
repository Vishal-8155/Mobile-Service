import { getBusinessSettings } from "@/lib/settings";
import { getCachedBrands, getCachedInitialCatalogue } from "@/lib/storefront-cache";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { CatalogueClient } from "@/components/store/CatalogueClient";

export const revalidate = 60;

export default async function MobilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const str = (key: string) =>
    typeof sp[key] === "string" ? (sp[key] as string) : "";

  const initialBrand = str("brand");
  const initialQ = str("q");
  const initialMaxPrice = str("maxPrice");
  const initialMinPrice = str("minPrice");
  const initialCondition = str("condition");
  const initialSort = str("sort") || "recommended";
  const canUseInitialCache =
    !initialQ &&
    !initialMaxPrice &&
    !initialMinPrice &&
    !initialCondition &&
    initialSort === "recommended";

  const [brands, settings, initialCatalogue] = await Promise.all([
    getCachedBrands(),
    getBusinessSettings(),
    canUseInitialCache
      ? getCachedInitialCatalogue(initialBrand || undefined)
      : Promise.resolve(null),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar
        businessName={settings.businessName}
        announcementText={settings.announcementText}
        announcementActive={settings.announcementActive}
      />
      <main className="flex-1">
        <CatalogueClient
          brands={brands}
          initialBrandSlug={initialBrand}
          initialQuery={initialQ}
          initialMaxPrice={initialMaxPrice}
          initialMinPrice={initialMinPrice}
          initialCondition={initialCondition}
          initialSort={initialSort}
          initialProducts={initialCatalogue?.products}
          initialTotal={initialCatalogue?.total}
          initialTotalPages={initialCatalogue?.totalPages}
        />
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
