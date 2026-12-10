import http from "k6/http";
import { check } from "k6";
import { Counter } from "k6/metrics";

// Run against LOCAL or STAGING only. Never run against production.
// Tests atomic reservation contention when multiple dealers buy the same hot listing.
// Usage: k6 run -e BASE_URL=http://localhost:3000 -e SESSION_COOKIE="ms_session=..." -e PRODUCT_ID="..." -e PORTAL_PIN="1234" 02-checkout-contention.js
export const options = {
  scenarios: {
    hot_phone_spike: {
      executor: "per-vu-iterations",
      vus: 50,
      iterations: 1,
      maxDuration: "30s",
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500"],
    orders_created: ["count==1"],
  },
};

const ordersCreated = new Counter("orders_created");
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const COOKIE = __ENV.SESSION_COOKIE || "";
const PRODUCT_ID = __ENV.PRODUCT_ID || "replace-with-local-product-id";
const PORTAL_PIN = __ENV.PORTAL_PIN || "";

export default function () {
  const payload = JSON.stringify({
    productId: PRODUCT_ID,
    portalPin: PORTAL_PIN || undefined,
    idempotencyKey: `k6-vu-${__VU}-${Date.now()}`,
  });

  const res = http.post(`${BASE_URL}/api/orders`, payload, {
    headers: {
      "Content-Type": "application/json",
      Cookie: COOKIE,
    },
  });

  if (res.status === 201 || res.status === 200) {
    ordersCreated.add(1);
  }

  check(res, {
    "either 200/201 winner or 409/400 loser (no 500)": (r) =>
      r.status === 200 || r.status === 201 || r.status === 400 || r.status === 409,
  });
}
