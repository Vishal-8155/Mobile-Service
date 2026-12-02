import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { revalidateTag, unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import {
  PermissionKey,
  resolveEffectivePermissions,
  hasPermission,
} from "./permissions";
import { isAllowedOwnerEmail, isMatchingOwnerPhone } from "./security";

const SESSION_COOKIE = "vericell_session";
const CART_SESSION_COOKIE = "vericell_cart_sid";

function getAuthSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "vericell-dev-fallback-secret-do-not-use-in-production-12345";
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

export interface SessionPayload {
  sub: string;
  accountType: "CUSTOMER" | "EMPLOYEE" | "OWNER";
  tokenVersion: number;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    sub: payload.sub,
    accountType: payload.accountType,
    tokenVersion: payload.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.accountType !== "string" ||
      typeof payload.tokenVersion !== "number"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      accountType: payload.accountType as SessionPayload["accountType"],
      tokenVersion: payload.tokenVersion,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getOrCreateCartSessionId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(CART_SESSION_COOKIE)?.value;
  if (existing) return existing;
  const sid = crypto.randomUUID();
  cookieStore.set(CART_SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return sid;
}

export async function getCartSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(CART_SESSION_COOKIE)?.value ?? null;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  accountType: "CUSTOMER" | "EMPLOYEE" | "OWNER";
  isActive: boolean;
  employeeId: string | null;
  employeeCode: string | null;
  roleName: string | null;
  roleDisplayName: string | null;
  customerId: string | null;
  permissions: PermissionKey[];
}

export function invalidateAuthCache() {
  try {
    revalidateTag("auth-users", "max");
  } catch {
    // ignore outside request context
  }
}

async function fetchAuthUserRow(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      accountType: true,
      isActive: true,
      tokenVersion: true,
      employee: {
        select: {
          id: true,
          employeeCode: true,
          isActive: true,
          extraPermissions: true,
          revokedPermissions: true,
          role: {
            select: {
              name: true,
              displayName: true,
              permissions: true,
            },
          },
        },
      },
      customer: {
        select: {
          id: true,
        },
      },
    },
  });
}

const getCachedAuthUserRow = unstable_cache(
  async (userId: string) => fetchAuthUserRow(userId),
  ["auth-user-v1"],
  { revalidate: 15, tags: ["auth-users"] }
);

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  let user: Awaited<ReturnType<typeof fetchAuthUserRow>> = null;
  try {
    user = await getCachedAuthUserRow(decoded.sub);
  } catch {
    user = await fetchAuthUserRow(decoded.sub);
  }

  if (!user || !user.isActive || user.tokenVersion !== decoded.tokenVersion) {
    return null;
  }

  if (
    user.accountType === "OWNER" &&
    (!isAllowedOwnerEmail(user.email) ||
      !isMatchingOwnerPhone(user.email, user.phone))
  ) {
    return null;
  }

  if (user.accountType === "EMPLOYEE" && (!user.employee || !user.employee.isActive)) {
    return null;
  }

  const permissions = resolveEffectivePermissions({
    accountType: user.accountType,
    rolePermissions: user.employee?.role.permissions ?? [],
    extraPermissions: user.employee?.extraPermissions ?? [],
    revokedPermissions: user.employee?.revokedPermissions ?? [],
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    accountType: user.accountType,
    isActive: user.isActive,
    employeeId: user.employee?.id ?? null,
    employeeCode: user.employee?.employeeCode ?? null,
    roleName:
      user.accountType === "OWNER"
        ? "OWNER"
        : user.employee?.role.name ?? null,
    roleDisplayName:
      user.accountType === "OWNER"
        ? "Business Owner"
        : user.employee?.role.displayName ?? null,
    customerId: user.customer?.id ?? null,
    permissions,
  };
}

export async function requireUser(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireAdminUser(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) {
    return { user: null, errorResponse: errorResponse! };
  }
  if (user.accountType !== "OWNER" && user.accountType !== "EMPLOYEE") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Admin or staff access required" },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requirePermission(permission: PermissionKey): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) {
    return { user: null, errorResponse: errorResponse! };
  }
  if (!hasPermission(user.permissions, user.accountType, permission)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: `Forbidden: missing permission '${permission}'` },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireOwner(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) {
    return { user: null, errorResponse: errorResponse! };
  }
  if (user.accountType !== "OWNER") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Owner privileges required" },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}
