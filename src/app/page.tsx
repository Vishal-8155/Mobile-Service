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
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";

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
    <div className="min-h-screen bg-[#FAF8F4]">
      <header
        className={`border-b border-zinc-200 bg-white ${
          showPinSpotlight ? "relative" : "sticky top-0 z-30"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xl font-bold tracking-tight text-zinc-900"
            >
              <TradeWordmark />
            </Link>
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

      <section
        className="hidden border-b border-emerald-100/80 bg-[#f0f8f4]/80 sm:block"
        aria-label="Customer shopping guidance"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-1.5 px-4 py-2 text-xs text-[#0B3B2B] sm:px-6">
          <span className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            Dealer-verified listings
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
            Real photos and device specs
          </span>
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
            Compare models at a glance
          </span>
        </div>
      </section>

      <PortalCatalog
        basePath="/"
        cardBasePath="/display"
        hidePrice
        heading="Smartphones"
        subheading="Browse available models with complete specifications"
        {...catalog}
        priceBuckets={[]}
      />
    </div>
  );
}
