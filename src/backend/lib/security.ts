import crypto from "node:crypto";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.OTP_SECRET ||
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "trade-dev-fallback-secret-change-in-prod"
      : "");
  if (!secret) {
    throw new Error("AUTH_SECRET (or OTP_SECRET) environment variable is required.");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function encryptOtp(otp: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(otp, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptOtp(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted OTP format.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}

export function safeDecryptOtp(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    return decryptOtp(payload);
  } catch {
    return null;
  }
}

export type OtpVerificationStatus = "MATCH" | "MISMATCH" | "DECRYPT_ERROR";

export function verifyOtpCodeDetailed(
  input: string,
  encryptedPayload: string
): OtpVerificationStatus {
  let expected: string;
  try {
    expected = decryptOtp(encryptedPayload);
  } catch {
    return "DECRYPT_ERROR";
  }
  const a = Buffer.from(input.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return "MISMATCH";
  return crypto.timingSafeEqual(a, b) ? "MATCH" : "MISMATCH";
}

export function verifyOtpCode(input: string, encryptedPayload: string): boolean {
  return verifyOtpCodeDetailed(input, encryptedPayload) === "MATCH";
}

export function generateSecurePassword(length = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[crypto.randomInt(0, chars.length)];
  }
  return result;
}

export function generatePersonalisedPassword(
  ownerName: string,
  shopName = ""
): string {
  const firstRaw =
    ownerName.trim().split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, "") || "Trade";
  const prefixBase = firstRaw.length >= 3 ? firstRaw.slice(0, 8) : "Trade";
  const prefix =
    prefixBase.charAt(0).toUpperCase() + prefixBase.slice(1).toLowerCase();

  const shopTokens = shopName
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z]/g, ""))
    .filter(Boolean);
  const initials =
    shopTokens.length >= 2
      ? `${shopTokens[0][0]}${shopTokens[1][0]}`.toUpperCase()
      : (shopTokens[0]?.slice(0, 2) || "TR").toUpperCase();

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `${prefix}@${initials}${suffix}`;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") || "127.0.0.1";
}
