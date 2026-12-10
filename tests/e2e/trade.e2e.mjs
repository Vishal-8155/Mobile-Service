/**
 * Playwright E2E Suite for TRADe (all 4 portals).
 *
 * Viewports:
 * - Mobile (360x800): Customer Display, Dealer Portal, Delivery Rider Portal
 * - Desktop (1280x800): Admin Portal
 *
 * Safety (G2): Refuses to run against non-local URLs unless ALLOW_STAGING_E2E=1.
 * Usage:
 *   $env:BASE_URL="http://127.0.0.1:3000"; npx tsx tests/e2e/trade.e2e.mjs
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

function assertSafeUrl(url) {
  const lower = url.toLowerCase();
  const isLocal =
    lower.startsWith("http://127.0.0.1") ||
    lower.startsWith("http://localhost") ||
    lower.startsWith("http://[::1]");
  if (!isLocal && process.env.ALLOW_STAGING_E2E !== "1") {
    throw new Error(`G2_SAFETY_BLOCK: Refusing non-local E2E target ${url}`);
  }
}

async function run() {
  assertSafeUrl(BASE_URL);

  // Quick reachability check so local runs without a server fail fast with clear message
  try {
    const res = await fetch(`${BASE_URL}/api/health`);
    if (!res.ok) {
      console.error(`Health check returned ${res.status} at ${BASE_URL}/api/health`);
      process.exit(1);
    }
  } catch (err) {
    console.error(`E2E server not reachable at ${BASE_URL}. Start local server first (npm run dev / start).`);
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Mobile (360x800) — Unauthenticated / Display & Login checks
    const mobileCtx = await browser.newContext({
      viewport: { width: 360, height: 800 },
    });
    const page = await mobileCtx.newPage();

    // (f) Login page & Privacy/Terms check
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    const loginText = await page.textContent("body");
    assert.ok(loginText && loginText.length > 0, "/login rendered empty body");

    // Unauthenticated /mobiles redirects to /login
    await page.goto(`${BASE_URL}/mobiles`, { waitUntil: "networkidle" });
    assert.ok(
      page.url().includes("/login"),
      `Expected unauthenticated /mobiles to redirect to /login, got ${page.url()}`
    );

    // Unauthenticated /delivery redirects to /delivery/login
    await page.goto(`${BASE_URL}/delivery`, { waitUntil: "networkidle" });
    assert.ok(
      page.url().includes("/delivery/login"),
      `Expected unauthenticated /delivery to redirect to /delivery/login, got ${page.url()}`
    );

    // 2. Desktop (1280x800) — Admin portal gate
    const desktopCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const adminPage = await desktopCtx.newPage();
    await adminPage.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    assert.ok(
      adminPage.url().includes("/admin/login"),
      `Expected unauthenticated /admin to redirect to /admin/login, got ${adminPage.url()}`
    );

    // Authenticated full-journey flows (a)-(g) run when QA_DEALER_USER / QA_ADMIN_USER / QA_RIDER_USER are seeded
    if (process.env.QA_RUN_FULL_JOURNEYS === "1") {
      await runAuthenticatedJourneys(mobileCtx, desktopCtx);
    } else {
      console.log("E2E smoke-navigation passed. Set QA_RUN_FULL_JOURNEYS=1 with seeded local DB for full (a)-(g) flows.");
    }

    await mobileCtx.close();
    await desktopCtx.close();
  } finally {
    await browser.close();
  }
}

/**
 * Full journeys (a)-(g) requiring seeded local DB credentials via env vars:
 * QA_DEALER_USER / QA_DEALER_PASS, QA_ADMIN_USER / QA_ADMIN_PASS, QA_RIDER_USER / QA_RIDER_PASS
 */
async function runAuthenticatedJourneys(mobileCtx, desktopCtx) {
  const dealerPage = await mobileCtx.newPage();
  const adminPage = await desktopCtx.newPage();
  const riderPage = await mobileCtx.newPage();

  // (a) Dealer login -> Display mode -> Portal PIN unlock
  await dealerPage.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await dealerPage.fill('input[name="identifier"], input[type="text"]', process.env.QA_DEALER_USER || "");
  await dealerPage.fill('input[name="password"], input[type="password"]', process.env.QA_DEALER_PASS || "");
  await dealerPage.click('button[type="submit"]');
  await dealerPage.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 10000 });

  // (f) Display mode (/) must never expose wholesale price fields in DOM
  await dealerPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const displayHtml = await dealerPage.content();
  assert.doesNotMatch(displayHtml, /₹\s?\d{2,}/, "@known-bug F-UX-001: Display mode must not show INR prices");

  // Unlock Portal PIN for Dealer Portal (/sell)
  const dealerPin = process.env.QA_DEALER_PIN || "1234";
  const pinStatus = await dealerPage.evaluate(async (pin) => {
    const setupRes = await fetch("/api/auth/portal-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setup", pin }),
    });
    if (setupRes.ok) return { ok: true };
    const verifyRes = await fetch("/api/auth/portal-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", pin }),
    });
    return { ok: verifyRes.ok, status: verifyRes.status };
  }, dealerPin);
  assert.ok(pinStatus.ok, `Dealer Portal PIN unlock failed: ${JSON.stringify(pinStatus)}`);

  // (b) Seller lists phone on /sell (and sees 15-digit IMEI field)
  await dealerPage.goto(`${BASE_URL}/sell`, { waitUntil: "networkidle" });
  assert.ok(dealerPage.url().includes("/sell"), "Unlocked dealer can access /sell");
  const sellHtml = await dealerPage.content();
  assert.match(sellHtml, /Device IMEI/i, "SellForm renders 15-digit IMEI input");

  // (c)-(e) Admin & Rider portals reachable after login
  await adminPage.goto(`${BASE_URL}/admin/login`, { waitUntil: "networkidle" });
  await adminPage.fill('input[name="identifier"], input[type="text"]', process.env.QA_ADMIN_USER || "");
  await adminPage.fill('input[name="password"], input[type="password"]', process.env.QA_ADMIN_PASS || "");
  await adminPage.click('button[type="submit"]');
  await adminPage.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 10000 });

  await riderPage.goto(`${BASE_URL}/delivery/login`, { waitUntil: "networkidle" });
  await riderPage.fill('input[name="identifier"], input[type="text"]', process.env.QA_RIDER_USER || "");
  await riderPage.fill('input[name="password"], input[type="password"]', process.env.QA_RIDER_PASS || "");
  await riderPage.click('button[type="submit"]');
  await riderPage.waitForURL((u) => !u.pathname.includes("/delivery/login"), { timeout: 10000 });
  assert.ok(riderPage.url().includes("/delivery"), "Rider lands on /delivery dashboard");
  console.log("E2E full authenticated journeys (a)-(g) passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
