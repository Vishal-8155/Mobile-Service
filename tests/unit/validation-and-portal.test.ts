import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidGstin,
  isValidHttpUrl,
  isValidIndianMobile,
  isValidPersonOrShopName,
  normalizeIndianMobile,
} from "../../src/backend/lib/validation";
import {
  buildContentSecurityPolicy,
  getMarketplaceUrl,
} from "../../src/backend/lib/portal-mode";
import { listingSchema } from "../../src/backend/lib/listing-validation";

test("validation: Indian mobile normalization & checks", () => {
  assert.equal(normalizeIndianMobile("+91 98100-01003"), "9810001003");
  assert.equal(normalizeIndianMobile("09810001003"), "9810001003");
  assert.equal(isValidIndianMobile("9810001003"), true);
  assert.equal(isValidIndianMobile("1234567890"), false);
  assert.equal(isValidIndianMobile("98100"), false);
});

test("validation: GSTIN, URL, and name checks", () => {
  assert.equal(isValidGstin("27AABCU9603R1ZM"), true);
  assert.equal(isValidGstin(""), true);
  assert.equal(isValidGstin("INVALID123"), false);
  assert.equal(isValidHttpUrl("https://maps.google.com/?q=23.0,72.5"), true);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(isValidPersonOrShopName("Patel Telecom"), true);
  assert.equal(isValidPersonOrShopName("12345"), false);
});

test("portal-mode: getMarketplaceUrl routes split Admin/Rider portals to live Marketplace", () => {
  assert.equal(getMarketplaceUrl("all"), "/");
  assert.equal(getMarketplaceUrl("marketplace"), "/");
  assert.match(getMarketplaceUrl("admin"), /^https?:\/\//);
  assert.match(getMarketplaceUrl("delivery"), /^https?:\/\//);
  assert.match(buildContentSecurityPolicy("marketplace"), /media-src 'self'/);
});

test("listingSchema: accepts up to 2 videos and rejects > 2", () => {
  const base = {
    brandId: "b1",
    title: "iPhone 13 128GB",
    modelName: "A2633",
    ram: "4GB",
    storage: "128GB",
    networkType: "5G" as const,
    usageDuration: "6 months",
    price: 25000,
    condition: "EXCELLENT" as const,
    description: "Clean device with original accessories included.",
    images: ["https://example.com/1.jpg"],
  };

  const ok = listingSchema.safeParse({
    ...base,
    videos: ["https://example.com/v1.mp4", "https://example.com/v2.webm"],
  });
  assert.equal(ok.success, true);

  const tooMany = listingSchema.safeParse({
    ...base,
    videos: ["https://e.com/1.mp4", "https://e.com/2.mp4", "https://e.com/3.mp4"],
  });
  assert.equal(tooMany.success, false);
});
