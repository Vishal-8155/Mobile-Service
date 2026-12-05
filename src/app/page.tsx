import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { isAdminRole, requireActivePageUser } from "@/backend/lib/auth";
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

  return (
    <div className="min-h-screen bg-zinc-50">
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
              TRAD<span className="text-[#0142FC]">e</span>
            </Link>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              Customer View
            </span>
          </div>

          <form
            method="GET"
            action="/"
            className="hidden max-w-xs flex-1 items-center md:flex"
          >
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                name="q"
                defaultValue={searchQuery}
                placeholder="Search mobile, brand, model, 128GB, 8GB..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>
          </form>

          <PortalSwitchButton
            hasPortalPin={user.hasPortalPin}
            showSpotlight={showPinSpotlight}
          />
        </div>

        <div className="border-t border-zinc-100 px-4 py-2 md:hidden">
          <form method="GET" action="/" className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              name="q"
              defaultValue={searchQuery}
              placeholder="Search mobile, brand, model, 128GB, 8GB..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </form>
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
