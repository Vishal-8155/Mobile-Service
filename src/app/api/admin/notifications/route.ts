import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { invalidateAdminCache } from "@/lib/admin-cache";

const getCachedNotifications = unstable_cache(
  async (userId: string) => {
    const notifications = await prisma.notification.findMany({
      where: { OR: [{ userId: null }, { userId }] },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { notifications, unreadCount };
  },
  ["admin-notifs-v1"],
  { revalidate: 20, tags: ["admin-data"] }
);

export async function GET() {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) return errorResponse!;

  const data = await getCachedNotifications(user.id);
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  if (body.markAllRead) {
    await prisma.notification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });
  } else if (body.id) {
    await prisma.notification.update({
      where: { id: body.id },
      data: { isRead: true },
    });
  }
  invalidateAdminCache();
  return NextResponse.json({ ok: true });
}
