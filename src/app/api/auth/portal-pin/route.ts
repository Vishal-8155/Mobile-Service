import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import {
  createDealerUnlockToken,
  DEALER_UNLOCKED_COOKIE_NAME,
  hashPassword,
  requireUserApi,
  verifyPassword,
} from "@/backend/lib/auth";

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
    select: {
      id: true,
      portalPinHash: true,
      portalPinAttempts: true,
      portalPinLockedUntil: true,
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (action === "setup") {
    // Reject silently if a PIN is already set; use the admin endpoint to reset it.
    if (dbUser.portalPinHash) {
      return NextResponse.json(
        { error: "Portal PIN is already configured. Contact admin to reset it." },
        { status: 409 }
      );
    }
    const portalPinHash = await hashPassword(pin);
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { portalPinHash, portalPinAttempts: 0, portalPinLockedUntil: null },
    });

    const unlockToken = await createDealerUnlockToken({
      id: dbUser.id,
      tokenVersion: auth.user.tokenVersion,
    });
    const res = NextResponse.json({ ok: true, hasPortalPin: true });
    res.cookies.set(DEALER_UNLOCKED_COOKIE_NAME, unlockToken, {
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

  const now = new Date();
  if (dbUser.portalPinLockedUntil && dbUser.portalPinLockedUntil > now) {
    return NextResponse.json(
      { error: "Too many incorrect Portal PIN attempts. Please try again in 15 minutes." },
      { status: 429 }
    );
  }

  const valid = await verifyPassword(pin, dbUser.portalPinHash);
  if (!valid) {
    const nextAttempts = (dbUser.portalPinLockedUntil ? 0 : dbUser.portalPinAttempts) + 1;
    const lockedUntil =
      nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        portalPinAttempts: nextAttempts >= 5 ? 0 : nextAttempts,
        portalPinLockedUntil: lockedUntil,
      },
    });
    if (lockedUntil) {
      return NextResponse.json(
        { error: "Too many incorrect Portal PIN attempts. Locked for 15 minutes." },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: "Incorrect Portal PIN" }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: dbUser.id },
    data: { portalPinAttempts: 0, portalPinLockedUntil: null },
  });

  const unlockToken = await createDealerUnlockToken({
    id: dbUser.id,
    tokenVersion: auth.user.tokenVersion,
  });
  const res = NextResponse.json({ ok: true, unlocked: true });
  res.cookies.set(DEALER_UNLOCKED_COOKIE_NAME, unlockToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}

