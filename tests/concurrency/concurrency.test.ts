import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { assertSafeTargetUrl, knownBugMode } from "../fixtures/factories";

const ROOT = process.cwd();

test("concurrency-good: checkout reserves product atomically with updateMany status=PUBLISHED", () => {
  const ordersSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/orders/route.ts"),
    "utf8"
  );
  assert.match(
    ordersSrc,
    /product\.updateMany\(\{\s*where:\s*\{[\s\S]*status:\s*"PUBLISHED"/,
    "Checkout must atomically reserve product via updateMany({ where: { id, status: 'PUBLISHED' } })"
  );
});

test("@known-bug F-OM-007: Idempotency-Key must be scoped per buyer (@@unique([buyerId, idempotencyKey])) and handle P2002 race", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-007: idempotencyKey is globally unique and checked non-atomically");
    return;
  }
  const schema = fs.readFileSync(path.join(ROOT, "prisma/schema.prisma"), "utf8");
  assert.match(
    schema,
    /@@unique\(\[buyerId,\s*idempotencyKey\]\)/,
    "Order.idempotencyKey must be scoped per buyer, not globally unique"
  );
});

test("@known-bug F-APPSEC-007: OTP 5-attempt cap must use atomic conditional increment (updateMany where attempts < 5)", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-007: pickupOtpAttempts/handoverOtpAttempts use non-atomic read-then-increment");
    return;
  }
  const verifySrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/delivery/orders/[id]/verify/route.ts"),
    "utf8"
  );
  assert.match(
    verifySrc,
    /updateMany\([\s\S]*?(pickupOtpAttempts|handoverOtpAttempts):\s*\{\s*lt:\s*5\s*\}/,
    "OTP verification must atomically increment attempts with lt: 5 guard before checking OTP"
  );

  const returnPickupSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/delivery/orders/[id]/return-pickup/route.ts"),
    "utf8"
  );
  assert.match(
    returnPickupSrc,
    /verifyOtpCode/,
    "return-pickup must use constant-time verifyOtpCode instead of string !=="
  );
});

test("@known-bug F-OM-006: cancel, return, and rider assign must use atomic WHERE status guards", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-006: cancel, return, and assign_pickup use non-atomic order.update({ where: { id } })");
    return;
  }
  const cancelSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/orders/[id]/cancel/route.ts"),
    "utf8"
  );
  const returnSrc = fs.readFileSync(
    path.join(ROOT, "src/app/api/orders/[id]/return/route.ts"),
    "utf8"
  );
  assert.match(
    cancelSrc,
    /order\.updateMany\(/,
    "Order cancel must use atomic updateMany with status guard to prevent cancel-vs-pickup race"
  );
  assert.match(
    returnSrc,
    /order\.updateMany\(/,
    "Order return must use atomic updateMany with returnStatus='NONE' guard to prevent double return"
  );
});

test("concurrency-live: parallel checkout contention against local server (runs when BASE_URL + TEST_BUYER_COOKIE + TEST_PRODUCT_ID are set)", async () => {
  const baseUrl = process.env.BASE_URL;
  const cookie = process.env.TEST_BUYER_COOKIE;
  const productId = process.env.TEST_PRODUCT_ID;
  if (!baseUrl || !cookie || !productId) return;

  assertSafeTargetUrl(baseUrl);
  const attempts = 5;
  const responses = await Promise.all(
    Array.from({ length: attempts }, (_, i) =>
      fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie,
          "Idempotency-Key": `qa-race-${Date.now()}-${i}`,
        },
        body: JSON.stringify({ productId, buyerPhone: "9000012345" }),
      })
    )
  );
  const statuses = responses.map((r) => r.status);
  const successes = statuses.filter((s) => s === 201 || s === 200).length;
  assert.equal(successes, 1, `Expected exactly 1 checkout win in race, got statuses: ${statuses.join(",")}`);
});
