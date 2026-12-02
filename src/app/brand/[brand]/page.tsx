import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBusinessSettings } from "@/lib/settings";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { CatalogueClient } from "@/components/store/CatalogueClient";

export const dynamic = "force-dynamic";

export default async function BrandPage({
  params,
}: {
  params: Promise<{ brand: string }>;
}) {
  const { brand: brandSlug } = await params;
  const [brandRecord, brands, settings] = await Promise.all([
    prisma.brand.findUnique({ where: { slug: brandSlug } }),
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } }),
    getBusinessSettings(),
  ]);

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
