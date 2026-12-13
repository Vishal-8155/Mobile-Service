import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getPortalMode, resolvePortalRoute } from "@/backend/lib/portal-mode";

const SESSION_COOKIE = "ms_session";
const ADMIN_SESSION_COOKIE = "ms_admin_session";
const DELIVERY_SESSION_COOKIE = "ms_delivery_session";
const SHOP_SESSION_COOKIE = "ms_shop_session";

function isPublicPagePath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/admin/login" ||
    pathname === "/delivery/login" ||
    pathname === "/shop/login" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/policies/")
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const mode = getPortalMode();
  const decision = resolvePortalRoute(pathname, mode);

  if (decision.action === "not_found") {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return new NextResponse("Not Found", { status: 404 });
  }

  const hasUser = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const hasAdmin = Boolean(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  const hasDelivery = Boolean(request.cookies.get(DELIVERY_SESSION_COOKIE)?.value);
  const hasShop = Boolean(request.cookies.get(SHOP_SESSION_COOKIE)?.value);

  if (decision.action === "redirect") {
    let target = decision.target;
    if (target === "/admin" && !hasAdmin) target = "/admin/login";
    if (target === "/delivery" && !hasDelivery) target = "/delivery/login";
    if (target === "/shop" && !hasShop) target = "/shop/login";
    return NextResponse.redirect(new URL(target, request.url));
  }

  // API routes handle their own session verification and must return JSON 401/403 (never HTML redirects)
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  if (isPublicPagePath(pathname)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    if (!hasAdmin) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/delivery")) {
    if (!hasDelivery) {
      return NextResponse.redirect(new URL("/delivery/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/shop")) {
    if (!hasShop) {
      return NextResponse.redirect(new URL("/shop/login", request.url));
    }
    return NextResponse.next();
  }

  if (!hasUser) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
