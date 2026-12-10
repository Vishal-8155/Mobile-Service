import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi, requireUserApi } from "@/backend/lib/auth";

async function resolveNotificationUserId() {
  const userAuth = await requireUserApi();
  if (!userAuth.error) {
    return { userId: userAuth.user.id, error: null };
  }
  const deliveryAuth = await requireDeliveryApi();
  if (!deliveryAuth.error) {
    return { userId: deliveryAuth.user.id, error: null };
  }
  return { userId: null, error: userAuth.error };
}

export async function GET() {
  const auth = await resolveNotificationUserId();
  if (auth.error || !auth.userId) return auth.error!;

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.notification.count({
      where: { userId: auth.userId, isRead: false },
    }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH() {
  const auth = await resolveNotificationUserId();
  if (auth.error || !auth.userId) return auth.error!;

  await prisma.notification.updateMany({
    where: { userId: auth.userId, isRead: false },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}
