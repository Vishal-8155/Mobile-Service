import test from "node:test";
import assert from "node:assert/strict";
import {
  computeRenewalDates,
  effectiveSubscriptionStatus,
  isSubscriptionActive,
  SUBSCRIPTION_DAYS,
  SUBSCRIPTION_PRICE,
} from "@/backend/lib/subscription";
import { startOfDayIST, subscriptionExpiry } from "@/backend/lib/time";
import { istDate, knownBugMode } from "../fixtures/factories";

test("subscription: price and period constants match current code contract", () => {
  assert.equal(SUBSCRIPTION_PRICE, 1999);
  assert.equal(SUBSCRIPTION_DAYS, 30);
});

test("subscription: read-time expiry enforces IST midnight boundary", () => {
  const start = istDate(2026, 12, 1, 15, 30, 0);
  const expiry = subscriptionExpiry(start, 30); // Dec 31 00:00:00 IST

  assert.equal(expiry.getTime(), istDate(2026, 12, 31, 0, 0, 0).getTime());

  const oneMsBefore = new Date(expiry.getTime() - 1);
  const exactExpiry = new Date(expiry.getTime());

  const sub = { status: "ACTIVE" as const, expiryDate: expiry };
  assert.equal(isSubscriptionActive(sub, oneMsBefore), true);
  assert.equal(effectiveSubscriptionStatus(sub, oneMsBefore), "ACTIVE");

  assert.equal(isSubscriptionActive(sub, exactExpiry), false);
  assert.equal(effectiveSubscriptionStatus(sub, exactExpiry), "EXPIRED");
});

test("subscription: CANCELLED status is always inactive even before expiryDate", () => {
  const future = istDate(2027, 1, 15, 0, 0, 0);
  const now = istDate(2026, 12, 10, 12, 0, 0);
  const sub = { status: "CANCELLED" as const, expiryDate: future };

  assert.equal(isSubscriptionActive(sub, now), false);
  assert.equal(effectiveSubscriptionStatus(sub, now), "CANCELLED");
});

test("time: startOfDayIST returns 00:00:00 IST regardless of host timezone", () => {
  const lateNightIst = istDate(2026, 12, 10, 23, 55, 0);
  const sod = startOfDayIST(lateNightIst);
  assert.equal(sod.getTime(), istDate(2026, 12, 10, 0, 0, 0).getTime());
});

test("@known-bug F-OM-014: computeRenewalDates must not create overlapping startDate when renewing early", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-014: computeRenewalDates sets startDate=now instead of max(now, currentExpiry)");
    return;
  }
  const now = istDate(2026, 12, 10, 12, 0, 0);
  const currentExpiry = istDate(2026, 12, 20, 0, 0, 0);
  const renewal = computeRenewalDates(currentExpiry, now);

  assert.ok(
    renewal.startDate.getTime() >= currentExpiry.getTime(),
    `Expected renewal.startDate (${renewal.startDate.toISOString()}) >= currentExpiry (${currentExpiry.toISOString()})`
  );
});
