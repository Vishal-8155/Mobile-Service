/**
 * Read-only post-deploy smoke test (<= 60s).
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 node scripts/smoke.mjs
 */
import assert from "node:assert/strict";

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");

async function check(name, path, init, expectedStatuses, extraAssert) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      redirect: "manual",
      ...init,
      signal: controller.signal,
    });
    assert.ok(
      expectedStatuses.includes(res.status),
      `${name} (${path}): expected ${expectedStatuses.join("|")}, got ${res.status}`
    );
    if (extraAssert) await extraAssert(res);
    console.log(`PASS: ${name} -> ${res.status}`);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const start = Date.now();
  await check("Health", "/api/health", { method: "GET" }, [200]);
  await check("Login page", "/login", { method: "GET" }, [200], (res) => {
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  });
  await check("Display root redirects/loads", "/", { method: "GET" }, [200, 307, 308]);
  await check("Protected /api/orders rejects anon", "/api/orders", { method: "GET" }, [401]);
  await check("Protected /api/admin/users rejects anon", "/api/admin/users", { method: "GET" }, [401]);
  await check("Cron without secret rejected", "/api/cron/subscriptions", { method: "POST" }, [401, 403, 503]);

  const elapsed = Date.now() - start;
  console.log(`Smoke suite completed in ${elapsed}ms`);
  assert.ok(elapsed < 60000, "Smoke test exceeded 60s budget");
}

main().catch((err) => {
  console.error("SMOKE FAIL:", err.message);
  process.exit(1);
});
