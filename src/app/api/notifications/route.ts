import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireUserApi } from "@/backend/lib/auth";

export async function GET() {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.notification.count({
      where: { userId: auth.user.id, isRead: false },
    }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH() {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  await prisma.notification.updateMany({
    where: { userId: auth.user.id, isRead: false },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}
