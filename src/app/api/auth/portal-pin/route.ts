import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import {
  hashPassword,
  requireUserApi,
  verifyPassword,
} from "@/backend/lib/auth";
import { encryptOtp } from "@/backend/lib/security";

const pinSchema = z.object({
  action: z.enum(["setup", "verify"]),
  pin: z.string().trim().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits"),
});

export async function POST(req: Request) {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = pinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid PIN" },
      { status: 400 }
    );
  }

  const { action, pin } = parsed.data;
  const dbUser = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { id: true, portalPinHash: true },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (action === "setup") {
    const portalPinHash = await hashPassword(pin);
    const portalPinEnc = encryptOtp(pin);
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { portalPinHash, portalPinEnc },
    });

    const res = NextResponse.json({ ok: true, hasPortalPin: true });
    res.cookies.set("trade_dealer_unlocked", "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  }

  if (!dbUser.portalPinHash) {
    return NextResponse.json(
      { error: "Portal PIN is not set up yet. Please set your PIN first.", needsSetup: true },
      { status: 400 }
    );
  }

  const valid = await verifyPassword(pin, dbUser.portalPinHash);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect Portal PIN" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, unlocked: true });
  res.cookies.set("trade_dealer_unlocked", "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
