import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateOrderFees,
  DELIVERY_FEE,
  PLATFORM_FEE,
  formatINR,
} from "@/backend/lib/format";
import {
  getSecondSundayDate,
  getUpcomingOfferWindowLabel,
  isMonthlyOfferActive,
  PROMO_DELIVERY_FEE,
  PROMO_MOBILE_DISCOUNT,
  PROMO_PLATFORM_FEE,
} from "@/backend/lib/promo";
import { listingSchema } from "@/backend/lib/listing-validation";
import { isValidImeiLuhn } from "@/backend/lib/imei";
import { istDate, knownBugMode } from "../fixtures/factories";

test("fees: standard non-promo order calculates exact COD total and seller payout", () => {
  // Dec 2026: 1st is Tuesday, 1st Sun is Dec 6, 2nd Sun is Dec 13 -> Dec 20 is non-promo
  const nonPromo = istDate(2026, 12, 20, 14, 0, 0);
  assert.equal(isMonthlyOfferActive(nonPromo), false);

  const fees = calculateOrderFees(10000, nonPromo);
  assert.equal(fees.offerActive, false);
  assert.equal(fees.deliveryFee, DELIVERY_FEE);
  assert.equal(fees.platformFee, PLATFORM_FEE);
  assert.equal(fees.promoDiscount, 0);
  assert.equal(fees.discountedPrice, 10000);
  assert.equal(fees.buyerTotal, 10000 + 199 + 250);
  assert.equal(fees.sellerPayout, 10000 - 250);
  assert.ok(fees.buyerTotal >= fees.sellerPayout, "platform cashflow must not be negative");
});

test("promo: IST boundary on 2nd Sunday only (one-day offer)", () => {
  // Dec 2026: 2nd Sunday is Dec 13
  assert.equal(getSecondSundayDate(2026, 11), 13);

  const dayBefore = istDate(2026, 12, 12, 23, 59, 59);
  const startOfPromo = istDate(2026, 12, 13, 0, 0, 0);
  const lastSecondPromo = istDate(2026, 12, 13, 23, 59, 59);
  const firstSecondAfter = istDate(2026, 12, 14, 0, 0, 0);

  assert.equal(isMonthlyOfferActive(dayBefore), false);
  assert.equal(isMonthlyOfferActive(startOfPromo), true);
  assert.equal(isMonthlyOfferActive(lastSecondPromo), true);
  assert.equal(isMonthlyOfferActive(firstSecondAfter), false);
});

test("fees: zero and negative product prices never produce negative discountedPrice or sellerPayout", () => {
  const nonPromo = istDate(2026, 12, 20, 12, 0, 0);
  const zeroFees = calculateOrderFees(0, nonPromo);
  assert.equal(zeroFees.discountedPrice, 0);
  assert.equal(zeroFees.sellerPayout, 0);
  assert.equal(zeroFees.buyerTotal, DELIVERY_FEE + PLATFORM_FEE);

  const lowFees = calculateOrderFees(100, nonPromo);
  assert.equal(lowFees.sellerPayout, 0);
});

test("formatINR: formats Indian lakh/crore grouping without decimals", () => {
  assert.equal(formatINR(100000), "₹1,00,000");
  assert.equal(formatINR(1999), "₹1,999");
});

test("@known-bug F-OM-001 F-TS-002: Monthly Offer promo must not create negative platform cashflow", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-001 F-TS-002: Monthly Offer causes -₹526/order cash loss");
    return;
  }
  const promoDate = istDate(2026, 12, 13, 12, 0, 0); // Dec 13 = 2nd Sunday (1-day offer)
  assert.equal(isMonthlyOfferActive(promoDate), true);

  const fees = calculateOrderFees(1000, promoDate);
  assert.equal(fees.promoDiscount, PROMO_MOBILE_DISCOUNT);
  assert.equal(fees.deliveryFee, PROMO_DELIVERY_FEE);
  assert.equal(fees.platformFee, PROMO_PLATFORM_FEE);

  // Today: buyerTotal = 224, sellerPayout = 750 => -526 loss!
  assert.ok(
    fees.buyerTotal >= fees.sellerPayout,
    `Expected buyerTotal (${fees.buyerTotal}) >= sellerPayout (${fees.sellerPayout}), got net loss ${fees.buyerTotal - fees.sellerPayout}`
  );
});

test("@known-bug F-OM-012: listingSchema rejects prices above sane upper bound to prevent INT4 paise overflow", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-OM-012: listingSchema has no upper bound on price (INT4 overflow)");
    return;
  }
  const res = listingSchema.safeParse({
    brandId: "brand-1",
    title: "Overpriced Test Phone",
    modelName: "Model-X",
    ram: "8GB",
    storage: "256GB",
    networkType: "5G",
    usageDuration: "1 month",
    price: 30000000, // ₹3 Cr -> 3,000,000,000 paise > INT4 max (2,147,483,647)
    condition: "EXCELLENT",
    description: "Valid length description for testing upper price bound.",
    images: ["https://storage.example.invalid/1.jpg"],
  });
  assert.equal(res.success, false, "listingSchema should reject astronomical prices causing INT4 overflow");
});

test("@known-bug F-TS-001: listingSchema requires valid 15-digit IMEI", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-TS-001: listingSchema lacks mandatory IMEI field");
    return;
  }
  const shape = listingSchema.shape as Record<string, unknown>;
  assert.ok("imei" in shape, "listingSchema must include an imei field per Telecom Cyber Security Rules 2025");
  assert.equal(isValidImeiLuhn("490154203237518"), true, "Valid 15-digit Luhn IMEI should pass");
  assert.equal(isValidImeiLuhn("490154203237519"), false, "Invalid Luhn check digit should fail");
});

test("promo: getUpcomingOfferWindowLabel rolls forward to next month 2nd Sunday after offer day passes", () => {
  assert.equal(
    getUpcomingOfferWindowLabel(istDate(2026, 12, 10, 12, 0, 0)),
    "13 Dec (2nd Sunday)"
  );
  assert.equal(
    getUpcomingOfferWindowLabel(istDate(2026, 12, 13, 12, 0, 0)),
    "Live Today • 13 Dec"
  );
  assert.equal(
    getUpcomingOfferWindowLabel(istDate(2026, 12, 15, 12, 0, 0)),
    "10 Jan (2nd Sunday)"
  );
});
