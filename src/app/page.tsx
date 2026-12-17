import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isAdminRole, requireActivePageUser } from "@/backend/lib/auth";
import { getPortalMode, resolvePortalRoute } from "@/backend/lib/portal-mode";
import { HeaderSearchBar } from "@/frontend/components/HeaderSearchBar";
import { TradeWordmark } from "@/frontend/components/TradeWordmark";
import { getCatalogData, type CatalogSearchParams } from "@/backend/lib/catalog";
import { PortalCatalog } from "@/frontend/components/PortalCatalog";
import { PortalSwitchButton } from "@/frontend/components/PortalSwitchButton";

export const metadata: Metadata = {
  title: "Smartphones",
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const decision = resolvePortalRoute("/", getPortalMode());
  if (decision.action === "redirect") {
    redirect(decision.target);
  }
  const [user, sp] = await Promise.all([requireActivePageUser(), searchParams]);
  const catalog = await getCatalogData(sp);
  const showPinSpotlight = !isAdminRole(user.accountType) && !user.hasPortalPin;
  const searchQuery = sp.q?.trim() || "";

  return (
    <div className="min-h-screen bg-[#f6f7f3]">
      <header
        className={`[&_input]:h-10 [&_input]:text-sm [&_input]:placeholder:text-zinc-500 border-b border-zinc-200 bg-white ${
          showPinSpotlight ? "relative" : "sticky top-0 z-30"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-2xl font-extrabold tracking-tight text-zinc-900"
            >
              <TradeWordmark />
            </Link>
          </div>

          <div className="hidden max-w-lg flex-1 items-center md:flex">
            <Suspense fallback={null}>
              <HeaderSearchBar
                initialQuery={searchQuery}
                searchAction="/"
                hidePrice
              />
            </Suspense>
          </div>

          <PortalSwitchButton
            hasPortalPin={user.hasPortalPin}
            showSpotlight={showPinSpotlight}
          />
        </div>

        <div className="border-t border-zinc-100 px-4 py-2 md:hidden">
          <Suspense fallback={null}>
            <HeaderSearchBar
              initialQuery={searchQuery}
              searchAction="/"
              hidePrice
            />
          </Suspense>
        </div>
      </header>

      <PortalCatalog
        basePath="/"
        cardBasePath="/display"
        hidePrice
        heading="Smartphones"
        subheading="Explore dealer listings and compare two phones side by side."
        {...catalog}
        priceBuckets={[]}
      />
    </div>
  );
}
