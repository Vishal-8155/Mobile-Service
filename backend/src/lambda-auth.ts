import { jwtVerify } from "jose";
import type { AccountType } from "@prisma/client";
import { prisma } from "../../src/backend/lib/prisma";
import { isSubscriptionActive } from "../../src/backend/lib/subscription";

export type PortalKind = "user" | "admin" | "delivery";

const COOKIE_NAME_BY_PORTAL: Record<PortalKind, string> = {
  user: "ms_session",
  admin: "ms_admin_session",
  delivery: "ms_delivery_session",
};

const DEALER_UNLOCKED_COOKIE = "trade_dealer_unlocked";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "trade-dev-fallback-secret-change-in-prod"
      : "");
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is required.");
  }
  return new TextEncoder().encode(secret);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export interface VerifiedLambdaUser {
  id: string;
  accountType: AccountType;
  tokenVersion: number;
  hasPortalPin: boolean;
  subscriptionActive: boolean;
}

export async function authenticatePortalRequest(
  cookies: Record<string, string>,
  portal: PortalKind
): Promise<VerifiedLambdaUser | null> {
  const token = cookies[COOKIE_NAME_BY_PORTAL[portal]];
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const userId = typeof payload.sub === "string" ? payload.sub : null;
    const tokenVersion =
      typeof payload.tokenVersion === "number" ? payload.tokenVersion : null;
    if (!userId || tokenVersion === null) return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        accountType: true,
        isActive: true,
        tokenVersion: true,
        portalPinHash: true,
        subscription: { select: { status: true, expiryDate: true } },
      },
    });
    if (!user || !user.isActive || user.tokenVersion !== tokenVersion) {
      return null;
    }

    if (
      portal === "admin" &&
      user.accountType !== "OWNER" &&
      user.accountType !== "SUPER_ADMIN"
    ) {
      return null;
    }
    if (portal === "delivery" && user.accountType !== "DELIVERY") {
      return null;
    }
    if (portal === "user" && user.accountType !== "USER") {
      return null;
    }

    return {
      id: user.id,
      accountType: user.accountType,
      tokenVersion: user.tokenVersion,
      hasPortalPin: Boolean(user.portalPinHash),
      subscriptionActive: isSubscriptionActive(user.subscription),
    };
  } catch {
    return null;
  }
}

export async function isDealerUnlockedFromCookies(
  cookies: Record<string, string>,
  user: VerifiedLambdaUser
): Promise<boolean> {
  if (user.accountType === "OWNER" || user.accountType === "SUPER_ADMIN") {
    return true;
  }
  if (!user.hasPortalPin) return false;
  const unlockToken = cookies[DEALER_UNLOCKED_COOKIE];
  if (!unlockToken) return false;
  try {
    const { payload } = await jwtVerify(unlockToken, getJwtSecret());
    return (
      payload.purpose === "dealer_unlock" &&
      payload.sub === user.id &&
      payload.tokenVersion === user.tokenVersion
    );
  } catch {
    return false;
  }
}
