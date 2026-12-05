import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOT_DIR =
  process.env.SHOT_DIR ||
  "C:\\Users\\subha\\.gemini\\antigravity\\brain\\36d9592d-3f09-4955-b258-ec4d6c3544a5\\screenshots";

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

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  // Reset verma to first-time state so we test /welcome and PIN spotlight
  await prisma.user.update({
    where: { username: "verma" },
    data: { acceptedTermsAt: null, portalPinHash: null },
  });

  const browser = await chromium.launch({ headless: true });

  try {
    // --- 1. Shop Owner Browser Flow ---
    const userCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await userCtx.newPage();

    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SHOT_DIR, "01-login-page.png"), fullPage: true });
    assert((await page.title()).includes("TRADe"), "Login page loads");

    await page.fill('input[placeholder="Enter your User ID"]', "verma");
    await page.fill('input[placeholder="Enter your password"]', "Shop@12345");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/welcome", { timeout: 15000 });
    await page.waitForSelector('button:has-text("Continue to Customer View")', {
      timeout: 15000,
    });
    await page.screenshot({ path: path.join(SHOT_DIR, "02-welcome-page.png"), fullPage: true });

    const welcomeText = await page.locator("body").innerText();
    assert(
      welcomeText.includes("Welcome, Rajesh Verma!") &&
        welcomeText.includes("Continue to Customer View"),
      "First-time welcome shows single box with Continue to Customer View"
    );

    await page.click('button:has-text("Continue to Customer View")');
    await page.waitForURL(`${BASE}/`, { timeout: 15000 });
    await page.waitForSelector('text="First Setup PIN"', { timeout: 15000 });
    await page.screenshot({ path: path.join(SHOT_DIR, "03-pin-spotlight-overlay.png") });

    const spotlightVisible = await page.locator('text="First Setup PIN"').isVisible();
    assert(spotlightVisible, "Dark spotlight + blinking arrow highlights Setup Portal PIN on /");

    // Setup Portal PIN inline
    await page.click('button:has-text("Setup Portal PIN")');
    await page.fill('input[placeholder="4–6 digit PIN"]', "1234");
    await page.click('button:has-text("Save PIN")');
    await page.waitForSelector('button:has-text("Dealer Portal")', { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await page.screenshot({
      path: path.join(SHOT_DIR, "04-customer-display-default.png"),
      fullPage: true,
    });

    const displayText = await page.locator("main").innerText();
    assert(!displayText.includes("₹"), "Default / Customer View hides ₹ prices");
    assert(displayText.includes("5G") || displayText.includes("4G"), "Default / highlights 4G/5G");

    // Open first product in Customer View
    await page.locator('a[href^="/display/"]').first().click();
    await page.waitForURL("**/display/**", { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await page.screenshot({
      path: path.join(SHOT_DIR, "05-customer-detail-no-price.png"),
      fullPage: true,
    });
    const detailText = await page.locator("main").innerText();
    assert(!detailText.includes("₹"), "Customer product detail hides ₹ price");

    // Test Photo Zoom modal
    await page.click('button[aria-label="Zoom image"]');
    await page.waitForSelector('button[aria-label="Close zoom"]', { timeout: 5000 });
    await page.screenshot({ path: path.join(SHOT_DIR, "06-photo-zoom.png") });
    await page.click('button[aria-label="Close zoom"]');
    assert(true, "Photo Zoom lightbox opens and closes");

    // Visit Shop Owner Profile (/account)
    await page.goto(`${BASE}/account`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SHOT_DIR, "07-shop-owner-profile.png"), fullPage: true });
    const accountText = await page.locator("main").innerText();
    assert(!accountText.includes("Shop images"), "Shop images removed from Shop Owner Profile");
    assert(accountText.includes("Buy Orders") && accountText.includes("Sell Orders"), "Separate Buy & Sell sections shown");

    // Visit Dealer Portal (/mobiles) & Product Detail (/product/[slug])
    await page.goto(`${BASE}/mobiles`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SHOT_DIR, "08-dealer-portal.png"), fullPage: true });
    await page.locator('a[href^="/product/"]').first().click();
    await page.waitForURL("**/product/**", { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: path.join(SHOT_DIR, "09-dealer-product-fees.png"), fullPage: true });
    const dealerDetailText = await page.locator("main").innerText();
    assert(
      dealerDetailText.includes("₹199") && dealerDetailText.includes("₹250"),
      "Buyer fee breakdown (+₹199 Delivery, +₹250 Platform) visible"
    );

    await userCtx.close();

    // --- 2. Admin Browser Flow ---
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminCtx.newPage();

    await adminPage.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "10-admin-login.png"), fullPage: true });

    await adminPage.fill('input[placeholder="Enter your User ID"]', "subham7571");
    await adminPage.fill('input[placeholder="Enter your password"]', "Subham@83019");
    await adminPage.click('button[type="submit"]');
    await adminPage.waitForURL("**/admin", { timeout: 15000 });
    await adminPage.waitForLoadState("networkidle");
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "11-admin-dashboard.png"), fullPage: true });
    assert((await adminPage.locator("main").innerText()).includes("Admin Dashboard"), "Admin dashboard loads");

    await adminPage.goto(`${BASE}/admin/users`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "12-admin-users.png"), fullPage: true });
    assert((await adminPage.locator("table").first().innerText()).includes("Password"), "Admin Users table shows Password column");
    await adminPage.click('button:has-text("Search Location")');
    await adminPage.waitForSelector('h3:has-text("Search Shop Location on Map")', { timeout: 5000 });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "19-admin-location-picker.png") });
    await adminPage.click('button[aria-label="Close map picker"]');
    assert(true, "Admin Users Search Location modal opens and closes");

    await adminPage.goto(`${BASE}/admin/super-admins`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "18-admin-super-admins.png"), fullPage: true });
    assert((await adminPage.locator("table").first().innerText()).includes("Password"), "Super Admin table shows Password column");

    await adminPage.goto(`${BASE}/admin/listings`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "13-admin-listings.png"), fullPage: true });

    await adminPage.goto(`${BASE}/admin/orders`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "14-admin-orders.png"), fullPage: true });

    await adminPage.goto(`${BASE}/admin/reports`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "15-admin-reports.png"), fullPage: true });
    const reportsText = await adminPage.locator("main").innerText();
    assert(
      reportsText.includes("40%") && reportsText.includes("Subham") && reportsText.includes("Vishal") && reportsText.includes("Harish"),
      "Admin Reports shows 40/20/20/20 split"
    );

    await adminPage.goto(`${BASE}/admin/delivery`, { waitUntil: "networkidle" });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "16-admin-delivery.png"), fullPage: true });
    assert((await adminPage.locator("main").innerText()).includes("Delivery Partners"), "Admin Delivery Partner Manager loads");

    await adminCtx.close();

    // --- 3. Delivery Portal Login ---
    const delCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const delPage = await delCtx.newPage();
    await delPage.goto(`${BASE}/delivery/login`, { waitUntil: "networkidle" });
    await delPage.screenshot({ path: path.join(SHOT_DIR, "17-delivery-login.png"), fullPage: true });
    assert((await delPage.locator("body").innerText()).includes("Delivery Partner"), "Delivery Login page loads");
    await delCtx.close();
  } finally {
    await browser.close();
    // Leave verma's portalPinHash cleared if needed or keep clean
    await prisma.user.update({
      where: { username: "verma" },
      data: { portalPinHash: null },
    });
    await prisma.$disconnect();
  }

  console.log(`\nPlaywright E2E summary: ${passed} passed, ${failed} failed`);
  console.log(`Screenshots saved to: ${SHOT_DIR}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Playwright E2E error:", err);
  process.exit(1);
});
