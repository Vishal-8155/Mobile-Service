import { NextResponse } from "next/server";
import { z } from "zod";
import { requireDeliveryApi } from "@/backend/lib/auth";
import { prisma } from "@/backend/lib/prisma";

const subscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(6).max(200),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
});

export async function POST(req: Request) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid push subscription payload" },
      { status: 400 }
    );
  }

  const { endpoint, keys } = parsed.data;
  const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: {
      userId: auth.user.id,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent,
    },
    create: {
      userId: auth.user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = unsubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });
  }

  await prisma.pushSubscription.deleteMany({
    where: {
      userId: auth.user.id,
      endpoint: parsed.data.endpoint,
    },
  });

  return NextResponse.json({ ok: true });
}
