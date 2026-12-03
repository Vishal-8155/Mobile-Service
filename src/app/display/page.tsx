import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireActivePageUser } from "@/lib/auth";
import { getCatalogData, type CatalogSearchParams } from "@/lib/catalog";
import { PortalCatalog } from "@/components/PortalCatalog";

export const metadata: Metadata = {
  title: "Customer Display",
};

export default async function CustomerDisplayPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const [, sp] = await Promise.all([requireActivePageUser(), searchParams]);
  const catalog = await getCatalogData(sp);

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/display"
              prefetch
              className="text-xl font-bold tracking-tight text-zinc-900"
            >
              TRAD<span className="text-[#0142FC]">e</span>
            </Link>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              Customer Display
            </span>
          </div>

          <Link
            href="/"
            prefetch
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Portal
          </Link>
        </div>
      </header>

      <PortalCatalog
        basePath="/display"
        cardBasePath="/display"
        heading="Available Smartphones"
        subheading="Quality-checked refurbished devices ready in stock"
        {...catalog}
      />
    </div>
  );
}
