import http from "k6/http";
import { check, sleep } from "k6";

// Run against LOCAL or STAGING only. Never run against production.
// Usage: k6 run -e BASE_URL=http://localhost:3000 -e ADMIN_COOKIE="ms_admin_session=..." 04-admin-dashboard.js
export const options = {
  stages: [
    { duration: "20s", target: 10 },
    { duration: "40s", target: 50 },
    { duration: "20s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:admin_dashboard}": ["p(95)<800"],
    "http_req_duration{endpoint:admin_orders}": ["p(95)<800"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const COOKIE = __ENV.ADMIN_COOKIE || "";

export default function () {
  const params = { headers: { Cookie: COOKIE } };

  const dash = http.get(`${BASE_URL}/admin`, {
    ...params,
    tags: { endpoint: "admin_dashboard" },
  });
  check(dash, { "admin dashboard 200": (r) => r.status === 200 });

  const orders = http.get(`${BASE_URL}/admin/orders?page=1`, {
    ...params,
    tags: { endpoint: "admin_orders" },
  });
  check(orders, { "admin orders 200": (r) => r.status === 200 });

  sleep(2);
}
