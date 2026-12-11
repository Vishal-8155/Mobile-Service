import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { assertSafeTargetUrl, knownBugMode, type TestRole } from "../fixtures/factories";

const ROOT = process.cwd();

interface MatrixRule {
  route: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  sourceFile: string;
  expected: Record<TestRole, number | number[]>;
  knownBug?: string;
}

/**
 * Role × Endpoint Authorization Matrix derived from audit/reports/appsec.md §2–§3.
 * Denied responses (401/403) must never leak business/PII/price fields.
 */
const AUTH_MATRIX: MatrixRule[] = [
  {
    route: "/api/health",
    method: "GET",
    sourceFile: "src/app/api/health/route.ts",
    expected: {
      anonymous: 200,
      display_dealer: 200,
      unlocked_dealer: 200,
      expired_dealer: 200,
      rider: 200,
      super_admin: 200,
      owner: 200,
    },
  },
  {
    route: "/api/catalog/search?q=iphone",
    method: "GET",
    sourceFile: "src/app/api/catalog/search/route.ts",
    knownBug: "F-APPSEC-002",
    expected: {
      anonymous: 401,
      display_dealer: 403, // or 200 with price omitted
      unlocked_dealer: 200,
      expired_dealer: 403,
      rider: 401,
      super_admin: 200,
      owner: 200,
    },
  },
  {
    route: "/api/orders",
    method: "GET",
    sourceFile: "src/app/api/orders/route.ts",
    knownBug: "F-APPSEC-002",
    expected: {
      anonymous: 401,
      display_dealer: 403, // Display mode without PIN must not read dealer orders
      unlocked_dealer: 200,
      expired_dealer: 403,
      rider: 401,
      super_admin: 200,
      owner: 200,
    },
  },
  {
    route: "/api/seller/listings",
    method: "POST",
    sourceFile: "src/app/api/seller/listings/route.ts",
    expected: {
      anonymous: 401,
      display_dealer: 403,
      unlocked_dealer: [200, 201, 400],
      expired_dealer: 403,
      rider: 401,
      super_admin: [200, 201, 400],
      owner: [200, 201, 400],
    },
  },
  {
    route: "/api/delivery/status",
    method: "POST",
    sourceFile: "src/app/api/delivery/status/route.ts",
    expected: {
      anonymous: 401,
      display_dealer: 401,
      unlocked_dealer: 401,
      expired_dealer: 401,
      rider: [200, 400],
      super_admin: 401,
      owner: 401,
    },
  },
  {
    route: "/api/admin/users",
    method: "GET",
    sourceFile: "src/app/api/admin/users/route.ts",
    expected: {
      anonymous: 401,
      display_dealer: 401,
      unlocked_dealer: 401,
      expired_dealer: 401,
      rider: 401,
      super_admin: 200,
      owner: 200,
    },
  },
  {
    route: "/api/admin/super-admins",
    method: "GET",
    sourceFile: "src/app/api/admin/super-admins/route.ts",
    expected: {
      anonymous: 401,
      display_dealer: 401,
      unlocked_dealer: 401,
      expired_dealer: 401,
      rider: 401,
      super_admin: 403,
      owner: 200,
    },
  },
  {
    route: "/api/admin/clean-inventory",
    method: "POST",
    sourceFile: "src/app/api/admin/clean-inventory/route.ts",
    knownBug: "F-APPSEC-013",
    expected: {
      anonymous: [401, 404],
      display_dealer: 401,
      unlocked_dealer: 401,
      expired_dealer: 401,
      rider: 401,
      super_admin: 403,
      owner: 403, // Must be blocked in production
    },
  },
  {
    route: "/api/cron/subscriptions",
    method: "POST",
    sourceFile: "src/app/api/cron/subscriptions/route.ts",
    expected: {
      anonymous: [401, 503],
      display_dealer: [401, 503],
      unlocked_dealer: [401, 503],
      expired_dealer: [401, 503],
      rider: [401, 503],
      super_admin: [401, 503],
      owner: [401, 503],
    },
  },
];

