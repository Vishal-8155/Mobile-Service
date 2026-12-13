import assert from "node:assert/strict";
import test from "node:test";
import {
  buildContentSecurityPolicy,
  buildManifestForMode,
  getPortalMetadata,
  getPortalMode,
  isPortalEnabled,
  resolvePortalRoute,
} from "../../src/backend/lib/portal-mode";
import { shouldSkipVercelBuild } from "../../scripts/vercel-ignore.mjs";

test("getPortalMode: parses valid modes and fails closed on unknown values", () => {
  assert.equal(getPortalMode(undefined), "all");
  assert.equal(getPortalMode(""), "all");
  assert.equal(getPortalMode("  "), "all");
  assert.equal(getPortalMode("ALL"), "all");
  assert.equal(getPortalMode("marketplace"), "marketplace");
  assert.equal(getPortalMode(" Admin "), "admin");
  assert.equal(getPortalMode("delivery"), "delivery");

  // Unknown or typo values MUST fail closed to least-privileged public portal ("marketplace")
  assert.equal(getPortalMode("superadmin"), "marketplace");
  assert.equal(getPortalMode("admn"), "marketplace");
  assert.equal(getPortalMode("rider"), "marketplace");
});

test("isPortalEnabled: enforces strict portal membership per mode", () => {
  assert.equal(isPortalEnabled("user", "all"), true);
  assert.equal(isPortalEnabled("admin", "all"), true);
  assert.equal(isPortalEnabled("delivery", "all"), true);

  assert.equal(isPortalEnabled("user", "marketplace"), true);
  assert.equal(isPortalEnabled("admin", "marketplace"), false);
  assert.equal(isPortalEnabled("delivery", "marketplace"), false);

  assert.equal(isPortalEnabled("user", "admin"), false);
  assert.equal(isPortalEnabled("admin", "admin"), true);
  assert.equal(isPortalEnabled("delivery", "admin"), false);

  assert.equal(isPortalEnabled("user", "delivery"), false);
  assert.equal(isPortalEnabled("admin", "delivery"), false);
  assert.equal(isPortalEnabled("delivery", "delivery"), true);
});

test("resolvePortalRoute: isolates marketplace, admin, delivery, shared, and root routes", () => {
  // Root path behavior
  assert.deepEqual(resolvePortalRoute("/", "all"), { action: "allow", portal: "user" });
  assert.deepEqual(resolvePortalRoute("/", "marketplace"), { action: "allow", portal: "user" });
  assert.deepEqual(resolvePortalRoute("/", "admin"), {
    action: "redirect",
    target: "/admin",
    portal: "admin",
  });
  assert.deepEqual(resolvePortalRoute("/", "delivery"), {
    action: "redirect",
    target: "/delivery",
    portal: "delivery",
  });

  // Marketplace pages & APIs
  const marketplacePaths = [
    "/login",
    "/welcome",
    "/display",
    "/display/samsung-s24",
    "/mobiles",
    "/product/iphone-15",
    "/sell",
    "/sell/prod_1/edit",
    "/orders",
    "/orders/ord_1",
    "/rewards",
    "/account",
    "/api/auth/accept-welcome",
    "/api/auth/portal-pin",
    "/api/catalog/search",
    "/api/orders",
    "/api/orders/ord_1",
    "/api/seller/products",
    "/api/account/profile",
  ];
  for (const pathname of marketplacePaths) {
    assert.equal(resolvePortalRoute(pathname, "all").action, "allow", `${pathname} in all`);
    assert.equal(
      resolvePortalRoute(pathname, "marketplace").action,
      "allow",
      `${pathname} in marketplace`
    );
    assert.equal(
      resolvePortalRoute(pathname, "admin").action,
      "not_found",
      `${pathname} in admin`
    );
    assert.equal(
      resolvePortalRoute(pathname, "delivery").action,
      "not_found",
      `${pathname} in delivery`
    );
  }

  // Admin pages & APIs (including trailing slash normalization)
  const adminPaths = [
    "/admin",
    "/admin/",
    "/admin/login",
    "/admin/users/u_1",
    "/admin/listings/new",
    "/admin/delivery",
    "/api/admin/users",
    "/api/admin/orders/123",
    "/api/openapi.json",
  ];
  for (const pathname of adminPaths) {
    assert.equal(resolvePortalRoute(pathname, "all").action, "allow", `${pathname} in all`);
    assert.equal(
      resolvePortalRoute(pathname, "admin").action,
      "allow",
      `${pathname} in admin`
    );
    assert.equal(
      resolvePortalRoute(pathname, "marketplace").action,
      "not_found",
      `${pathname} in marketplace`
    );
    assert.equal(
      resolvePortalRoute(pathname, "delivery").action,
      "not_found",
      `${pathname} in delivery`
    );
  }

  // Delivery pages & APIs
  const deliveryPaths = [
    "/delivery",
    "/delivery/",
    "/delivery/login",
    "/delivery/orders/ord_1",
    "/delivery/profile",
    "/api/delivery/orders",
    "/api/push/subscribe",
  ];
  for (const pathname of deliveryPaths) {
    assert.equal(resolvePortalRoute(pathname, "all").action, "allow", `${pathname} in all`);
    assert.equal(
      resolvePortalRoute(pathname, "delivery").action,
      "allow",
      `${pathname} in delivery`
    );
    assert.equal(
      resolvePortalRoute(pathname, "marketplace").action,
      "not_found",
      `${pathname} in marketplace`
    );
    assert.equal(
      resolvePortalRoute(pathname, "admin").action,
      "not_found",
      `${pathname} in admin`
    );
  }

  // Shared routes accessible across all portals
  const sharedPaths = [
    "/privacy",
    "/terms",
    "/policies/imei",
    "/policies/returns",
    "/api/health",
    "/api/auth/login",
    "/api/auth/logout",
    "/api/auth/me",
    "/api/notifications",
    "/api/upload",
    "/api/upload/presign",
    "/api/geocode",
    "/api/specs",
    "/api/cron/subscriptions",
  ];
  for (const mode of ["all", "marketplace", "admin", "delivery", "shop"] as const) {
    for (const pathname of sharedPaths) {
      assert.equal(
        resolvePortalRoute(pathname, mode).action,
        "allow",
        `${pathname} shared in ${mode}`
      );
    }
  }
});

