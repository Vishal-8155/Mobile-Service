import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOT_DIR =
  "C:\\Users\\subha\\.gemini\\antigravity\\brain\\36d9592d-3f09-4955-b258-ec4d6c3544a5\\screenshots\\responsive";

const prisma = new PrismaClient();

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string) {
  if (cond) {
    passed += 1;
    console.log(`PASS [${passed}]: ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${label}`);
  }
}

async function checkNoHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    scrollWidth <= innerWidth + 1,
    `${label}: no horizontal overflow (scrollWidth=${scrollWidth} <= innerWidth=${innerWidth})`
  );
}

async function testViewport(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  name: "mobile" | "tablet" | "desktop",
  viewport: { width: number; height: number }
) {
  console.log(`\n=== Testing ${name.toUpperCase()} (${viewport.width}x${viewport.height}) ===`);

  await prisma.user.update({
    where: { username: "verma" },
    data: { acceptedTermsAt: null, portalPinHash: null },
  });

  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();

  // 1. Login
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await checkNoHorizontalOverflow(page, `${name} /login`);
  await page.fill('input[placeholder="Enter your User ID"]', "verma");
  await page.fill('input[placeholder="Enter your password"]', "Shop@12345");
  await page.click('button[type="submit"]');

  // 2. Welcome screen button click
  await page.waitForURL("**/welcome", { timeout: 15000 });
  await page.waitForSelector('button:has-text("Continue to Customer View")', { timeout: 15000 });
  await checkNoHorizontalOverflow(page, `${name} /welcome`);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}-01-welcome.png`) });
  await page.click('button:has-text("Continue to Customer View")');

  // 3. Default / Customer View + Spotlight + Setup PIN click
  await page.waitForURL(`${BASE}/`, { timeout: 15000 });
  await page.waitForSelector('text="First Setup PIN"', { timeout: 15000 });
  await checkNoHorizontalOverflow(page, `${name} / (spotlight)`);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}-02-spotlight.png`) });

  await page.click('button:has-text("Setup Portal PIN")');
  await page.waitForSelector('input[placeholder="4–6 digit PIN"]', { timeout: 5000 });
  await page.fill('input[placeholder="4–6 digit PIN"]', "1234");
  await page.click('button:has-text("Save PIN")');
  await page.waitForSelector('button:has-text("Dealer Portal")', { timeout: 10000 });
  await checkNoHorizontalOverflow(page, `${name} / (unlocked view)`);

  // 4. Filter button/dropdown clicks on / (Customer View)
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}-03-customer-view.png`) });
  if (viewport.width < 768) {
    await page.selectOption('select[aria-label="Filter by 4G/5G and storage"]', "5G");
  } else {
    await page.locator('a[href*="network=5G"]:visible').first().click();
  }
  await page.waitForURL((u) => u.searchParams.get("network") === "5G", { timeout: 10000 });
  assert(page.url().includes("network=5G"), `${name}: 5G filter updates URL`);

  // 5. Product detail + Photo Zoom button clicks
  await page.locator('a[href^="/display/"]').first().click();
  await page.waitForURL("**/display/**", { timeout: 15000 });
  await page.waitForSelector('button[aria-label="Zoom image"]', { timeout: 10000 });
  await checkNoHorizontalOverflow(page, `${name} /display/[slug]`);

  await page.click('button[aria-label="Zoom image"]');
  await page.waitForSelector('button[aria-label="Close zoom"]', { timeout: 5000 });
  await page.locator('div.fixed.inset-0 img').dblclick();
  await page.waitForSelector('text=/[23]\\d\\d%/', { timeout: 5000 });
  await page.click('button[aria-label="Close zoom"]');
  assert(true, `${name}: Photo Zoom + double-click zoom + Close clicks work`);

  // 6. Switch to Dealer Portal via Portal PIN button
  await page.click('button:has-text("Dealer Portal")');
  await page.waitForSelector('input[placeholder="4–6 digit PIN"]', { timeout: 5000 });
  await page.fill('input[placeholder="4–6 digit PIN"]', "1234");
  await page.click('button:has-text("Unlock Dealer Portal")');
  await page.waitForURL("**/mobiles", { timeout: 15000 });
  await page.waitForSelector('h1:has-text("Buy Mobiles")', { timeout: 20000 });
  await checkNoHorizontalOverflow(page, `${name} /mobiles`);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}-04-dealer-mobiles.png`) });

  // 7. Click Notification Bell & check /account & /sell
  await page.click('button[aria-label="Notifications"]');
  await page.waitForSelector('text="Notifications"', { timeout: 5000 });
  await page.click('button:has-text("Close")');
  assert(true, `${name}: NotificationBell open & close clicks work`);

  await page.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await checkNoHorizontalOverflow(page, `${name} /account`);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}-05-account.png`) });

  await page.goto(`${BASE}/sell`, { waitUntil: "networkidle" });
  await checkNoHorizontalOverflow(page, `${name} /sell`);

  await ctx.close();
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    await testViewport(browser, "mobile", { width: 390, height: 844 });
    await testViewport(browser, "tablet", { width: 768, height: 1024 });
    await testViewport(browser, "desktop", { width: 1280, height: 800 });

    // Also check Admin pages on mobile & tablet for overflow
    const adminCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const adminPage = await adminCtx.newPage();
    await adminPage.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
    await adminPage.fill('input[placeholder="Enter your User ID"]', "subham7571");
    await adminPage.fill('input[placeholder="Enter your password"]', "Subham@83019");
    await adminPage.click('button[type="submit"]');
    await adminPage.waitForURL("**/admin", { timeout: 15000 });
    await adminPage.waitForSelector('h1:has-text("Admin Dashboard")', { timeout: 10000 });
    await checkNoHorizontalOverflow(adminPage, "mobile /admin");
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "mobile-06-admin.png") });

    for (const p of ["/admin/users", "/admin/listings", "/admin/orders", "/admin/tracking", "/admin/reports", "/admin/delivery", "/admin/super-admins"]) {
      await adminPage.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
      await checkNoHorizontalOverflow(adminPage, `mobile ${p}`);
    }
    await adminCtx.close();

    // Check Delivery Login on mobile
    const delCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const delPage = await delCtx.newPage();
    await delPage.goto(`${BASE}/delivery/login`, { waitUntil: "networkidle" });
    await checkNoHorizontalOverflow(delPage, "mobile /delivery/login");
    await delPage.screenshot({ path: path.join(SHOT_DIR, "mobile-07-delivery-login.png") });
    await delCtx.close();
  } finally {
    await browser.close();
    await prisma.user.update({
      where: { username: "verma" },
      data: { portalPinHash: null },
    });
    await prisma.$disconnect();
  }

  console.log(`\nResponsive E2E summary: ${passed} passed, ${failed} failed`);
  console.log(`Screenshots saved to: ${SHOT_DIR}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Responsive E2E error:", err);
  process.exit(1);
});
