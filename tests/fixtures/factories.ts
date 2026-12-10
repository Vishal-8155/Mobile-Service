import crypto from "node:crypto";

/**
 * Guardrail G2: Never target production Supabase or Vercel URLs in automated tests.
 */
export function assertSafeTargetUrl(url: string): void {
  const lower = url.toLowerCase();
  const isLocal =
    lower.startsWith("http://127.0.0.1") ||
    lower.startsWith("http://localhost") ||
    lower.startsWith("http://[::1]");
  if (!isLocal && process.env.ALLOW_STAGING_E2E !== "1") {
    throw new Error(
      `G2_SAFETY_BLOCK: Refusing to run tests against non-local URL "${url}". Set ALLOW_STAGING_E2E=1 for explicit staging runs.`
    );
  }
  if (lower.includes("npypunseftqpcgfxuoxk.supabase.co")) {
    throw new Error("G2_SAFETY_BLOCK: Refusing to target production Supabase host.");
  }
}

/**
 * Helper to create a UTC Date from an IST (UTC+5:30) wall-clock timestamp.
 * Avoids host-timezone flakiness in Windows/Linux CI.
 */
export function istDate(
  year: number,
  month1Based: number,
  day: number,
  hour = 12,
  minute = 0,
  second = 0
): Date {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const utcMs =
    Date.UTC(year, month1Based - 1, day, hour, minute, second, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

export type TestRole =
  | "anonymous"
  | "display_dealer"
  | "unlocked_dealer"
  | "expired_dealer"
  | "rider"
  | "super_admin"
  | "owner";

/**
 * Synthetic, zero-PII test user factory.
 * All phone numbers use reserved fictional 90000xxxxx range; emails use .example.invalid.
 */
export function makeTestUser(
  role: Exclude<TestRole, "anonymous">,
  suffix = crypto.randomBytes(3).toString("hex")
) {
  const base = {
    id: `test-${role}-${suffix}`,
    username: `test_${role}_${suffix}`,
    email: `test.${role}.${suffix}@trade-qa.example.invalid`,
    phone: `90000${String(Math.floor(10000 + Math.random() * 89999))}`,
    name: `QA ${role} ${suffix}`,
    shopName: `QA Mobile Shop ${suffix}`,
    address: "100 Test Market Road, QA City",
    isActive: true,
    tokenVersion: 1,
  };

  if (role === "owner") return { ...base, accountType: "OWNER" as const };
  if (role === "super_admin") return { ...base, accountType: "SUPER_ADMIN" as const };
  if (role === "rider") return { ...base, accountType: "DELIVERY" as const };
  return { ...base, accountType: "USER" as const };
}

export function makeTestListingPayload(brandId = "brand-apple", overrides: Record<string, unknown> = {}) {
  const suffix = crypto.randomBytes(3).toString("hex");
  return {
    brandId,
    title: `QA iPhone 13 128GB ${suffix}`,
    modelName: `A2633-${suffix}`,
    ram: "4GB",
    storage: "128GB",
    networkType: "5G" as const,
    usageDuration: "6 months",
    hasBilling: true,
    billingPhoto: "https://storage.example.invalid/bill.jpg",
    price: 25000,
    condition: "EXCELLENT",
    description: "Clean test device with box and original bill for QA.",
    specifications: "128GB, Battery 91%",
    images: ["https://storage.example.invalid/phone-front.jpg"],
    ...overrides,
  };
}

/**
 * Helper to check if @known-bug tests should fail loudly (strict mode)
 * or report as known-bug debt. By default, known-bug tests FAIL so red tests
 * prove the real bugs; set QA_ALLOW_KNOWN_BUGS=1 in CI to track without blocking.
 */
export function knownBugMode(): "fail" | "skip-known" {
  return process.env.QA_ALLOW_KNOWN_BUGS === "1" ? "skip-known" : "fail";
}
