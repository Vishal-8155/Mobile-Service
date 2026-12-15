import { prisma } from "./prisma";
import { getMarketplaceAccountUrl, notifyAccountAlertCourier } from "./courier";

export async function runSubscriptionExpiryJob(): Promise<{
  expiredCount: number;
}> {
  const now = new Date();
  const overdue = await prisma.subscription.findMany({
    where: {
      status: "ACTIVE",
      expiryDate: { lte: now },
    },
    select: {
      id: true,
      userId: true,
      expiryDate: true,
      user: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });

  if (overdue.length === 0) {
    return { expiredCount: 0 };
  }

  const ids = overdue.map((s) => s.id);
  await prisma.$transaction([
    prisma.subscription.updateMany({
      where: { id: { in: ids }, status: "ACTIVE" },
      data: { status: "EXPIRED" },
    }),
    prisma.notification.createMany({
      data: overdue.map((s) => ({
        userId: s.userId,
        title: "Subscription Expired",
        message:
          "Your seller subscription has expired. Contact admin to renew and keep listings active.",
        link: "/account",
      })),
    }),
  ]);

  await Promise.allSettled(
    overdue.map((s) =>
      notifyAccountAlertCourier({
        recipient: s.user,
        subjectLine: "Your TRADe Subscription Has Expired",
        headline: "Subscription Expired — Renew to Keep Selling",
        messageBody:
          "Your 30-day TRADe dealer subscription has expired. Contact your TRADe representative or Admin to renew your plan and keep your Buy/Sell portal active.",
        highlightBox: `Expired on ${s.expiryDate.toISOString().slice(0, 10)} • Status: EXPIRED`,
        ctaLabel: "Open My Account",
        ctaUrl: getMarketplaceAccountUrl(),
        idempotencyKey: `sub-expired-${s.id}-${s.expiryDate.toISOString()}`,
        tags: ["subscriptions", "expired"],
        awaitInline: true,
      })
    )
  );

  return { expiredCount: overdue.length };
}

export async function runOtpIpRetentionJob(): Promise<{
  redactedOtpIps: number;
}> {
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const redacted = await prisma.otpVerification.updateMany({
    where: {
      createdAt: { lt: ninetyDaysAgo },
      ipAddress: { not: null },
    },
    data: { ipAddress: null },
  });

  return { redactedOtpIps: redacted.count };
}
