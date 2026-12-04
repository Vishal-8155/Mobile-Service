import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "ms_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/login" ||
    pathname === "/admin/login" ||
    pathname === "/delivery/login"
  ) {
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (!hasSession) {
    if (pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    if (pathname.startsWith("/delivery")) {
      return NextResponse.redirect(new URL("/delivery/login", request.url));
    }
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
    "/account/:path*",
    "/orders/:path*",
    "/admin/:path*",
    "/delivery/:path*",
  ],
};
