import { notFound } from "next/navigation";
import { getBusinessSettings } from "@/lib/settings";
import { getCachedBrands, getCachedInitialCatalogue } from "@/lib/storefront-cache";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { CatalogueClient } from "@/components/store/CatalogueClient";

export const revalidate = 60;

export default async function BrandPage({
  params,
}: {
  params: Promise<{ brand: string }>;
}) {
  const { brand: brandSlug } = await params;
  const [brands, settings, initialCatalogue] = await Promise.all([
    getCachedBrands(),
    getBusinessSettings(),
    getCachedInitialCatalogue(brandSlug),
  ]);

  const brandRecord = brands.find((b) => b.slug === brandSlug);
  if (!brandRecord) {
    notFound();
  }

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
          initialBrandSlug={brandRecord.slug}
          initialProducts={initialCatalogue.products}
          initialTotal={initialCatalogue.total}
          initialTotalPages={initialCatalogue.totalPages}
          pageTitle={`Refurbished & Pre-Owned ${brandRecord.name} Phones`}
          pageSubtitle={
            brandRecord.description ||
            `Lab-inspected ${brandRecord.name} smartphones with warranty and transparent condition reports.`
          }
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
