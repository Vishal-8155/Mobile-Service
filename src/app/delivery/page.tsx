import type { Metadata } from "next";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { buildGoogleMapsDirectionsUrl } from "@/backend/lib/maps";
import { formatIST } from "@/backend/lib/time";
import { DeliveryShell } from "@/frontend/components/delivery/DeliveryShell";
import {
  DeliveryDashboardClient,
  type DeliveryCardOrder,
} from "@/frontend/components/delivery/DeliveryDashboardClient";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Delivery Dashboard",
};

export default async function DeliveryDashboardPage() {
  const user = await requireDeliveryPage();

  const orders = await prisma.order.findMany({
    where: { deliveryPartnerId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      seller: {
        select: {
          shopName: true,
          name: true,
          phone: true,
          address: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
      buyer: {
        select: {
          shopName: true,
          name: true,
          phone: true,
          address: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  });

  const mapped: DeliveryCardOrder[] = orders.map((ord) => {
    const oStyle = ORDER_STATUS_STYLES[ord.status];
    return {
      id: ord.id,
      orderNumber: ord.orderNumber,
      productTitle: ord.productTitle,
      ram: ord.ram,
      storage: ord.storage,
      status: ord.status,
      statusLabel: oStyle.label,
      statusBadgeClass: oStyle.badgeClass,
      codAmountFormatted: formatINR(
        ord.buyerTotal || ord.price + ord.deliveryFee + ord.platformFee
      ),
      assignedDateFormatted: formatIST(ord.createdAt),
      sellerShop: ord.seller.shopName,
      sellerName: ord.seller.name,
      sellerAddress: ord.seller.address,
      sellerPhone: ord.seller.phone,
      sellerMapUrl: buildGoogleMapsDirectionsUrl(ord.seller),
      buyerShop: ord.buyer.shopName,
      buyerName: ord.buyer.name,
      buyerAddress: ord.buyer.address,
      buyerPhone: ord.buyerPhone || ord.buyer.phone,
      buyerMapUrl: buildGoogleMapsDirectionsUrl(ord.buyer),
    };
  });

  return (
    <DeliveryShell user={user} activePath="/delivery">
      <DeliveryDashboardClient partnerName={user.name} orders={mapped} />
    </DeliveryShell>
  );
}
