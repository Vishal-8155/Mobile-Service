import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { isAdminRole, requireActivePageUser } from "@/backend/lib/auth";
import { isMonthlyOfferActive } from "@/backend/lib/promo";
import { HeaderPromoSlider } from "@/frontend/components/HeaderPromoSlider";
import { HeaderSearchBar } from "@/frontend/components/HeaderSearchBar";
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
  const [user, sp] = await Promise.all([requireActivePageUser(), searchParams]);
  const catalog = await getCatalogData(sp);
  const showPinSpotlight = !isAdminRole(user.accountType) && !user.hasPortalPin;
  const searchQuery = sp.q?.trim() || "";
  const monthlyOfferActive = isMonthlyOfferActive();

  return (
    <div className="min-h-screen bg-zinc-50">
      <header
        className={`border-b border-zinc-200 bg-white ${
          showPinSpotlight ? "relative" : "sticky top-0 z-30"
        }`}
      >
        <HeaderPromoSlider monthlyOfferActive={monthlyOfferActive} />
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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

          <div className="hidden max-w-xs flex-1 items-center md:flex">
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
        subheading="Browse available models with complete specifications"
        {...catalog}
      />
    </div>
  );
}
