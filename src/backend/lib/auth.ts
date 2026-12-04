import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { AccountType, SubscriptionStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { isSubscriptionActive, effectiveSubscriptionStatus } from "./subscription";

export const SESSION_COOKIE_NAME = "ms_session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export function isAdminRole(accountType: AccountType): boolean {
  return accountType === "OWNER" || accountType === "SUPER_ADMIN";
}

export interface SessionPayload {
  sub: string;
  accountType: AccountType;
  tokenVersion: number;
}

export interface CurrentUser {
  id: string;
  name: string;
  shopName: string;
  username: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  googleMapsUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  gstNumber: string | null;
  idProof: string | null;
  idProofPhoto: string | null;
  qcFrontPhoto: string | null;
  shopBackPhoto: string | null;
  innerPhoto: string | null;
  shopPhoto: string | null;
  cashAdminPhone: string | null;
  cashVerifiedAt: Date | null;
  acceptedTermsAt: Date | null;
  hasPortalPin: boolean;
  accountType: AccountType;
  isActive: boolean;
  tokenVersion: number;
  lastLoginAt: Date | null;
  subscriptionActive: boolean;
  subscription: {
    id: string;
    amount: number;
    startDate: Date;
    expiryDate: Date;
    status: SubscriptionStatus;
    effectiveStatus: SubscriptionStatus;
  } | null;
}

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

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({
    accountType: payload.accountType,
    tokenVersion: payload.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      (payload.accountType !== "OWNER" &&
        payload.accountType !== "SUPER_ADMIN" &&
        payload.accountType !== "DELIVERY" &&
        payload.accountType !== "USER") ||
      typeof payload.tokenVersion !== "number"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      accountType: payload.accountType,
      tokenVersion: payload.tokenVersion,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export const getVerifiedSession = cache(
  async (): Promise<SessionPayload | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifySessionToken(token);
  }
);

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const payload = await getVerifiedSession();
  if (!payload) return null;

  const [user, subscription] = await Promise.all([
    prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        shopName: true,
        username: true,
        email: true,
        phone: true,
        address: true,
        googleMapsUrl: true,
        latitude: true,
        longitude: true,
        gstNumber: true,
        idProof: true,
        idProofPhoto: true,
        qcFrontPhoto: true,
        shopBackPhoto: true,
        innerPhoto: true,
        shopPhoto: true,
        cashAdminPhone: true,
        cashVerifiedAt: true,
        acceptedTermsAt: true,
        portalPinHash: true,
        accountType: true,
        isActive: true,
        tokenVersion: true,
        lastLoginAt: true,
      },
    }),
    prisma.subscription.findUnique({
      where: { userId: payload.sub },
      select: {
        id: true,
        amount: true,
        startDate: true,
        expiryDate: true,
        status: true,
      },
    }),
  ]);

  if (!user || !user.isActive) return null;
  if (user.tokenVersion !== payload.tokenVersion) return null;
  if (user.accountType !== payload.accountType) return null;

  const subscriptionActive =
    isAdminRole(user.accountType) || isSubscriptionActive(subscription);

  return {
    id: user.id,
    name: user.name,
    shopName: user.shopName,
    username: user.username,
    email: user.email,
    phone: user.phone,
    address: user.address,
    googleMapsUrl: user.googleMapsUrl,
    latitude: user.latitude,
    longitude: user.longitude,
    gstNumber: user.gstNumber,
    idProof: user.idProof,
    idProofPhoto: user.idProofPhoto,
    qcFrontPhoto: user.qcFrontPhoto,
    shopBackPhoto: user.shopBackPhoto,
    innerPhoto: user.innerPhoto,
    shopPhoto: user.shopPhoto,
    cashAdminPhone: user.cashAdminPhone,
    cashVerifiedAt: user.cashVerifiedAt,
    acceptedTermsAt: user.acceptedTermsAt,
    hasPortalPin: Boolean(user.portalPinHash),
    accountType: user.accountType,
    isActive: user.isActive,
    tokenVersion: user.tokenVersion,
    lastLoginAt: user.lastLoginAt,
    subscriptionActive,
    subscription: subscription
      ? {
          id: subscription.id,
          amount: subscription.amount,
          startDate: subscription.startDate,
          expiryDate: subscription.expiryDate,
          status: subscription.status,
          effectiveStatus: effectiveSubscriptionStatus(subscription),
        }
      : null,
  };
});

export async function requireUserApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireActiveUserApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!isAdminRole(user.accountType) && !user.subscriptionActive) {
    return {
      error: NextResponse.json(
        { error: "Your subscription has expired. Please contact admin to renew." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireAdminApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!isAdminRole(user.accountType)) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { user };
}

export async function requireOwnerApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (user.accountType !== "OWNER") {
    return {
      error: NextResponse.json(
        { error: "Only platform owners can manage Super Admins" },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requirePageUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireActivePageUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!isAdminRole(user.accountType) && !user.acceptedTermsAt) {
    redirect("/welcome");
  }
  if (!isAdminRole(user.accountType) && !user.subscriptionActive) {
    redirect("/account?expired=1");
  }
  return user;
}

export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.accountType)) {
    redirect("/admin/login");
  }
  return user;
}

export async function requireDeliveryApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (user.accountType !== "DELIVERY") {
    return {
      error: NextResponse.json(
        { error: "Delivery partner access required" },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireDeliveryPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.accountType !== "DELIVERY") {
    redirect("/delivery/login");
  }
  return user;
}
