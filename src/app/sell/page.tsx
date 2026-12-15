import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireDealerUnlockedPage } from "@/backend/lib/auth";
import { AppHeader } from "@/frontend/components/AppHeader";
import { SellForm } from "@/frontend/components/SellForm";

export const metadata: Metadata = {
  title: "Sell a Smartphone",
};

export default async function SellPage() {
  const user = await requireDealerUnlockedPage();
  const brands = await prisma.brand.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">List a Smartphone</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Your listing is reviewed before it becomes available to other shop owners. You can check its status in Account.
          </p>
        </div>

        <SellForm brands={brands} />
      </main>
    </div>
  );
}
