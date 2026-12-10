import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireOwnerApi } from "@/backend/lib/auth";

// Safety gate: this endpoint wipes all non-owner data.
// It must only be reachable in non-production environments,
// and only when ALLOW_DESTRUCTIVE_ADMIN="true" is explicitly set.
const isDestructiveAllowed =
  process.env.ALLOW_DESTRUCTIVE_ADMIN === "true" &&
  process.env.VERCEL_ENV !== "production" &&
  process.env.NODE_ENV !== "production";

const bodySchema = z.object({
  confirm: z.literal("CLEAN_INVENTORY"),
});

export async function POST(req: Request) {
  if (!isDestructiveAllowed) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const auth = await requireOwnerApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Confirmation token 'CLEAN_INVENTORY' is required" },
      { status: 400 }
    );
  }

  const deleted = await prisma.$transaction(
    async (tx) => {
      const otpVerifications = await tx.otpVerification.deleteMany({});
      const orderEvents = await tx.orderEvent.deleteMany({});
      const orders = await tx.order.deleteMany({});
      const productImages = await tx.productImage.deleteMany({});
      const products = await tx.product.deleteMany({});
      const notifications = await tx.notification.deleteMany({});
      const ledgerEntries = await tx.ledgerEntry.deleteMany({});
      const subscriptionRenewals = await tx.subscriptionRenewal.deleteMany({});
      const subscriptions = await tx.subscription.deleteMany({});
      const nonOwnerUsers = await tx.user.deleteMany({
        where: { accountType: { not: "OWNER" } },
      });

      return {
        otpVerifications: otpVerifications.count,
        orderEvents: orderEvents.count,
        orders: orders.count,
        productImages: productImages.count,
        products: products.count,
        notifications: notifications.count,
        ledgerEntries: ledgerEntries.count,
        subscriptionRenewals: subscriptionRenewals.count,
        subscriptions: subscriptions.count,
        nonOwnerUsers: nonOwnerUsers.count,
      };
    },
    { maxWait: 10000, timeout: 30000 }
  );

  return NextResponse.json({ ok: true, deleted });
}
