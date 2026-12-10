import test from "node:test";
import assert from "node:assert/strict";
import {
  decryptOtp,
  encryptOtp,
  generateOtpCode,
  generatePersonalisedPassword,
  generateSecurePassword,
  verifyOtpCode,
} from "@/backend/lib/security";
import { buildGoogleMapsDirectionsUrl } from "@/backend/lib/maps";
import { verifyTurnstileToken } from "@/backend/lib/turnstile";
import { knownBugMode } from "../fixtures/factories";

test("otp: generateOtpCode produces 6-digit numeric strings", () => {
  for (let i = 0; i < 50; i++) {
    const otp = generateOtpCode();
    assert.match(otp, /^\d{6}$/);
  }
});

test("otp: encryptOtp / decryptOtp / verifyOtpCode round-trips and rejects wrong/tampered values", () => {
  const otp = "482913";
  const enc = encryptOtp(otp);
  assert.notEqual(enc, otp);
  assert.equal(decryptOtp(enc), otp);
  assert.equal(verifyOtpCode("482913", enc), true);
  assert.equal(verifyOtpCode(" 482913 ", enc), true);
  assert.equal(verifyOtpCode("482914", enc), false);
  assert.equal(verifyOtpCode("4829", enc), false);
  assert.equal(verifyOtpCode("482913", "tampered.payload.data"), false);
});

test("security: generateSecurePassword generates >=12 char high-entropy passwords", () => {
  const pw = generateSecurePassword(12);
  assert.equal(pw.length, 12);
  const unique = new Set(Array.from({ length: 20 }, () => generateSecurePassword(12)));
  assert.equal(unique.size, 20);
});

test("@known-bug F-APPSEC-010: auto-generated dealer password must have >90 possible combinations", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-010: generatePersonalisedPassword only has 90 combinations (10..99)");
    return;
  }
  const seen = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const pw = generatePersonalisedPassword("Ramesh", "Sunrise Mobiles");
    assert.ok(pw.length >= 12, `Expected >=12 chars, got ${pw.length}`);
    seen.add(pw);
  }
  assert.ok(
    seen.size > 150,
    `Expected >150 distinct passwords in 300 draws, got only ${seen.size} (trivially brute-forceable)`
  );
});

test("@known-bug F-APPSEC-005: buildGoogleMapsDirectionsUrl must reject javascript: XSS URLs", (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-005: buildGoogleMapsDirectionsUrl passes through javascript: URLs");
    return;
  }
  const xssUrl = "javascript:alert(1)//maps/dir/";
  const out = buildGoogleMapsDirectionsUrl({ googleMapsUrl: xssUrl });
  assert.ok(
    out === null || out.startsWith("https://"),
    `Expected null or https:// URL, got unsafe: ${out}`
  );
});

test("@known-bug F-APPSEC-008: verifyTurnstileToken must fail closed in production when secret is unset", async (t) => {
  if (knownBugMode() === "skip-known") {
    t.todo("@known-bug F-APPSEC-008: verifyTurnstileToken returns ok:true when TURNSTILE_SECRET_KEY is unset in prod");
    return;
  }
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.TURNSTILE_SECRET_KEY;

    const res = await verifyTurnstileToken(undefined, "127.0.0.1");
    assert.equal(res.ok, false, "Turnstile must fail closed in production when secret is missing");
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    if (prevSecret !== undefined) process.env.TURNSTILE_SECRET_KEY = prevSecret;
  }
});
