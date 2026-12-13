import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import {
  createSessionToken,
  isAdminRole,
  portalNotFoundJsonResponse,
  setSessionCookie,
  verifyPassword,
} from "@/backend/lib/auth";
import { isPortalEnabled } from "@/backend/lib/portal-mode";
import { checkRateLimit } from "@/backend/lib/rate-limit";
import { getClientIp } from "@/backend/lib/security";
import { isSubscriptionActive } from "@/backend/lib/subscription";
import { verifyTurnstileToken } from "@/backend/lib/turnstile";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  portal: z.enum(["user", "admin", "delivery", "shop"]).optional().default("user"),
  turnstileToken: z.string().trim().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({
    key: `login:${ip}`,
    limit: 15,
    windowMs: 60_000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid credentials" },
      { status: 400 }
    );
  }

  const { username, password, portal, turnstileToken } = parsed.data;
  if (!isPortalEnabled(portal)) {
    return portalNotFoundJsonResponse();
  }
  const turnstile = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstile.ok) {
    return NextResponse.json(
      { error: turnstile.error || "Bot verification failed" },
      { status: 400 }
    );
  }
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    include: { subscription: true },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Invalid username or password" },
      { status: 401 }
    );
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Invalid username or password" },
      { status: 401 }
    );
  }

  if (!user.isActive) {
    return NextResponse.json(
      { error: "Account is deactivated. Contact admin." },
      { status: 403 }
    );
  }

  if (portal === "admin" && !isAdminRole(user.accountType)) {
    return NextResponse.json(
      { error: "Admin portal requires an Owner or Super Admin account." },
      { status: 403 }
    );
  }

  if (portal === "shop" && !isAdminRole(user.accountType)) {
    return NextResponse.json(
      { error: "Company Shop portal requires an Admin or Super Admin account." },
      { status: 403 }
    );
  }

  if (portal === "delivery" && user.accountType !== "DELIVERY") {
    return NextResponse.json(
      { error: "Delivery portal requires a Delivery Partner account." },
      { status: 403 }
    );
  }

  if (portal === "user" && isAdminRole(user.accountType)) {
    return NextResponse.json(
      { error: "Please use the Admin Portal to sign in." },
      { status: 403 }
    );
  }

  if (portal === "user" && user.accountType === "DELIVERY") {
    return NextResponse.json(
      { error: "Please use the Delivery Partner Portal to sign in." },
      { status: 403 }
    );
  }

  if (
    user.accountType === "USER" &&
    !isSubscriptionActive(user.subscription)
  ) {
    return NextResponse.json(
      {
        error:
          "Your 30-day shop subscription has expired or is inactive. Please contact TRADe admin to renew.",
      },
      { status: 403 }
    );
  }

  const isFirstLogin = !user.lastLoginAt;

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = await createSessionToken({
    sub: user.id,
    accountType: user.accountType,
    tokenVersion: user.tokenVersion,
  });
  await setSessionCookie(token, portal);

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      shopName: user.shopName,
      username: user.username,
      accountType: user.accountType,
    },
    isFirstLogin,
    needsWelcome: user.accountType === "USER" && !user.acceptedTermsAt,
  });
}
