import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { SellForm } from "@/frontend/components/SellForm";

export const metadata: Metadata = {
  title: "Add Mobile to Inventory",
};

export default async function AdminNewListingPage() {
  const admin = await requireAdminPage();
  const brands = await prisma.brand.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <AdminShell user={admin} activePath="/admin/listings">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              href="/admin/listings"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Listings
            </Link>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
              Add Mobile to Inventory
            </h1>
            <p className="text-sm text-zinc-500">
              Directly publish a smartphone to the live catalog without seller fee deductions.
            </p>
          </div>
        </div>

        <SellForm brands={brands} mode="admin" />
      </div>
    </AdminShell>
  );
}
