import type { Metadata } from "next";
import Link from "next/link";
import {
  getVerifiedSession,
  isAdminRole,
  requireActivePageUser,
} from "@/backend/lib/auth";
import { getCatalogData, type CatalogSearchParams } from "@/backend/lib/catalog";
import { PortalCatalog } from "@/frontend/components/PortalCatalog";
import { PortalSwitchButton } from "@/frontend/components/PortalSwitchButton";

export const metadata: Metadata = {
  title: "Customer View",
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const [session, sp] = await Promise.all([getVerifiedSession(), searchParams]);
  const [user, catalog] = await Promise.all([
    requireActivePageUser(),
    session ? getCatalogData(sp) : Promise.resolve(null),
  ]);
  const resolvedCatalog = catalog ?? (await getCatalogData(sp));
  const showPinSpotlight = !isAdminRole(user.accountType) && !user.hasPortalPin;

  return (
    <div className="min-h-screen bg-zinc-50">
      <header
        className={`border-b border-zinc-200 bg-white ${
          showPinSpotlight ? "relative" : "sticky top-0 z-30"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xl font-bold tracking-tight text-zinc-900"
            >
              TRAD<span className="text-[#0142FC]">e</span>
            </Link>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              Customer View
            </span>
          </div>

          <PortalSwitchButton
            hasPortalPin={user.hasPortalPin}
            showSpotlight={showPinSpotlight}
          />
        </div>
      </header>

      <PortalCatalog
        basePath="/"
        cardBasePath="/display"
        hidePrice
        heading="Available Smartphones"
        subheading="Inspect specifications, 4G/5G support, storage, and condition"
        {...resolvedCatalog}
      />
    </div>
  );
}
