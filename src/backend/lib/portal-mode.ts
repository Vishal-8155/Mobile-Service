import type { MetadataRoute } from "next";

export type PortalMode = "all" | "marketplace" | "admin" | "delivery" | "shop";
export type AppPortal = "user" | "admin" | "delivery" | "shop";

export type PortalRouteDecision =
  | { action: "allow"; portal: AppPortal | "shared" }
  | { action: "redirect"; target: string; portal: AppPortal }
  | { action: "not_found"; portal: AppPortal };

const VALID_MODES = new Set<PortalMode>(["all", "marketplace", "admin", "delivery", "shop"]);

const SHARED_EXACT_OR_PREFIX_PATHS = [
  "/privacy",
  "/terms",
  "/policies",
  "/api/health",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/notifications",
  "/api/upload",
  "/api/geocode",
  "/api/specs",
  "/api/cron",
];

const ADMIN_PREFIXES = ["/admin", "/api/admin", "/api/openapi.json"];
const DELIVERY_PREFIXES = ["/delivery", "/api/delivery", "/api/push"];
const SHOP_PREFIXES = ["/shop", "/api/shop"];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function normalizePathname(rawPathname: string): string {
  const withoutQuery = rawPathname.split("?")[0] || "/";
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery || "/";
}

/**
 * Resolves the active deployment portal mode from PORTAL_MODE.
 * Unset defaults to "all" (local dev & legacy tests). Invalid values fail closed
 * to "marketplace" so typos never accidentally expose /admin or /delivery.
 */
export function getPortalMode(rawValue: string | undefined = process.env.PORTAL_MODE): PortalMode {
  const trimmed = rawValue?.trim().toLowerCase();
  if (!trimmed) return "all";
  if (VALID_MODES.has(trimmed as PortalMode)) {
    return trimmed as PortalMode;
  }
  return "marketplace";
}

export function isPortalEnabled(
  portal: AppPortal,
  mode: PortalMode = getPortalMode()
): boolean {
  if (mode === "all") return true;
  if (portal === "user") return mode === "marketplace";
  return mode === portal;
}

export function getMarketplaceUrl(mode: PortalMode = getPortalMode()): string {
  if (mode === "all" || mode === "marketplace") {
    return "/";
  }
  const configured = process.env.NEXT_PUBLIC_MARKETPLACE_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return "https://trade-mobiles.vercel.app";
}

export function resolvePortalRoute(
  rawPathname: string,
  mode: PortalMode = getPortalMode()
): PortalRouteDecision {
  const pathname = normalizePathname(rawPathname);

  if (pathname === "/") {
    if (mode === "admin") {
      return { action: "redirect", target: "/admin", portal: "admin" };
    }
    if (mode === "delivery") {
      return { action: "redirect", target: "/delivery", portal: "delivery" };
    }
    if (mode === "shop") {
      return { action: "redirect", target: "/shop", portal: "shop" };
    }
    return { action: "allow", portal: "user" };
  }

  if (SHARED_EXACT_OR_PREFIX_PATHS.some((prefix) => matchesPrefix(pathname, prefix))) {
    return { action: "allow", portal: "shared" };
  }

  if (ADMIN_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return isPortalEnabled("admin", mode)
      ? { action: "allow", portal: "admin" }
      : { action: "not_found", portal: "admin" };
  }

  if (DELIVERY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return isPortalEnabled("delivery", mode)
      ? { action: "allow", portal: "delivery" }
      : { action: "not_found", portal: "delivery" };
  }

  if (SHOP_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return isPortalEnabled("shop", mode)
      ? { action: "allow", portal: "shop" }
      : { action: "not_found", portal: "shop" };
  }

  // All remaining routes (Display, Shopper catalog, Sell, Orders, Rewards, Account, /login, /welcome, user APIs)
  return isPortalEnabled("user", mode)
    ? { action: "allow", portal: "user" }
    : { action: "not_found", portal: "user" };
}

export function getPortalMetadata(mode: PortalMode = getPortalMode()): {
  titleDefault: string;
  titleTemplate: string;
  description: string;
} {
  if (mode === "admin") {
    return {
      titleDefault: "TRADe Admin",
      titleTemplate: "%s | TRADe Admin",
      description: "Internal operations and dealer control room for TRADe.",
    };
  }
  if (mode === "delivery") {
    return {
      titleDefault: "TRADe Rider",
      titleTemplate: "%s | TRADe Rider",
      description: "Delivery partner pickup, OTP, and payout console for TRADe.",
    };
  }
  if (mode === "shop") {
    return {
      titleDefault: "TRADe Company Shop",
      titleTemplate: "%s | TRADe Company Shop",
      description: "Company store inventory and pickup OTP dispatch console for TRADe.",
    };
  }
  return {
    titleDefault: "TRADe - Refurbished Smartphones",
    titleTemplate: "%s | TRADe",
    description:
      "Shop verified, quality-inspected used smartphones with instant Cash on Delivery.",
  };
}

export function buildManifestForMode(
  mode: PortalMode = getPortalMode()
): MetadataRoute.Manifest {
  const icons = [
    {
      src: "/brand/trade-icon.jpg",
      sizes: "512x512",
      type: "image/jpeg",
    },
  ];

  if (mode === "delivery") {
    return {
      name: "TRADe Rider",
      short_name: "TRADe Rider",
      description: "TRADe delivery partner pickup and Cash on Delivery dispatch app.",
      start_url: "/delivery",
      scope: "/",
      display: "standalone",
      background_color: "#fafafa",
      theme_color: "#09090b",
      icons,
    };
  }

  if (mode === "admin") {
    return {
      name: "TRADe Admin",
      short_name: "TRADe Admin",
      description: "Internal operations portal for TRADe.",
      start_url: "/admin",
      scope: "/admin",
      display: "browser",
      background_color: "#fafafa",
      theme_color: "#09090b",
      icons,
    };
  }

  if (mode === "shop") {
    return {
      name: "TRADe Company Shop",
      short_name: "TRADe Shop",
      description: "Company store inventory and pickup OTP dispatch console for TRADe.",
      start_url: "/shop",
      scope: "/shop",
      display: "standalone",
      background_color: "#fafafa",
      theme_color: "#059669",
      icons,
    };
  }

  return {
    name: "TRADe - Refurbished Smartphones",
    short_name: "TRADe",
    description: "Verified B2B & display catalog for refurbished smartphones.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#0142FC",
    icons,
  };
}

export function buildContentSecurityPolicy(mode: PortalMode = getPortalMode()): string {
  const workerSrc = mode === "admin" ? "worker-src 'none'" : "worker-src 'self'";
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co https://*.supabase.in https://*.cloudfront.net https://*.s3.ap-southeast-2.amazonaws.com https://*.s3.ap-south-1.amazonaws.com https://*.tile.openstreetmap.org https://picsum.photos",
    "media-src 'self' blob: https://*.supabase.co https://*.supabase.in https://*.cloudfront.net https://*.s3.ap-southeast-2.amazonaws.com https://*.s3.ap-south-1.amazonaws.com",
    "connect-src 'self' https://*.supabase.co https://*.supabase.in https://*.s3.ap-southeast-2.amazonaws.com https://*.s3.ap-south-1.amazonaws.com https://*.s3.amazonaws.com https://nominatim.openstreetmap.org https://challenges.cloudflare.com",
    "frame-src https://challenges.cloudflare.com",
    workerSrc,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
