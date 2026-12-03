import type { Metadata } from "next";
import { isAdminRole, requireActivePageUser } from "@/lib/auth";
import { getCatalogData, type CatalogSearchParams } from "@/lib/catalog";
import { AppHeader } from "@/components/AppHeader";
import { PortalCatalog } from "@/components/PortalCatalog";

export const metadata: Metadata = {
  title: "Phone Portal",
};

function getPortalGreeting(name: string, shopName: string): string {
  const trimmed = name.trim();
  if (!trimmed) return shopName;
  const parts = trimmed.split(/\s+/);
  const last = parts[parts.length - 1];
  return /ji$/i.test(last) ? last : `${last} ji`;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const [user, sp] = await Promise.all([requireActivePageUser(), searchParams]);
  const catalog = await getCatalogData(
    sp,
    isAdminRole(user.accountType) ? undefined : user.id
  );
  const greeting = getPortalGreeting(user.name, user.shopName);

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />
      <PortalCatalog
        basePath="/"
        heading={`Welcome, ${greeting}`}
        subheading={`Your Phone Portal • ${user.shopName}`}
        {...catalog}
      />
    </div>
  );
}
