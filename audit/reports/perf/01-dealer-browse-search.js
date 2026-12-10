import http from "k6/http";
import { check, sleep } from "k6";

// Run against LOCAL or STAGING only. Never run against production.
// Usage: k6 run -e BASE_URL=http://localhost:3000 -e SESSION_COOKIE="ms_session=..." 01-dealer-browse-search.js
export const options = {
  stages: [
    { duration: "30s", target: 50 },
    { duration: "1m", target: 250 },
    { duration: "1m", target: 500 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:catalog_search}": ["p(95)<300"],
    "http_req_duration{endpoint:mobiles_ssr}": ["p(95)<800"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const COOKIE = __ENV.SESSION_COOKIE || "";
const QUERIES = ["iphone", "samsung", "oneplus", "128gb", "5g", "redmi", "pixel"];

export default function () {
  const params = {
    headers: { Cookie: COOKIE },
  };

  const pageRes = http.get(`${BASE_URL}/mobiles?page=1`, {
    ...params,
    tags: { endpoint: "mobiles_ssr" },
  });
  check(pageRes, { "mobiles status 200": (r) => r.status === 200 });

  const q = QUERIES[Math.floor(Math.random() * QUERIES.length)];
  const searchRes = http.get(
    `${BASE_URL}/api/catalog/search?q=${encodeURIComponent(q)}`,
    { ...params, tags: { endpoint: "catalog_search" } }
  );
  check(searchRes, {
    "search status 200": (r) => r.status === 200,
    "search returns items array": (r) => Array.isArray(r.json("items")),
  });

  sleep(Math.random() * 2 + 1);
}