test("auth-matrix: every route in matrix exists in src/app/api", () => {
  for (const rule of AUTH_MATRIX) {
    const full = path.join(ROOT, rule.sourceFile);
    assert.equal(fs.existsSync(full), true, `Missing route file ${rule.sourceFile}`);
  }
});

test("auth-matrix: live anonymous checks & leak assertions when BASE_URL is configured", async () => {
  const baseUrl = process.env.BASE_URL;
  if (!baseUrl) {
    // Offline mode: verify auth guard presence in route handlers
    for (const rule of AUTH_MATRIX) {
      if (rule.route === "/api/health" || rule.route === "/api/cron/subscriptions") continue;
      const src = fs.readFileSync(path.join(ROOT, rule.sourceFile), "utf8");
      assert.match(
        src,
        /requireUserApi|requireActiveUserApi|requireDealerUnlockedApi|requireDeliveryApi|requireAdminApi|requireOwnerApi/,
        `${rule.sourceFile} must invoke a server-side auth guard`
      );
    }
    return;
  }

  assertSafeTargetUrl(baseUrl);
  for (const rule of AUTH_MATRIX) {
    const res = await fetch(`${baseUrl}${rule.route}`, {
      method: rule.method,
      headers: { "Content-Type": "application/json" },
      body: rule.method === "GET" ? undefined : JSON.stringify({}),
    });
    const allowed = Array.isArray(rule.expected.anonymous)
      ? rule.expected.anonymous
      : [rule.expected.anonymous];
    assert.ok(
      allowed.includes(res.status),
      `Anonymous ${rule.method} ${rule.route}: expected ${allowed.join("/")}, got ${res.status}`
    );
    if (res.status === 401 || res.status === 403) {
      const body = await res.text();
      assert.doesNotMatch(body, /password|portalPin|otp/i, "Denied response leaked sensitive terms");
    }
  }
});

test("@known-bug F-APPSEC-002: Display-mode dealer must be gated by trade_dealer_unlocked on dealer APIs", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-002: trade_dealer_unlocked cookie is never checked on server routes");
    return;
  }
  const catalogSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/catalog/search/route.ts"),
    "utf8"
  );
  const ordersSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/orders/route.ts"),
    "utf8"
  );
  assert.match(
    catalogSrc,
    /trade_dealer_unlocked/,
    "/api/catalog/search must check trade_dealer_unlocked before returning wholesale prices"
  );
  assert.match(
    ordersSrc,
    /trade_dealer_unlocked/,
    "/api/orders must enforce trade_dealer_unlocked server-side"
  );
});

test("@known-bug F-APPSEC-006: Portal cookies must not fall back across portals (admin vs user vs delivery)", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-006: getVerifiedSession falls back across portal cookies");
    return;
  }
  const authSrc = fs.readFileSync(path.join(ROOT, "src/backend/lib/auth.ts"), "utf8");
  // Strict portal isolation means admin does not accept ms_session and user does not accept ms_admin_session
  assert.doesNotMatch(
    authSrc,
    /ADMIN_SESSION_COOKIE_NAME,\s*SESSION_COOKIE_NAME/,
    "getVerifiedSession('admin') must not fall back to user SESSION_COOKIE_NAME"
  );
});

test("IDOR & buyer-details lock: OTP route and delivery page enforce ownership and pickupVerifiedAt", () => {
  const otpSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/orders/[id]/otp/route.ts"),
    "utf8"
  );
  assert.match(otpSrc, /sellerId !== auth\.user\.id/);
  assert.match(otpSrc, /buyerId !== auth\.user\.id/);
  assert.match(otpSrc, /no-store/);

  const deliveryPageSrc = fs.readFileSync(
    path.join(ROOT, "src/app/delivery/orders/[id]/page.tsx"),
    "utf8"
  );
  assert.match(deliveryPageSrc, /pickupVerifiedAt|COLLECTED/);
});
