import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";
import { encryptOtp, generateOtpCode } from "@/backend/lib/security";
import {
  getMarketplaceOrderUrl,
  getRiderOrderUrl,
  notifyAccountAlertCourier,
  notifyOrderOtpCourier,
} from "@/backend/lib/courier";

const adminReturnSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  deliveryPartnerId: z.string().trim().optional(),
  note: z.string().trim().max(300).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = adminReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid return action" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      buyerId: true,
      productTitle: true,
      returnStatus: true,
      buyer: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.returnStatus !== "REQUESTED" && order.returnStatus !== "APPROVED") {
    return NextResponse.json(
      { error: "No pending return request to review" },
      { status: 409 }
    );
  }

  if (parsed.data.action === "REJECT") {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        returnStatus: "REJECTED",
        returnReviewedAt: new Date(),
        returnReviewedBy: auth.user.name,
        events: {
          create: {
            type: "RETURN_REJECTED",
            message: `Return request rejected by admin.${parsed.data.note ? ` Note: ${parsed.data.note}` : ""}`,
            actorName: auth.user.name,
          },
        },
      },
    });

    await prisma.notification.create({
      data: {
        userId: order.buyerId,
        title: "Return Request Declined",
        message: `Your return request for ${order.orderNumber} (${order.productTitle}) was declined.${parsed.data.note ? ` Reason: ${parsed.data.note}` : ""}`,
        link: `/orders/${order.id}`,
      },
    });

    void notifyAccountAlertCourier({
      recipient: order.buyer,
      subjectLine: `Return Request Declined: ${order.orderNumber}`,
      headline: "Return Request Declined",
      messageBody: `Your return request for ${order.orderNumber} (${order.productTitle}) was declined by Admin.${parsed.data.note ? ` Reason: ${parsed.data.note}` : ""}`,
      highlightBox: `Order: ${order.orderNumber} • Return Status: REJECTED`,
      ctaLabel: "View Order",
      ctaUrl: getMarketplaceOrderUrl(order.id),
      idempotencyKey: `return-rejected-${order.id}`,
      tags: ["returns", "rejected"],
    });

    return NextResponse.json({ returnStatus: "REJECTED" });
  }

  if (!parsed.data.deliveryPartnerId) {
    return NextResponse.json(
      { error: "Please select a delivery partner to assign for return pickup" },
      { status: 400 }
    );
  }

  const partner = await prisma.user.findUnique({
    where: { id: parsed.data.deliveryPartnerId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      accountType: true,
      isActive: true,
    },
  });
  if (!partner || partner.accountType !== "DELIVERY" || !partner.isActive) {
    return NextResponse.json({ error: "Invalid delivery partner" }, { status: 400 });
  }

  const otp = generateOtpCode();
  const otpEnc = encryptOtp(otp);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  await prisma.order.update({
    where: { id: order.id },
    data: {
      returnStatus: "PICKUP_ASSIGNED",
      returnReviewedAt: new Date(),
      returnReviewedBy: auth.user.name,
      returnDeliveryPartnerId: partner.id,
      returnPickupOtpEnc: otpEnc,
      returnPickupOtpExpiresAt: expiresAt,
      returnPickupOtpAttempts: 0,
      events: {
        create: {
          type: "RETURN_APPROVED",
          message: `Return approved by admin. Assigned ${partner.name} for return pickup with live condition photo & OTP verification.`,
          actorName: auth.user.name,
        },
      },
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: order.buyerId,
        title: "Return Approved — Pickup Scheduled",
        message: `Your return for ${order.orderNumber} is approved. Share your Return Pickup OTP with ${partner.name}.`,
        link: `/orders/${order.id}`,
      },
      {
        userId: partner.id,
        title: "New Return Pickup Assigned",
        message: `Pick up return order ${order.orderNumber} (${order.productTitle}) from buyer with live camera photo & OTP.`,
        link: `/delivery/orders/${order.id}`,
      },
    ],
  });

  void notifyAccountAlertCourier({
    recipient: order.buyer,
    subjectLine: `Return Approved: ${order.orderNumber}`,
    headline: "Return Approved — Pickup Scheduled",
    messageBody: `Your return for ${order.orderNumber} (${order.productTitle}) is approved. ${partner.name} will collect the device after inspecting condition and verifying your Return Pickup OTP.`,
    highlightBox: `Runner: ${partner.name} • Return Pickup OTP Sent`,
    ctaLabel: "View Return OTP",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `return-approved-buyer-${order.id}`,
    tags: ["returns", "approved", "buyer"],
  });

  notifyOrderOtpCourier({
    recipient: order.buyer,
    order,
    otpType: "RETURN_PICKUP",
    otpCode: otp,
    validUntil: expiresAt,
    requestNonce: `return-approved-${order.id}`,
  });

  void notifyAccountAlertCourier({
    recipient: partner,
    subjectLine: `Return Pickup Assigned: ${order.orderNumber}`,
    headline: "New Return Pickup Assigned",
    messageBody: `Collect return device ${order.productTitle} (${order.orderNumber}) from the buyer shop. Capture live camera photo and verify Return Pickup OTP.`,
    highlightBox: `Order: ${order.orderNumber} • Task: Return Pickup`,
    ctaLabel: "Open Delivery Order",
    ctaUrl: getRiderOrderUrl(order.id),
    idempotencyKey: `return-approved-rider-${order.id}-${partner.id}`,
    tags: ["returns", "approved", "rider"],
  });

  return NextResponse.json({ returnStatus: "PICKUP_ASSIGNED" });
}
