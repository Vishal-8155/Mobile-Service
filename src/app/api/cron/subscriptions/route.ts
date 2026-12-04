import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";

export const dynamic = "force-dynamic";

function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return false;

  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!process.env.CRON_SECRET?.trim()) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured" },
      { status: 503 }
    );
  }

  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const overdue = await prisma.subscription.findMany({
    where: {
      status: "ACTIVE",
      expiryDate: { lte: now },
    },
    select: { id: true, userId: true },
  });

  if (overdue.length === 0) {
    return NextResponse.json({ ok: true, expiredCount: 0 });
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

  return NextResponse.json({ ok: true, expiredCount: overdue.length });
}
