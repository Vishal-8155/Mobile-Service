import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  getCartSessionId,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { resolveEffectivePermissions } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";

const loginSchema = z.object({
  identifier: z.string().min(3, "Email or phone is required").trim(),
  password: z.string().min(1, "Password is required"),
  portal: z.enum(["customer", "admin"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit({
      key: `login:${ip}`,
      limit: 15,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const { identifier, password, portal } = parsed.data;
    const normalizedEmail = identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { phone: identifier }],
      },
      include: {
        employee: { include: { role: true } },
        customer: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email/phone or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This account has been deactivated. Contact an administrator." },
        { status: 403 }
      );
    }

    if (user.accountType === "EMPLOYEE" && (!user.employee || !user.employee.isActive)) {
      return NextResponse.json(
        { error: "Your staff access is currently inactive." },
        { status: 403 }
      );
    }

    if (portal === "admin" && user.accountType === "CUSTOMER") {
      return NextResponse.json(
        { error: "Customer accounts cannot access the admin dashboard." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email/phone or password." },
        { status: 401 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Merge guest cart for customers
    if (user.accountType === "CUSTOMER") {
      const cartSid = await getCartSessionId();
      if (cartSid) {
        const guestItems = await prisma.cartItem.findMany({
          where: { sessionId: cartSid, userId: null },
        });
        for (const gi of guestItems) {
          const existing = await prisma.cartItem.findFirst({
            where: { userId: user.id, productId: gi.productId },
          });
          if (existing) {
            await prisma.cartItem.update({
              where: { id: existing.id },
              data: { quantity: existing.quantity + gi.quantity },
            });
            await prisma.cartItem.delete({ where: { id: gi.id } });
          } else {
            await prisma.cartItem.update({
              where: { id: gi.id },
              data: { userId: user.id },
            });
          }
        }
      }
    }

    const token = await createSessionToken({
      sub: user.id,
      accountType: user.accountType,
      tokenVersion: user.tokenVersion,
    });
    await setSessionCookie(token);

    if (user.accountType === "OWNER" || user.accountType === "EMPLOYEE") {
      await logActivity({
        actorId: user.id,
        actorName: user.name,
        actorRole:
          user.accountType === "OWNER"
            ? "OWNER"
            : user.employee?.role.displayName ?? "EMPLOYEE",
        action: "LOGIN",
        entityType: "AUTH",
        entityId: user.id,
        summary: `${user.name} signed into the admin portal`,
        ipAddress: ip,
      });
    }

    const permissions = resolveEffectivePermissions({
      accountType: user.accountType,
      rolePermissions: user.employee?.role.permissions ?? [],
      extraPermissions: user.employee?.extraPermissions ?? [],
      revokedPermissions: user.employee?.revokedPermissions ?? [],
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        accountType: user.accountType,
        roleName:
          user.accountType === "OWNER"
            ? "OWNER"
            : user.employee?.role.name ?? null,
        roleDisplayName:
          user.accountType === "OWNER"
            ? "Business Owner"
            : user.employee?.role.displayName ?? null,
        permissions,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
