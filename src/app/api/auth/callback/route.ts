import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { createClient as createSupabaseServerClient } from "@/utils/supabase/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  getCartSessionId,
  hashPassword,
} from "@/lib/auth";
import { isAllowedOwnerEmail, isMatchingOwnerPhone } from "@/lib/security";
import { logActivity } from "@/lib/activity";

function safeInternalPath(raw: string | null, fallback: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallback;
  }
  return raw;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const portal = sp.get("portal") === "admin" ? "admin" : "customer";
  const defaultNext = portal === "admin" ? "/admin" : "/account";
  const nextPath = safeInternalPath(sp.get("next"), defaultNext);
  const loginBase = portal === "admin" ? "/admin/login" : "/login";

  const failRedirect = (code: string) => {
    const url = new URL(loginBase, req.url);
    url.searchParams.set("error", code);
    return NextResponse.redirect(url);
  };

  try {
    const oauthError = sp.get("error");
    const code = sp.get("code");
    if (oauthError || !code) {
      return failRedirect("oauth_failed");
    }

    const cookieStore = await cookies();
    const supabase = createSupabaseServerClient(cookieStore);
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user?.email) {
      return failRedirect("oauth_failed");
    }

    const email = data.user.email.toLowerCase().trim();
    const displayName = String(
      data.user.user_metadata?.full_name ||
        data.user.user_metadata?.name ||
        email.split("@")[0] ||
        "User"
    )
      .trim()
      .slice(0, 80);

    let user = await prisma.user.findUnique({
      where: { email },
      include: {
        employee: { include: { role: true } },
        customer: true,
      },
    });

    if (portal === "admin") {
      if (!user) {
        return failRedirect("no_admin_account");
      }
      if (user.accountType === "CUSTOMER") {
        return failRedirect("customer_forbidden");
      }
      if (!user.isActive) {
        return failRedirect("inactive_account");
      }
      if (
        user.accountType === "EMPLOYEE" &&
        (!user.employee || !user.employee.isActive)
      ) {
        return failRedirect("inactive_account");
      }
      if (
        user.accountType === "OWNER" &&
        (!isAllowedOwnerEmail(user.email) ||
          !isMatchingOwnerPhone(user.email, user.phone))
      ) {
        return failRedirect("unauthorized_owner");
      }
    } else {
      if (!user) {
        const randomHash = await hashPassword(crypto.randomBytes(24).toString("hex"));
        user = await prisma.user.create({
          data: {
            name: displayName,
            email,
            phone: null,
            passwordHash: randomHash,
            accountType: "CUSTOMER",
            isActive: true,
          },
          include: {
            employee: { include: { role: true } },
            customer: true,
          },
        });
      } else {
        if (!user.isActive) {
          return failRedirect("inactive_account");
        }
        if (
          user.accountType === "EMPLOYEE" &&
          (!user.employee || !user.employee.isActive)
        ) {
          return failRedirect("inactive_account");
        }
      }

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
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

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
        summary: `${user.name} signed in via Google OAuth`,
        ipAddress: req.headers.get("x-forwarded-for") ?? "local",
      });
    }

    const token = await createSessionToken({
      sub: user.id,
      accountType: user.accountType,
      tokenVersion: user.tokenVersion,
    });

    const destination =
      portal === "customer" &&
      (user.accountType === "OWNER" || user.accountType === "EMPLOYEE") &&
      nextPath === "/account"
        ? "/admin"
        : nextPath;

    const response = NextResponse.redirect(new URL(destination, req.url));
    response.cookies.set("vericell_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return failRedirect("oauth_failed");
  }
}
