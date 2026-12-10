import http from "k6/http";
import { check, sleep } from "k6";

// Run against LOCAL or STAGING only. Never run against production.
// Simulates active rider/dealer tabs polling /api/notifications every 8s + /delivery loads.
// Usage: k6 run -e BASE_URL=http://localhost:3000 -e DELIVERY_COOKIE="ms_delivery_session=..." 03-rider-polling-otp.js
export const options = {
  stages: [
    { duration: "30s", target: 50 },
    { duration: "1m", target: 250 },
    { duration: "1m", target: 500 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:notifications_poll}": ["p(95)<300"],
    "http_req_duration{endpoint:delivery_home}": ["p(95)<600"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const COOKIE = __ENV.DELIVERY_COOKIE || "";

export default function () {
  const params = { headers: { Cookie: COOKIE } };

  const homeRes = http.get(`${BASE_URL}/delivery`, {
    ...params,
    tags: { endpoint: "delivery_home" },
  });
  check(homeRes, { "delivery home 200": (r) => r.status === 200 });

  // Simulate 3 consecutive 8s notification polls per visit
  for (let i = 0; i < 3; i++) {
    const notifRes = http.get(`${BASE_URL}/api/notifications`, {
      ...params,
      tags: { endpoint: "notifications_poll" },
    });
    check(notifRes, { "notifications 200": (r) => r.status === 200 });
    sleep(8);
  }
}
