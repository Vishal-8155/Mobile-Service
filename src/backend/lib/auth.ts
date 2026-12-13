import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { AccountType, SubscriptionStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { isSubscriptionActive, effectiveSubscriptionStatus } from "./subscription";
import { isPortalEnabled, type AppPortal } from "./portal-mode";

export function portalNotFoundJsonResponse(): NextResponse {
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export function assertPortalPageEnabled(portal: AppPortal): void {
  if (!isPortalEnabled(portal)) {
    notFound();
  }
}

export type AuthPortal = "user" | "admin" | "delivery" | "shop";
export const SESSION_COOKIE_NAME = "ms_session";
export const ADMIN_SESSION_COOKIE_NAME = "ms_admin_session";
export const DELIVERY_SESSION_COOKIE_NAME = "ms_delivery_session";
export const SHOP_SESSION_COOKIE_NAME = "ms_shop_session";
export const DEALER_UNLOCKED_COOKIE_NAME = "trade_dealer_unlocked";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const DEALER_UNLOCK_TTL_SECONDS = 12 * 60 * 60;

export function getCookieNameForPortal(portal: AuthPortal): string {
  if (portal === "admin") return ADMIN_SESSION_COOKIE_NAME;
  if (portal === "delivery") return DELIVERY_SESSION_COOKIE_NAME;
  if (portal === "shop") return SHOP_SESSION_COOKIE_NAME;
  return SESSION_COOKIE_NAME;
}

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

export async function createDealerUnlockToken(payload: {
  id: string;
  tokenVersion: number;
}): Promise<string> {
  return new SignJWT({
    purpose: "dealer_unlock",
    tokenVersion: payload.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.id)
    .setIssuedAt()
    .setExpirationTime(`${DEALER_UNLOCK_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function isDealerUnlocked(user: CurrentUser): Promise<boolean> {
  if (isAdminRole(user.accountType)) return true;
  if (!user.hasPortalPin) return false;
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(DEALER_UNLOCKED_COOKIE_NAME)?.value;
    if (!raw) return false;
    const { payload } = await jwtVerify(raw, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    return (
      payload.purpose === "dealer_unlock" &&
      payload.sub === user.id &&
      payload.tokenVersion === user.tokenVersion
    );
  } catch {
    return false;
  }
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

export async function setSessionCookie(
  token: string,
  portal: AuthPortal = "user"
) {
  const cookieStore = await cookies();
  cookieStore.set(getCookieNameForPortal(portal), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(portal?: AuthPortal) {
  const cookieStore = await cookies();
  const names = portal
    ? [getCookieNameForPortal(portal)]
    : [
        SESSION_COOKIE_NAME,
        ADMIN_SESSION_COOKIE_NAME,
        DELIVERY_SESSION_COOKIE_NAME,
        SHOP_SESSION_COOKIE_NAME,
      ];
  for (const name of names) {
    cookieStore.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }
}

export const getVerifiedSession = cache(
  async (portal: AuthPortal = "user"): Promise<SessionPayload | null> => {
    const cookieStore = await cookies();
    const candidateNames: string[] =
      portal === "admin"
        ? [ADMIN_SESSION_COOKIE_NAME]
        : portal === "delivery"
          ? [DELIVERY_SESSION_COOKIE_NAME]
          : portal === "shop"
            ? [SHOP_SESSION_COOKIE_NAME]
            : [SESSION_COOKIE_NAME];

    for (const name of candidateNames) {
      const token = cookieStore.get(name)?.value;
      if (!token) continue;
      const verified = await verifySessionToken(token);
      if (!verified) continue;
      if (portal === "admin" && !isAdminRole(verified.accountType)) continue;
      if (portal === "shop" && !isAdminRole(verified.accountType)) continue;
      if (portal === "delivery" && verified.accountType !== "DELIVERY") continue;
      if (portal === "user" && verified.accountType === "DELIVERY") continue;
      return verified;
    }
    return null;
  }
);

export const getCurrentUser = cache(
  async (portal: AuthPortal = "user"): Promise<CurrentUser | null> => {
    const payload = await getVerifiedSession(portal);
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
  }
);

export async function requireUserApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  if (!isPortalEnabled("user")) {
    return { error: portalNotFoundJsonResponse() };
  }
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
  if (!isPortalEnabled("user")) {
    return { error: portalNotFoundJsonResponse() };
  }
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

export async function requireDealerUnlockedApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  if (!isPortalEnabled("user")) {
    return { error: portalNotFoundJsonResponse() };
  }
  const auth = await requireActiveUserApi();
  if (auth.error) return auth;
  const unlocked = await isDealerUnlocked(auth.user);
  if (!unlocked) {
    return {
      error: NextResponse.json(
        { error: "Dealer Portal PIN unlock required." },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

export async function requireAdminApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  if (!isPortalEnabled("admin")) {
    return { error: portalNotFoundJsonResponse() };
  }
  const user = await getCurrentUser("admin");
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Admin session expired or missing. Please sign in at /admin/login." },
        { status: 401 }
      ),
    };
  }
  if (!isAdminRole(user.accountType)) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Admin session required. Please sign in at /admin/login." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireOwnerApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  if (!isPortalEnabled("admin")) {
    return { error: portalNotFoundJsonResponse() };
  }
  const user = await getCurrentUser("admin");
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
  assertPortalPageEnabled("user");
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireActivePageUser(): Promise<CurrentUser> {
  assertPortalPageEnabled("user");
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

export async function requireDealerUnlockedPage(): Promise<CurrentUser> {
  assertPortalPageEnabled("user");
  const user = await requireActivePageUser();
  if (!isAdminRole(user.accountType)) {
    const unlocked = await isDealerUnlocked(user);
    if (!unlocked) {
      redirect("/?unlock=1");
    }
  }
  return user;
}

export async function requireAdminPage(): Promise<CurrentUser> {
  assertPortalPageEnabled("admin");
  const user = await getCurrentUser("admin");
  if (!user || !isAdminRole(user.accountType)) {
    redirect("/admin/login");
  }
  return user;
}

export async function requireDeliveryApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  if (!isPortalEnabled("delivery")) {
    return { error: portalNotFoundJsonResponse() };
  }
  const user = await getCurrentUser("delivery");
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
  assertPortalPageEnabled("delivery");
  const user = await getCurrentUser("delivery");
  if (!user || user.accountType !== "DELIVERY") {
    redirect("/delivery/login");
  }
  return user;
}

export async function requireShopApi(): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  if (!isPortalEnabled("shop")) {
    return { error: portalNotFoundJsonResponse() };
  }
  const user = await getCurrentUser("shop");
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!isAdminRole(user.accountType)) {
    return {
      error: NextResponse.json(
        {
          error:
            "Forbidden: Company Shop portal requires an Admin or Super Admin account. Please sign in at /shop/login.",
        },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireShopPage(): Promise<CurrentUser> {
  assertPortalPageEnabled("shop");
  const user = await getCurrentUser("shop");
  if (!user || !isAdminRole(user.accountType)) {
    redirect("/shop/login");
  }
  return user;
}

/**
 * Resolves the caller across whichever enabled portals accept a shared route
 * (/api/upload, /api/notifications) without returning a misleading 404 from a
 * disabled sibling portal when the active portal caller is merely unauthenticated.
 */
export async function requireAnyPortalApi(options?: {
  requireActiveSubscription?: boolean;
}): Promise<
  { user: CurrentUser; error?: never } | { user?: never; error: NextResponse }
> {
  let lastError: NextResponse | null = null;

  if (isPortalEnabled("user")) {
    const userAuth = options?.requireActiveSubscription
      ? await requireActiveUserApi()
      : await requireUserApi();
    if (!userAuth.error) return userAuth;
    lastError = userAuth.error;
  }

  if (isPortalEnabled("delivery")) {
    const deliveryAuth = await requireDeliveryApi();
    if (!deliveryAuth.error) return deliveryAuth;
    lastError = lastError ?? deliveryAuth.error;
  }

  if (isPortalEnabled("admin")) {
    const adminAuth = await requireAdminApi();
    if (!adminAuth.error) return adminAuth;
    lastError = lastError ?? adminAuth.error;
  }

  if (isPortalEnabled("shop")) {
    const shopAuth = await requireShopApi();
    if (!shopAuth.error) return shopAuth;
    lastError = lastError ?? shopAuth.error;
  }

  return {
    error: lastError ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  };
}
