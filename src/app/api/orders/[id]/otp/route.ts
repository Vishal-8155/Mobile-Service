import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireActiveUserApi } from "@/backend/lib/auth";
import { safeDecryptOtp } from "@/backend/lib/security";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");

  if (type !== "PICKUP" && type !== "HANDOVER") {
    return NextResponse.json(
      { error: "type must be PICKUP or HANDOVER" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const headers = { "Cache-Control": "no-store" };

  if (type === "PICKUP") {
    if (order.sellerId !== auth.user.id) {
      return NextResponse.json(
        { error: "Only the seller can reveal the pickup OTP" },
        { status: 403, headers }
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
      },
      { headers }
    );
  }

  if (order.buyerId !== auth.user.id) {
    return NextResponse.json(
      { error: "Only the buyer can reveal the handover OTP" },
      { status: 403, headers }
    );
  }
  if (
    order.handoverVerifiedAt ||
    (order.status !== "COLLECTED" && order.status !== "HANDOVER_PENDING") ||
    !order.handoverOtpEnc ||
    !order.handoverOtpExpiresAt
  ) {
    return NextResponse.json(
      { error: "Handover OTP is not available in the current order state" },
      { status: 409, headers }
    );
  }
  if (new Date() > order.handoverOtpExpiresAt) {
    return NextResponse.json(
      { error: "Handover OTP has expired. Ask admin to regenerate." },
      { status: 410, headers }
    );
  }

  const otp = safeDecryptOtp(order.handoverOtpEnc);
  if (!otp) {
    return NextResponse.json(
      { error: "Handover OTP is invalid or needs regeneration by admin." },
      { status: 409, headers }
    );
  }

  return NextResponse.json(
    {
      otp,
      expiresAt: order.handoverOtpExpiresAt,
    },
    { headers }
  );
}
