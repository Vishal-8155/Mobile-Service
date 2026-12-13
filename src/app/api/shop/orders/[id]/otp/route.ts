import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireShopApi } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopOrderFilter,
} from "@/backend/lib/company-shop";
import { safeDecryptOtp } from "@/backend/lib/security";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireShopApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const companyShop = await ensureCompanyShopUser();

  const order = await prisma.order.findFirst({
    where: {
      id,
      ...getCompanyShopOrderFilter(companyShop.id),
    },
    include: {
      product: {
        select: { id: true, title: true, modelName: true, price: true },
      },
      deliveryPartner: {
        select: { id: true, name: true, phone: true },
      },
    },
  });

  const headers = { "Cache-Control": "no-store" };

  if (!order) {
    return NextResponse.json(
      { error: "Company Shop order not found" },
      { status: 404, headers }
    );
  }

  if (
    order.pickupVerifiedAt ||
    !["RECEIVED", "PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING"].includes(
      order.status
    ) ||
    !order.pickupOtpEnc ||
    !order.pickupOtpExpiresAt
  ) {
    return NextResponse.json(
      { error: "Pickup OTP is not available in the current order state" },
      { status: 409, headers }
    );
  }

  if (new Date() > order.pickupOtpExpiresAt) {
    return NextResponse.json(
      { error: "Pickup OTP has expired. Ask admin to regenerate." },
      { status: 410, headers }
    );
  }

  const otp = safeDecryptOtp(order.pickupOtpEnc);
  if (!otp) {
    return NextResponse.json(
      { error: "Pickup OTP is invalid or needs regeneration by admin." },
      { status: 409, headers }
    );
  }

  return NextResponse.json(
    {
      otp,
      expiresAt: order.pickupOtpExpiresAt,
      orderStatus: order.status,
      product: order.product,
      deliveryPartner: order.deliveryPartner,
    },
    { headers }
  );
}
