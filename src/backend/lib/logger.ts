import crypto from "node:crypto";

const SENSITIVE_KEYS = /password|pin|otp|token|secret|authorization|cookie/i;

function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.test(key)) {
      out[key] = "[REDACTED]";
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      out[key] = redactObject(val as Record<string, unknown>);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  meta: Record<string, unknown> = {},
  requestId?: string
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    requestId: requestId || crypto.randomUUID(),
    ...redactObject(meta),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}
