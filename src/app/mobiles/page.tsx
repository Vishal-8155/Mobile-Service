import type { Metadata } from "next";
import { isAdminRole, requireActivePageUser } from "@/lib/auth";
import { getCatalogData, type CatalogSearchParams } from "@/lib/catalog";
import { AppHeader } from "@/components/AppHeader";
import { PortalCatalog } from "@/components/PortalCatalog";

export const metadata: Metadata = {
  title: "Buy Mobiles",
};

export default async function MobilesPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const [user, sp] = await Promise.all([requireActivePageUser(), searchParams]);
  const catalog = await getCatalogData(
    sp,
    isAdminRole(user.accountType) ? undefined : user.id
  );

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />
      <PortalCatalog
        basePath="/mobiles"
        heading="Buy Mobiles"
        subheading="Inspected smartphones ready for Cash on Delivery"
        {...catalog}
      />
    </div>
  );
}
