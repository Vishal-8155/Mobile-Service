import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryPage } from "@/backend/lib/auth";
import { DeliveryShell } from "@/frontend/components/delivery/DeliveryShell";
import { DeliveryProfileForm } from "@/frontend/components/delivery/DeliveryProfileForm";

export const metadata: Metadata = {
  title: "Delivery Profile",
};

export default async function DeliveryProfilePage() {
  const user = await requireDeliveryPage();
  const details = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      altPhone: true,
      bloodGroup: true,
      livePhoto: true,
    },
  });

  return (
    <DeliveryShell user={user} activePath="/delivery/profile">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-5">
          {details?.livePhoto && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={details.livePhoto}
              alt={user.name}
              className="h-16 w-16 rounded-2xl border border-zinc-200 object-cover"
            />
          )}
          <div>
            <h1 className="text-xl font-bold text-zinc-900">{user.name}</h1>
            <p className="text-xs text-zinc-500">
              Delivery Partner • @{user.username}
              {user.phone ? ` • ${user.phone}` : ""}
              {details?.altPhone ? ` • Alt: ${details.altPhone}` : ""}
            </p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs text-zinc-600">
              {details?.bloodGroup && (
                <span className="rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                  Blood Group: {details.bloodGroup}
                </span>
              )}
              {user.email && <span>{user.email}</span>}
              {user.address && <span>• {user.address}</span>}
            </div>
          </div>
        </div>

        <DeliveryProfileForm
          initialName={user.name}
          initialPhone={user.phone || ""}
        />
      </div>
    </DeliveryShell>
  );
}
