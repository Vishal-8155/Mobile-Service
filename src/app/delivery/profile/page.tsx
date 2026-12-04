import type { Metadata } from "next";
import { requireDeliveryPage } from "@/backend/lib/auth";
import { DeliveryShell } from "@/frontend/components/delivery/DeliveryShell";
import { DeliveryProfileForm } from "@/frontend/components/delivery/DeliveryProfileForm";

export const metadata: Metadata = {
  title: "Delivery Profile",
};

export default async function DeliveryProfilePage() {
  const user = await requireDeliveryPage();

  return (
    <DeliveryShell user={user} activePath="/delivery/profile">
      <div className="space-y-6">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h1 className="text-xl font-bold text-zinc-900">{user.name}</h1>
          <p className="text-xs text-zinc-500">
            Delivery Partner • @{user.username}
            {user.phone ? ` • ${user.phone}` : ""}
          </p>
        </div>

        <DeliveryProfileForm
          initialName={user.name}
          initialPhone={user.phone || ""}
        />
      </div>
    </DeliveryShell>
  );
}
