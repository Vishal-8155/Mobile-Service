import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getVapidPublicKey,
  isPushConfigured,
  sendPushToUser,
} from "../../src/backend/lib/push";

test("push: isPushConfigured and getVapidPublicKey reflect env vars", () => {
  const prevPub = process.env.VAPID_PUBLIC_KEY;
  const prevPriv = process.env.VAPID_PRIVATE_KEY;

  try {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    assert.equal(isPushConfigured(), false);
    assert.equal(getVapidPublicKey(), null);

    process.env.VAPID_PUBLIC_KEY = "  test_pub_key  ";
    process.env.VAPID_PRIVATE_KEY = "test_priv_key";
    assert.equal(isPushConfigured(), true);
    assert.equal(getVapidPublicKey(), "test_pub_key");
  } finally {
    if (prevPub === undefined) delete process.env.VAPID_PUBLIC_KEY;
    else process.env.VAPID_PUBLIC_KEY = prevPub;
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = prevPriv;
  }
});

test("push: sendPushToUser gracefully no-ops when VAPID keys are unset", async () => {
  const prevPub = process.env.VAPID_PUBLIC_KEY;
  const prevPriv = process.env.VAPID_PRIVATE_KEY;

  try {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    const result = await sendPushToUser("nonexistent-user", {
      title: "Test",
      body: "Body",
    });
    assert.deepEqual(result, { sent: 0, failed: 0 });
  } finally {
    if (prevPub === undefined) delete process.env.VAPID_PUBLIC_KEY;
    else process.env.VAPID_PUBLIC_KEY = prevPub;
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = prevPriv;
  }
});
