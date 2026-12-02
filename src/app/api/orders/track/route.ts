import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit({
    key: `track:${ip}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many tracking requests. Please wait a minute." },
      { status: 429 }
    );
  }

  const orderNumber = req.nextUrl.searchParams.get("orderNumber")?.trim().toUpperCase();
  const phone = req.nextUrl.searchParams.get("phone")?.trim();

  if (!orderNumber) {
    return NextResponse.json({ error: "Order number is required" }, { status: 400 });
  }

  const user = await getCurrentUser();

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      shippingPhone: true,
      shippingName: true,
      shippingCity: true,
      shippingState: true,
      shippingPincode: true,
      subtotal: true,
      discountAmount: true,
      shippingFee: true,
      totalAmount: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      statusHistory: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          productTitle: true,
          productSlug: true,
          productImage: true,
          specsSummary: true,
          unitPrice: true,
          quantity: true,
          warrantyMonths: true,
        },
      },
      delivery: {
        select: {
          status: true,
          courierName: true,
          trackingNumber: true,
          trackingUrl: true,
          estimatedDate: true,
          deliveredAt: true,
          history: true,
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const isOwnerOfOrder =
    (user && order.userId === user.id) ||
    (user && (user.accountType === "OWNER" || user.accountType === "EMPLOYEE")) ||
    Boolean(phone && /^\d{10}$/.test(phone) && order.shippingPhone === phone);

  if (!isOwnerOfOrder) {
    return NextResponse.json(
      { error: "Please enter the exact 10-digit mobile number used at checkout." },
      { status: 403 }
    );
  }

  return NextResponse.json({ order });
}
