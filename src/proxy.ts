import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "ms_session";
const ADMIN_SESSION_COOKIE = "ms_admin_session";
const DELIVERY_SESSION_COOKIE = "ms_delivery_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/login" ||
    pathname === "/admin/login" ||
    pathname === "/delivery/login"
  ) {
    return NextResponse.next();
  }

  const hasUser = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const hasAdmin = Boolean(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  const hasDelivery = Boolean(request.cookies.get(DELIVERY_SESSION_COOKIE)?.value);

  if (pathname.startsWith("/admin")) {
    if (!hasAdmin && !hasUser) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/delivery")) {
    if (!hasDelivery && !hasUser) {
      return NextResponse.redirect(new URL("/delivery/login", request.url));
    }
    return NextResponse.next();
  }

  if (!hasUser && !hasAdmin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/welcome",
    "/display",
    "/display/:path*",
    "/mobiles/:path*",
    "/product/:path*",
    "/sell/:path*",
    "/rewards/:path*",
    "/account/:path*",
    "/orders/:path*",
    "/admin/:path*",
    "/delivery/:path*",
  ],
};