test("buildManifestForMode & getPortalMetadata & buildContentSecurityPolicy tailor PWA and CSP", () => {
  assert.equal(getPortalMetadata("marketplace").titleDefault, "TRADe - Refurbished Smartphones");
  assert.equal(getPortalMetadata("admin").titleDefault, "TRADe Admin");
  assert.equal(getPortalMetadata("delivery").titleDefault, "TRADe Rider");
  assert.equal(getPortalMetadata("shop").titleDefault, "TRADe Company Shop");

  assert.equal(buildManifestForMode("delivery").start_url, "/delivery");
  assert.equal(buildManifestForMode("delivery").display, "standalone");
  assert.equal(buildManifestForMode("admin").display, "browser");
  assert.equal(buildManifestForMode("shop").start_url, "/shop");
  assert.equal(buildManifestForMode("marketplace").start_url, "/");

  assert.equal(isPortalEnabled("shop", "shop"), true);
  assert.equal(isPortalEnabled("shop", "marketplace"), false);
  assert.equal(isPortalEnabled("shop", "admin"), false);
  assert.equal(isPortalEnabled("shop", "delivery"), false);
  assert.deepEqual(resolvePortalRoute("/", "shop"), {
    action: "redirect",
    target: "/shop",
    portal: "shop",
  });
  assert.equal(resolvePortalRoute("/shop/listings", "shop").action, "allow");
  assert.equal(resolvePortalRoute("/shop", "marketplace").action, "not_found");
  assert.equal(resolvePortalRoute("/admin", "shop").action, "not_found");
  assert.equal(resolvePortalRoute("/delivery", "shop").action, "not_found");
  assert.equal(resolvePortalRoute("/mobiles", "shop").action, "not_found");

  assert.match(buildContentSecurityPolicy("admin"), /worker-src 'none'/);
  assert.match(buildContentSecurityPolicy("delivery"), /worker-src 'self'/);
  assert.match(buildContentSecurityPolicy("marketplace"), /worker-src 'self'/);
});

test("shouldSkipVercelBuild skips only docs/audit/aws/test commits", () => {
  assert.equal(shouldSkipVercelBuild([]), false);
  assert.equal(shouldSkipVercelBuild(["README.md", "docs/spec.md", "aws/lib/stack.ts"]), true);
  assert.equal(shouldSkipVercelBuild(["tests/unit/portal-mode.test.ts", "audit/LAUNCH_READINESS.md"]), true);
  assert.equal(shouldSkipVercelBuild(["docs/spec.md", "src/proxy.ts"]), false);
  assert.equal(shouldSkipVercelBuild(["package.json"]), false);
});
