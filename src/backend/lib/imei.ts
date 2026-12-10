import crypto from "node:crypto";

/**
 * Validates a 15-digit IMEI using the standard Luhn (mod-10) check digit.
 */
export function isValidImeiLuhn(raw: string): boolean {
  const digits = raw.replace(/\s|-/g, "");
  if (!/^\d{15}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(digits[i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

export function normalizeImei(raw: string): string {
  return raw.replace(/\s|-/g, "");
}

export function hashImei(raw: string): string {
  return crypto.createHash("sha256").update(normalizeImei(raw)).digest("hex");
}

export function getImeiLast4(raw: string): string {
  const digits = normalizeImei(raw);
  return digits.slice(-4);
}

export interface ImeiCheckResult {
  status: "CLEAN" | "BLACKLISTED" | "MANUAL_PENDING";
  provider: string;
  reference: string;
}

/**
 * Adapter for DoT/CEIR IMEI blacklist verification.
 * Defaults to MANUAL_PENDING in pilot mode unless an automated ICDR/CEIR endpoint is configured.
 */
export async function checkImeiBlacklist(raw: string): Promise<ImeiCheckResult> {
  const digits = normalizeImei(raw);
  const blockedPrefixes = (process.env.BLACKLISTED_IMEI_PREFIXES || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (blockedPrefixes.some((p) => digits.startsWith(p))) {
    return {
      status: "BLACKLISTED",
      provider: "env-blocklist",
      reference: `blk-${Date.now()}`,
    };
  }
  return {
    status: "MANUAL_PENDING",
    provider: "manual-ceir-pilot",
    reference: `pilot-${Date.now()}`,
  };
}
