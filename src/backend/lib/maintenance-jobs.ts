import { prisma } from "./prisma";

export async function runSubscriptionExpiryJob(): Promise<{
  expiredCount: number;
}> {
  const now = new Date();
  const overdue = await prisma.subscription.findMany({
    where: {
      status: "ACTIVE",
      expiryDate: { lte: now },
    },
    select: { id: true, userId: true },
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
