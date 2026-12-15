import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test } from "node:test";
import {
  COURIER_TEMPLATES,
  buildCourierSendPayload,
  getCourierClient,
  isCourierConfigured,
  notifyAccountAlertCourier,
  notifyOrderBookedCourier,
  toE164India,
} from "../../src/backend/lib/courier";
import {
  parseCourierSignatureHeader,
  verifyCourierWebhookSignature,
} from "../../src/app/api/webhooks/courier/route";

test("courier: toE164India normalizes 10-digit and 91-prefixed Indian mobiles", () => {
  assert.equal(toE164India("9876543210"), "+919876543210");
  assert.equal(toE164India("+91 98765-43210"), "+919876543210");
  assert.equal(toE164India("919876543210"), "+919876543210");
  assert.equal(toE164India("+14155551212"), "+14155551212");
  assert.equal(toE164India("5123456789"), undefined);
  assert.equal(toE164India("12345"), undefined);
  assert.equal(toE164India(null), undefined);
});

test("courier: buildCourierSendPayload constructs routing, idempotency, timeout, and tags", () => {
  const { request, hasEmail } = buildCourierSendPayload({
    recipient: {
      id: "usr_1",
      name: "Verma Mobiles",
      email: "  dealer@example.com ",
      phone: "9876543210",
    },
    template: COURIER_TEMPLATES.OTP,
    channels: ["sms", "email"],
    timeoutMs: 300_000,
    idempotencyKey: "otp-ord1-PICKUP-n1",
    tags: ["otp", "pickup"],
    data: { otpCode: "123456", orderNumber: "TRD-001" },
  });

  assert.equal(hasEmail, true);
  assert.equal(request["Idempotency-Key"], "otp-ord1-PICKUP-n1");
  assert.deepEqual(request.message.to, {
    user_id: "usr_1",
    email: "dealer@example.com",
    phone_number: "+919876543210",
    name: "Verma Mobiles",
  });
  assert.equal(request.message.template, "trade-otp");
  assert.deepEqual(request.message.routing, {
    method: "single",
    channels: ["sms", "email"],
  });
  assert.deepEqual(request.message.timeout, { message: 300_000 });
  assert.deepEqual(request.message.metadata, { tags: ["otp", "pickup"] });

  const noEmail = buildCourierSendPayload({
    recipient: { id: "usr_2", name: "No Mail Shop", email: null, phone: "9876543210" },
    template: COURIER_TEMPLATES.PROGRESS,
    idempotencyKey: "prog-1",
    data: { headline: "Update" },
  });
  assert.equal(noEmail.hasEmail, false);
  assert.equal(noEmail.request.message.to.email, undefined);
  assert.equal(noEmail.request.message.to.phone_number, "+919876543210");
});

test("courier: gracefully no-ops when COURIER_API_KEY is unset", async () => {
  const prevKey = process.env.COURIER_API_KEY;
  try {
    delete process.env.COURIER_API_KEY;
    assert.equal(isCourierConfigured(), false);
    assert.equal(getCourierClient(), null);

    await assert.doesNotReject(() =>
      notifyAccountAlertCourier({
        recipient: { id: "usr_1", name: "Dealer", email: "dealer@example.com" },
        subjectLine: "Test",
        headline: "Test",
        messageBody: "Body",
        highlightBox: "Box",
        ctaLabel: "Open",
        ctaUrl: "https://trade-mobiles.vercel.app/account",
        idempotencyKey: "test-noop-1",
        tags: ["test"],
        awaitInline: true,
      })
    );

    assert.doesNotThrow(() =>
      notifyOrderBookedCourier({
        order: {
          id: "ord_1",
          orderNumber: "TRD-TEST",
          productTitle: "iPhone 15",
          price: 45000,
          buyerTotal: 45500,
          sellerPayout: 44500,
        },
        buyer: { id: "b1", name: "Buyer", email: "buyer@example.com" },
        seller: { id: "s1", name: "Seller", email: "seller@example.com" },
        pickupOtp: "654321",
        pickupValidUntil: new Date(Date.now() + 3600_000),
      })
    );
  } finally {
    if (prevKey === undefined) delete process.env.COURIER_API_KEY;
    else process.env.COURIER_API_KEY = prevKey;
  }
});

test("courier webhook: parseCourierSignatureHeader and HMAC verification enforce validity and replay window", () => {
  const secret = "whsec_test_secret_123";
  const rawBody = JSON.stringify({
    type: "message:updated",
    data: { id: "msg_1", status: "UNDELIVERABLE", recipient: "usr_1" },
  });
  const nowMs = 1_765_000_000_000;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${nowMs}.${rawBody}`, "utf8")
    .digest("hex");
  const validHeader = `t=${nowMs},signature=${sig}`;

  assert.deepEqual(parseCourierSignatureHeader(validHeader), {
    timestamp: String(nowMs),
    signature: sig,
  });
  assert.equal(verifyCourierWebhookSignature(rawBody, validHeader, secret, nowMs), true);
  assert.equal(verifyCourierWebhookSignature(rawBody + " ", validHeader, secret, nowMs), false);
  assert.equal(verifyCourierWebhookSignature(rawBody, validHeader, "wrong_secret", nowMs), false);
  assert.equal(
    verifyCourierWebhookSignature(rawBody, validHeader, secret, nowMs + 6 * 60 * 1000),
    false
  );
  assert.equal(verifyCourierWebhookSignature(rawBody, "t=123", secret, nowMs), false);
  assert.equal(verifyCourierWebhookSignature(rawBody, null, secret, nowMs), false);
});
