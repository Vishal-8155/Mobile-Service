import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Refuse to run against anything that looks like a remote/production database. */
function assertLocalDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  const isLocal =
    url.includes("127.0.0.1") ||
    url.includes("localhost") ||
    url.includes("@local");
  if (!isLocal) {
    console.error(
      "ERROR: clean-for-production.ts may only run against a local database.\n" +
        "DATABASE_URL does not look local. Aborting to protect production data."
    );
    process.exit(1);
  }
}

async function main() {
  assertLocalDatabase();
  const result = await prisma.$transaction(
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
        deleted: {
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
        },
      };
    },
    { maxWait: 10000, timeout: 30000 }
  );

  const remainingUsers = await prisma.user.findMany({
    select: { id: true, username: true, name: true, accountType: true, isActive: true },
    orderBy: { username: "asc" },
  });

  const remainingCounts = {
    users: remainingUsers.length,
    products: await prisma.product.count(),
    productImages: await prisma.productImage.count(),
    orders: await prisma.order.count(),
    orderEvents: await prisma.orderEvent.count(),
    otpVerifications: await prisma.otpVerification.count(),
    subscriptions: await prisma.subscription.count(),
    subscriptionRenewals: await prisma.subscriptionRenewal.count(),
    notifications: await prisma.notification.count(),
    ledgerEntries: await prisma.ledgerEntry.count(),
    brands: await prisma.brand.count(),
  };

  console.log("DELETED:", JSON.stringify(result.deleted, null, 2));
  console.log("REMAINING_USERS:", JSON.stringify(remainingUsers, null, 2));
  console.log("REMAINING_COUNTS:", JSON.stringify(remainingCounts, null, 2));
}

main()
  .catch((err) => {
    console.error("Cleanup failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
