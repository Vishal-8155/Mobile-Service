import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";
import { verifyOtpCode } from "@/backend/lib/security";
import { getMarketplaceOrderUrl, notifyAccountAlertCourier } from "@/backend/lib/courier";

const returnPickupSchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit Return Pickup OTP"),
  conditionPhotoUrl: z
    .string()
    .trim()
    .min(5, "Live camera photo of mobile condition is required")
    .max(500),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = returnPickupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid return pickup payload" },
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
      returnDeliveryPartnerId: true,
      returnPickupOtpEnc: true,
      returnPickupOtpExpiresAt: true,
      returnPickupOtpAttempts: true,
      buyer: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });

  if (!order || order.returnDeliveryPartnerId !== auth.user.id) {
    return NextResponse.json({ error: "Return assignment not found" }, { status: 404 });
  }

  if (order.returnStatus !== "PICKUP_ASSIGNED") {
    return NextResponse.json(
      { error: "This return pickup is not awaiting verification" },
      { status: 409 }
    );
  }

  if (order.returnPickupOtpAttempts >= 5) {
    return NextResponse.json(
      { error: "Maximum OTP attempts reached. Contact Admin." },
      { status: 429 }
    );
  }

  if (
    !order.returnPickupOtpEnc ||
    !order.returnPickupOtpExpiresAt ||
    order.returnPickupOtpExpiresAt.getTime() < Date.now()
  ) {
    return NextResponse.json(
      { error: "Return Pickup OTP expired. Ask Admin to re-approve." },
      { status: 410 }
    );
  }

  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  const isMatch = verifyOtpCode(parsed.data.otp, order.returnPickupOtpEnc);
  if (!isMatch) {
    const claimed = await prisma.order.updateMany({
      where: { id: order.id, returnPickupOtpAttempts: { lt: 5 } },
      data: { returnPickupOtpAttempts: { increment: 1 } },
    });
    if (claimed.count === 0) {
      return NextResponse.json(
        { error: "Maximum OTP attempts reached. Contact Admin." },
        { status: 429 }
      );
    }
    await prisma.otpVerification.create({
      data: {
        orderId: order.id,
        type: "RETURN_PICKUP",
        verifierId: auth.user.id,
        verifierName: auth.user.name,
        success: false,
        ipAddress,
      },
    });
    return NextResponse.json({ error: "Incorrect Return Pickup OTP" }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: {
        returnStatus: "PICKED_UP",
        returnConditionPhotoUrl: parsed.data.conditionPhotoUrl,
        returnPickedUpAt: new Date(),
        returnPickedUpBy: auth.user.name,
        events: {
          create: {
            type: "RETURN_PICKED_UP",
            message: `Return mobile picked up from buyer by ${auth.user.name} with live condition photo & OTP verification.`,
            actorName: auth.user.name,
          },
        },
      },
    }),
    prisma.otpVerification.create({
      data: {
        orderId: order.id,
        type: "RETURN_PICKUP",
        verifierId: auth.user.id,
        verifierName: auth.user.name,
        success: true,
        ipAddress,
      },
    }),
  ]);

  await prisma.notification.create({
    data: {
      userId: order.buyerId,
      title: "Return Device Picked Up",
      message: `Your return for ${order.orderNumber} (${order.productTitle}) was collected by ${auth.user.name}.`,
      link: `/orders/${order.id}`,
    },
  });

  void notifyAccountAlertCourier({
    recipient: order.buyer,
    subjectLine: `Return Picked Up: ${order.orderNumber}`,
    headline: "Return Device Collected",
    messageBody: `Your return for ${order.orderNumber} (${order.productTitle}) was collected by ${auth.user.name}. Final refund settlement follows admin verification.`,
    highlightBox: `Order: ${order.orderNumber} • Return Status: PICKED_UP`,
    ctaLabel: "View Order",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `return-picked-up-${order.id}`,
    tags: ["returns", "picked-up"],
  });

  return NextResponse.json({ returnStatus: "PICKED_UP" });
}
