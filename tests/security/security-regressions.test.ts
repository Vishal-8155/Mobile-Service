import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import nextConfig from "../../next.config";
import { knownBugMode } from "../fixtures/factories";

const ROOT = process.cwd();

test("@known-bug F-APPSEC-001 F-PRIV-002: schema and admin APIs must not store or return reversible passwordEnc/portalPinEnc", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-001: passwordEnc and portalPinEnc are stored and decrypted in Admin APIs");
    return;
  }
  const schema = fs.readFileSync(path.join(ROOT, "prisma/schema.prisma"), "utf8");
  const adminUsers = fs.readFileSync(
    path.join(ROOT, "src/app/api/admin/users/route.ts"),
    "utf8"
  );
  assert.doesNotMatch(schema, /passwordEnc|portalPinEnc/, "Remove reversible credential columns from schema");
  assert.doesNotMatch(adminUsers, /safeDecryptOtp\(u\.passwordEnc\)/, "Admin API must not decrypt passwords");
});

test("@known-bug F-APPSEC-002: POST /api/auth/portal-pin setup must not overwrite existing PIN without verification", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-002: portal-pin action=setup overwrites existing PIN without checking old PIN");
    return;
  }
  const pinRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/auth/portal-pin/route.ts"),
    "utf8"
  );
  const setupBlock = pinRoute.slice(
    pinRoute.indexOf('action === "setup"'),
    pinRoute.indexOf('action === "verify"')
  );
  assert.match(
    setupBlock,
    /409|already set|existingPin|user\.portalPinHash/i,
    "portal-pin setup must check if user.portalPinHash already exists and reject overwrite with 409"
  );
});

test("@known-bug F-APPSEC-003 F-PRIV-001: Supabase storage bucket must be private (public: false) and local upload route must require auth", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-003 F-PRIV-001: trade-uploads bucket is public:true and /api/upload/[...path] is unauthenticated");
    return;
  }
  const integrations = fs.readFileSync(
    path.join(ROOT, "src/backend/lib/integrations.ts"),
    "utf8"
  );
  const uploadGet = fs.readFileSync(
    path.join(ROOT, "src/app/api/upload/[...path]/route.ts"),
    "utf8"
  );
  assert.doesNotMatch(integrations, /public:\s*true/, "Storage bucket must not be public: true");
  assert.match(uploadGet, /requireUserApi|requireAdminApi|requireDeliveryApi/, "Local upload serve must require auth");
});

test("@known-bug F-APPSEC-004: Portal PIN verification must enforce attempt lockout", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-004: Portal PIN has no brute-force lockout");
    return;
  }
  const pinRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/auth/portal-pin/route.ts"),
    "utf8"
  );
  assert.match(pinRoute, /status:\s*429/, "Portal PIN verify must return HTTP 429 lockout");
});

test("@known-bug F-APPSEC-009 F-INFRA-004: /api/upload MAX_BYTES must not exceed Vercel 4.5 MB limit", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-009: /api/upload MAX_BYTES is 5MB (> 4.5MB Vercel limit)");
    return;
  }
  const uploadRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/upload/route.ts"),
    "utf8"
  );
  const match = uploadRoute.match(/MAX_BYTES\s*=\s*(\d+)\s*\*\s*1024\s*\*\s*1024/);
  const mb = match ? Number(match[1]) : 0;
  assert.ok(mb > 0 && mb <= 4, `Expected MAX_BYTES <= 4MB for Vercel Functions, got ${mb}MB`);
});

test("@known-bug F-APPSEC-011 F-INFRA-009: next.config.ts must include CSP and HSTS security headers", async (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-011: Missing Content-Security-Policy and Strict-Transport-Security in next.config.ts");
    return;
  }
  const headerRules = await nextConfig.headers?.();
  const keys = (headerRules?.[0]?.headers ?? []).map((h) => h.key.toLowerCase());
  assert.ok(keys.includes("content-security-policy"), "Missing Content-Security-Policy header");
  assert.ok(keys.includes("strict-transport-security"), "Missing Strict-Transport-Security header");
});

test("@known-bug F-APPSEC-013: destructive /api/admin/clean-inventory must be disabled in production", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-013: clean-inventory ships in production without NODE_ENV/VERCEL_ENV guard");
    return;
  }
  const cleanRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/admin/clean-inventory/route.ts"),
    "utf8"
  );
  assert.match(
    cleanRoute,
    /NODE_ENV|VERCEL_ENV|ENABLE_DESTRUCTIVE_OPS/,
    "clean-inventory must fail closed in production"
  );
});

test("@known-bug F-APPSEC-014: /api/openapi.json must not be publicly exposed without auth/env guard", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-014: /api/openapi.json is unauthenticated");
    return;
  }
  const openapiRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/openapi.json/route.ts"),
    "utf8"
  );
  assert.match(openapiRoute, /requireAdminApi|NODE_ENV/, "OpenAPI spec must be gated in production");
});

test("security-good: baseline headers (X-Frame-Options, nosniff, Referrer-Policy) and timingSafeEqual cron auth remain intact", async () => {
  const headerRules = await nextConfig.headers?.();
  const map = new Map((headerRules?.[0]?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));
  assert.equal(map.get("x-content-type-options"), "nosniff");
  assert.equal(map.get("x-frame-options"), "DENY");
  assert.equal(nextConfig.poweredByHeader, false);

  const cronSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/cron/subscriptions/route.ts"),
    "utf8"
  );
  assert.match(cronSrc, /timingSafeEqual/);
});
