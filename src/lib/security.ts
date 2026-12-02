export const OWNER_DIRECTORY: Record<string, string> = {
  "subhamhirani001@gmail.com": "9875027571",
  "vishalchavda7781@gmail.com": "8155037781",
};

export const OWNER_ALLOWED_EMAILS = Object.keys(OWNER_DIRECTORY);

export function isAllowedOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() in OWNER_DIRECTORY;
}

export function isMatchingOwnerPhone(
  email: string | null | undefined,
  phone: string | null | undefined
): boolean {
  if (!email || !phone) return false;
  const expected = OWNER_DIRECTORY[email.trim().toLowerCase()];
  return Boolean(expected && expected === phone.trim());
}

/**
 * Validates raw file magic bytes to prevent spoofed MIME/extension uploads.
 */
export function hasValidImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}
