import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";
import { SUBSCRIPTION_PRICE, computeRenewalDates } from "@/backend/lib/subscription";
import { getMarketplaceAccountUrl, notifyAccountAlertCourier } from "@/backend/lib/courier";
import { formatDateIST } from "@/backend/lib/time";

const subscriptionActionSchema = z.object({
  action: z.enum(["renew", "activate", "deactivate"]),
  amount: z.coerce.number().int().min(0).optional(),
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

  const parsed = subscriptionActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid action" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id },
    include: { subscription: true },
  });

  if (!user || user.accountType !== "USER") {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { action, amount } = parsed.data;
  const now = new Date();

  if (action === "deactivate") {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          isActive: false,
          tokenVersion: { increment: 1 },
        },
      });
      if (user.subscription) {
        await tx.subscription.update({
          where: { id: user.subscription.id },
          data: { status: "CANCELLED" },
        });
      }
    });

    void notifyAccountAlertCourier({
      recipient: user,
      subjectLine: "TRADe Account Deactivated",
      headline: "Shop Account Deactivated",
      messageBody:
        "Your TRADe shop account and active subscription access have been deactivated by an administrator. Contact support or your field representative to reactivate.",
      highlightBox: `Shop: ${user.shopName} (@${user.username})`,
      ctaLabel: "Open Account",
      ctaUrl: getMarketplaceAccountUrl(),
      idempotencyKey: `sub-deactivate-${user.id}-${now.getTime()}`,
      tags: ["subscriptions", "deactivated"],
    });

    return NextResponse.json({ ok: true, action: "deactivate" });
  }

  if (action === "activate") {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { isActive: true },
      });
      if (user.subscription) {
        const nextStatus =
          now < user.subscription.expiryDate ? "ACTIVE" : "EXPIRED";
        await tx.subscription.update({
          where: { id: user.subscription.id },
          data: { status: nextStatus },
        });
      }
    });

    void notifyAccountAlertCourier({
      recipient: user,
      subjectLine: "TRADe Account Reactivated",
      headline: "Shop Account Reactivated",
      messageBody:
        "Your TRADe shop account has been reactivated. You can sign back in to browse verified wholesale inventory or manage listings.",
      highlightBox: `Shop: ${user.shopName} (@${user.username})`,
      ctaLabel: "View Account",
      ctaUrl: getMarketplaceAccountUrl(),
      idempotencyKey: `sub-activate-${user.id}-${now.getTime()}`,
      tags: ["subscriptions", "activated"],
    });

    return NextResponse.json({ ok: true, action: "activate" });
  }

  // renew
  const renewalAmount = amount ?? SUBSCRIPTION_PRICE;
  const { startDate, expiryDate } = computeRenewalDates(
    user.subscription?.expiryDate,
    now
  );

  const subscription = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { isActive: true },
    });

    if (!user.subscription) {
      return tx.subscription.create({
        data: {
          userId: user.id,
          amount: renewalAmount,
          startDate,
          expiryDate,
          status: "ACTIVE",
          renewals: {
            create: {
              amount: renewalAmount,
              startDate,
              expiryDate,
              note: `Renewed by ${auth.user.username}`,
            },
          },
        },
      });
    }

    const updated = await tx.subscription.update({
      where: { id: user.subscription.id },
      data: {
        amount: renewalAmount,
        startDate,
        expiryDate,
        status: "ACTIVE",
      },
    });

    await tx.subscriptionRenewal.create({
      data: {
        subscriptionId: user.subscription.id,
        amount: renewalAmount,
        startDate,
        expiryDate,
        note: `Renewed by ${auth.user.username}`,
      },
    });

    return updated;
  });

  void notifyAccountAlertCourier({
    recipient: user,
    subjectLine: "TRADe Subscription Renewed (30 Days)",
    headline: "Subscription Renewed",
    messageBody: `Your TRADe shop subscription (${user.shopName}) has been renewed and is active.`,
    highlightBox: `Plan: ${renewalAmount === 0 ? "Free Promo Extension" : `₹${renewalAmount.toLocaleString("en-IN")}`} • Valid until ${formatDateIST(expiryDate)} IST`,
    ctaLabel: "Open Account",
    ctaUrl: getMarketplaceAccountUrl(),
    idempotencyKey: `sub-renew-${user.id}-${expiryDate.toISOString()}`,
    tags: ["subscriptions", "renewed"],
  });

  return NextResponse.json({ ok: true, action: "renew", subscription });
}
