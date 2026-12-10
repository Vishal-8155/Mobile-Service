import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getOrderStepIndex, ORDER_STEPS } from "@/backend/lib/format";
import {
  buildOrderSettlementLedgerEntries,
  canTransitionOrder,
  isSellerPayoutEligible,
} from "@/backend/lib/order-ledger";
import { knownBugMode } from "../fixtures/factories";

const ROOT = process.cwd();

test("state-machine: ORDER_STEPS covers linear lifecycle in exact order", () => {
  const expected = [
    "RECEIVED",
    "PICKUP_ASSIGNED",
    "PICKUP_VERIFICATION_PENDING",
    "COLLECTED",
    "HANDOVER_PENDING",
    "COMPLETED",
  ];
  assert.deepEqual(
    ORDER_STEPS.map((s) => s.status),
    expected
  );
  expected.forEach((status, idx) => {
    assert.equal(getOrderStepIndex(status as (typeof ORDER_STEPS)[number]["status"]), idx);
  });
  assert.equal(getOrderStepIndex("CANCELLED"), -1);
});

test("@known-bug F-OM-009: admin cancel route must block cancelling COLLECTED or HANDOVER_PENDING orders", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-009: admin cancel allows cancelling COLLECTED/HANDOVER_PENDING orders");
    return;
  }
  const src = fs.readFileSync(
    path.join(ROOT, "src/app/api/admin/orders/[id]/route.ts"),
    "utf8"
  );
  // Look for explicit guard blocking COLLECTED / HANDOVER_PENDING on cancel
  const cancelSection = src.slice(src.indexOf('action === "cancel"'));
  assert.match(
    cancelSection,
    /COLLECTED|HANDOVER_PENDING/,
    "Admin cancel must explicitly reject COLLECTED and HANDOVER_PENDING orders"
  );
});

test("@known-bug F-OM-005: ReturnStatus.COMPLETED must have a reachable API transition", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-005: ReturnStatus.COMPLETED is defined in schema but unreachable in APIs");
    return;
  }
  const returnAdminRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/admin/orders/[id]/return/route.ts"),
    "utf8"
  );
  const completeExists =
    fs.existsSync(
      path.join(ROOT, "src/app/api/admin/orders/[id]/return/complete/route.ts")
    ) || /returnStatus:\s*"COMPLETED"/.test(returnAdminRoute);

  assert.equal(
    completeExists,
    true,
    "ReturnStatus.COMPLETED must be reachable via admin return completion endpoint"
  );
});

test("@known-bug F-OM-003: delivery handover verify route must set paymentStatus = COLLECTED", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-003: delivery/orders/[id]/verify omits paymentStatus: 'COLLECTED'");
    return;
  }
  const verifyRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/delivery/orders/[id]/verify/route.ts"),
    "utf8"
  );
  assert.match(
    verifyRoute,
    /paymentStatus:\s*"COLLECTED"/,
    "Handover OTP verification by rider must set paymentStatus: 'COLLECTED'"
  );
});

test("@known-bug F-OM-008: order cancel routes must write compensating LedgerEntry reversals", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-008: order cancellation never reverses LedgerEntry rows");
    return;
  }
  const cancelRoute = fs.readFileSync(
    path.join(ROOT, "src/app/api/orders/[id]/cancel/route.ts"),
    "utf8"
  );
  assert.match(
    cancelRoute,
    /ledgerEntry|LedgerTransaction/i,
    "Cancelling an order must reverse pre-settlement ledger entries"
  );
});

test("order-ledger: canTransitionOrder enforces valid state machine and blocks illegal jumps", () => {
  assert.equal(canTransitionOrder("RECEIVED", "PICKUP_ASSIGNED"), true);
  assert.equal(canTransitionOrder("RECEIVED", "CANCELLED"), true);
  assert.equal(canTransitionOrder("COLLECTED", "CANCELLED"), false);
  assert.equal(canTransitionOrder("HANDOVER_PENDING", "CANCELLED"), false);
  assert.equal(canTransitionOrder("COMPLETED", "RECEIVED"), false);
});

test("order-ledger: buildOrderSettlementLedgerEntries balances DEBIT and CREDIT in paise", () => {
  const entries = buildOrderSettlementLedgerEntries({
    orderId: "ord_1",
    buyerId: "buyer_1",
    sellerId: "seller_1",
    buyerTotalRupees: 10449,
    sellerPayoutRupees: 9750,
    deliveryFeeRupees: 199,
    platformFeeRupees: 250,
    promoDiscountRupees: 0,
  });
  const debits = entries
    .filter((e) => e.direction === "DEBIT")
    .reduce((acc, e) => acc + e.amountPaise, 0);
  const credits = entries
    .filter((e) => e.direction === "CREDIT")
    .reduce((acc, e) => acc + e.amountPaise, 0);
  assert.equal(debits, credits, "Double-entry ledger debits must equal credits in paise");
  assert.ok(debits > 0);
});

test("order-ledger: isSellerPayoutEligible enforces 7-day hold and NONE returnStatus", () => {
  const handedOverAt = new Date("2026-12-01T10:00:00.000Z");
  assert.equal(
    isSellerPayoutEligible({
      status: "COMPLETED",
      returnStatus: "NONE",
      handoverVerifiedAt: handedOverAt,
      now: new Date("2026-12-06T10:00:00.000Z"),
    }),
    false
  );
  assert.equal(
    isSellerPayoutEligible({
      status: "COMPLETED",
      returnStatus: "REQUESTED",
      handoverVerifiedAt: handedOverAt,
      now: new Date("2026-12-10T10:00:00.000Z"),
    }),
    false
  );
  assert.equal(
    isSellerPayoutEligible({
      status: "COMPLETED",
      returnStatus: "NONE",
      handoverVerifiedAt: handedOverAt,
      now: new Date("2026-12-09T10:00:00.000Z"),
    }),
    true
  );
});
