import type { Metadata } from "next";
import {
  getVerifiedSession,
  isAdminRole,
  requireDealerUnlockedPage,
} from "@/backend/lib/auth";
import { getCatalogData, type CatalogSearchParams } from "@/backend/lib/catalog";
import { AppHeader } from "@/frontend/components/AppHeader";
import { PortalCatalog } from "@/frontend/components/PortalCatalog";

export const metadata: Metadata = {
  title: "Buy Mobiles",
};

export default async function MobilesPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const [session, sp] = await Promise.all([getVerifiedSession(), searchParams]);
  const excludeSellerId =
    session && !isAdminRole(session.accountType) ? session.sub : undefined;

  const [user, catalog] = await Promise.all([
    requireDealerUnlockedPage(),
    session ? getCatalogData(sp, excludeSellerId) : Promise.resolve(null),
  ]);

  const resolvedCatalog =
    catalog ??
    (await getCatalogData(sp, isAdminRole(user.accountType) ? undefined : user.id));

  return (
    <div className="min-h-screen bg-[#f6f7f3]">
      <AppHeader user={user} searchQuery={resolvedCatalog.filters.q} />
      <PortalCatalog
        basePath="/mobiles"
        heading="Buy Mobiles"
        subheading="Compare dealer prices and order with cash on delivery."
        {...resolvedCatalog}
      />
    </div>
  );
}
