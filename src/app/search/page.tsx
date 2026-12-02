import { prisma } from "@/lib/prisma";
import { getBusinessSettings } from "@/lib/settings";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { CatalogueClient } from "@/components/store/CatalogueClient";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const [brands, settings] = await Promise.all([
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } }),
    getBusinessSettings(),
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
          initialQuery={q}
          pageTitle={q ? `Search results for "${q}"` : "Search Smartphones"}
          pageSubtitle="Refine results using storage, battery health, price, and condition filters"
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
