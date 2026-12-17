export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
] as const;

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91") && digits.length === 13) {
    return digits.slice(3);
  }
  if (digits.startsWith("91") && digits.length === 12) {
    return digits.slice(2);
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianMobile(raw: string): boolean {
  const normalized = normalizeIndianMobile(raw);
  return /^[6-9]\d{9}$/.test(normalized);
}

export function isValidPersonOrShopName(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return false;
  return /[a-zA-Z]/.test(trimmed);
}

export function isValidGstin(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(
    cleaned
  );
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeMemorySpec(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return "";
  if (/^\d+$/.test(cleaned)) {
    return `${cleaned}GB`;
  }
  const match = cleaned.match(/^(\d+)(gb|tb)$/i);
  if (match) {
    return `${match[1]}${match[2].toUpperCase()}`;
  }
  return raw.trim();
}

export function normalizeAadhaar(raw: string): string {
  return raw.replace(/[\s-]/g, "").trim();
}

export function isValidAadhaar(raw: string): boolean {
  const digits = normalizeAadhaar(raw);
  if (!/^\d{12}$/.test(digits)) return false;
  // Reject all-identical digits (e.g. 000000000000, 111111111111)
  return !/^(\d)\1{11}$/.test(digits);
}

export function maskAadhaar(raw: string): string {
  const digits = normalizeAadhaar(raw);
  if (digits.length !== 12) return raw.trim();
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

export function isValidPan(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase();
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleaned);
}
