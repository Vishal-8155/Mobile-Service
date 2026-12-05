import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();
const BASE = "http://localhost:3000";
const SHOT_DIR =
  "C:\\Users\\subha\\.gemini\\antigravity\\brain\\36d9592d-3f09-4955-b258-ec4d6c3544a5\\screenshots\\full-e2e";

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

function attachErrorGuards(page: Page, label: string, errors: string[]) {
  page.on("pageerror", (err) => {
    errors.push(`[${label}] pageerror: ${err.message}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Ignore expected 401/403 network logs if any negative test triggers them
      if (!text.includes("status of 401") && !text.includes("status of 403")) {
        errors.push(`[${label}] console.error: ${text}`);
      }
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      errors.push(`[${label}] HTTP ${res.status()} on ${res.url()}`);
    }
  });
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  await prisma.user.update({
    where: { username: "verma" },
    data: { portalPinHash: null, portalPinEnc: null, acceptedTermsAt: null },
  });

  const browser = await chromium.launch({ headless: true });
  const runtimeErrors: string[] = [];

  try {
    // =====================================================
    // 1. SHOP OWNER FULL INTERACTIVE FLOW
    // =====================================================
    const userCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await userCtx.newPage();
    attachErrorGuards(page, "ShopOwner", runtimeErrors);

    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Enter your User ID"]', "verma");
    await page.fill('input[placeholder="Enter your password"]', "Shop@12345");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/welcome", { timeout: 15000 });
    await page.click('button:has-text("Continue to Customer View")');
    await page.waitForURL(`${BASE}/`, { timeout: 15000 });

    // Search on Customer View
    await page.fill('input[placeholder*="Search mobile"]', "128GB");
    await page.keyboard.press("Enter");
    await page.waitForURL((u) => u.searchParams.get("q") === "128GB", { timeout: 10000 });
    assert(page.url().includes("q=128GB"), "Customer View header search (?q=128GB) works");

    // Clear search and setup Portal PIN inline
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.click('button:has-text("Setup Portal PIN")');
    await page.fill('input[placeholder="4–6 digit PIN"]', "1234");
    await page.click('button:has-text("Save PIN")');
    await page.waitForSelector('button:has-text("Dealer Portal")', { timeout: 20000 });
    assert(true, "Portal PIN setup inline works");

    // Unlock Dealer Portal
    await page.click('button:has-text("Dealer Portal")');
    await page.fill('input[placeholder="4–6 digit PIN"]', "1234");
    await page.click('button:has-text("Unlock Dealer Portal")');
    await page.waitForURL("**/mobiles", { timeout: 15000 });
    await page.waitForSelector('h1:has-text("Buy Mobiles")', { timeout: 15000 });

    // Verify Gmail-style Profile Avatar dropdown has Profile first and nav does not
    const navText = await page.locator("header nav").innerText();
    assert(!navText.includes("Profile"), "Header left nav no longer contains Profile");
    await page.click('button[aria-label="Open profile menu"]');
    await page.waitForSelector('button:has-text("Sign Out")', { timeout: 5000 });
    const firstDropdownLink = await page.locator('button[aria-label="Open profile menu"] + div a').first().innerText();
    assert(firstDropdownLink.includes("Profile"), "Profile is first item in right-side Profile Avatar dropdown");
    await page.screenshot({ path: path.join(SHOT_DIR, "01-profile-avatar-dropdown.png") });
    assert((await page.locator("header").innerText()).includes("Customer View"), "Header has Customer View + Profile Avatar");

    // Search in Dealer Portal
    await page.fill('input[placeholder*="Search mobile"]:visible', "SM1678YWH");
    await page.keyboard.press("Enter");
    await page.waitForURL((u) => u.searchParams.get("q") === "SM1678YWH", { timeout: 10000 });
    assert(page.url().includes("q=SM1678YWH"), "Dealer header search by model number works");

    // Check /sell page
    await page.goto(`${BASE}/sell`, { waitUntil: "networkidle" });
    assert((await page.locator("main").innerText()).includes("List a Smartphone"), "/sell page loads cleanly");

    // Check /account + Shop Location Editor + Pick on Map
    await page.goto(`${BASE}/account`, { waitUntil: "networkidle" });
    await page.click('button:has-text("Pick on Map")');
    await page.waitForSelector('h3:has-text("Select Shop Location")', { timeout: 8000 });
    await page.screenshot({ path: path.join(SHOT_DIR, "02-zomato-map-picker.png") });
    await page.click('button[aria-label="Close map picker"]');
    assert(true, "Shop Owner /account Zomato-style map picker opens and closes");

    // Check an existing order on /account if any, or /orders/[id]
    const anyOrder = await prisma.order.findFirst({
      where: { OR: [{ seller: { username: "verma" } }, { buyer: { username: "verma" } }] },
      orderBy: { createdAt: "desc" },
    });
    if (anyOrder) {
      await page.goto(`${BASE}/orders/${anyOrder.id}`, { waitUntil: "networkidle" });
      await page.screenshot({ path: path.join(SHOT_DIR, "03-order-track-stepper.png"), fullPage: true });
      assert((await page.locator("main").innerText()).toUpperCase().includes("TRACK ORDER"), "Order detail shows 4-step Track Order");
    }

    // Keep userCtx open for Real-Time Order Lifecycle test in Section 4

    // =====================================================
    // 2. ADMIN & SUPER ADMIN FULL INTERACTIVE FLOW
    // =====================================================
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminCtx.newPage();
    attachErrorGuards(adminPage, "SuperAdmin", runtimeErrors);

    await adminPage.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
    await adminPage.fill('input[placeholder="Enter your User ID"]', "vishal8155");
    await adminPage.fill('input[placeholder="Enter your password"]', "Vishal@83019");
    await adminPage.click('button[type="submit"]');
    await adminPage.waitForURL("**/admin", { timeout: 15000 });
    assert((await adminPage.locator("main").innerText()).includes("Admin Dashboard"), "Vishal Super Admin login works");

    // /admin/users/[id] -> check Portal PIN visible + ShopLocationEditor
    const vermaUser = await prisma.user.findUnique({ where: { username: "verma" } });
    if (vermaUser) {
      await adminPage.goto(`${BASE}/admin/users/${vermaUser.id}`, { waitUntil: "networkidle" });
      const userDetailText = await adminPage.locator("main").innerText();
      assert(
        userDetailText.includes("Portal Security PIN") && userDetailText.includes("Shop Address"),
        "Admin Shop Owner detail shows Portal Security PIN & Shop Location Editor"
      );
      await adminPage.screenshot({ path: path.join(SHOT_DIR, "04-admin-user-detail-pin.png"), fullPage: true });
    }

    // /admin/delivery -> Search & Performance table + /admin/delivery/[id]
    await adminPage.goto(`${BASE}/admin/delivery`, { waitUntil: "networkidle" });
    await adminPage.waitForSelector('input[placeholder="Search Partners"]', { timeout: 10000 });
    await adminPage.screenshot({ path: path.join(SHOT_DIR, "05-admin-delivery-table.png"), fullPage: true });
    assert((await adminPage.locator("table").first().innerText()).includes("Performance"), "Admin Delivery Partners table shows Performance column");

    // /admin/reports -> check exact cards
    await adminPage.goto(`${BASE}/admin/reports`, { waitUntil: "networkidle" });
    const reportsHtml = await adminPage.locator("main").innerText();
    assert(
      reportsHtml.includes("Total Revenue") &&
        reportsHtml.includes("Total Subscription Revenue") &&
        reportsHtml.includes("Total Delivery Fees Revenue") &&
        reportsHtml.includes("Total Platform Fees Revenue"),
      "Admin Reports displays all 4 revenue cards"
    );

    // /admin/super-admins -> check Owners + Admins password change UI
    await adminPage.goto(`${BASE}/admin/super-admins`, { waitUntil: "networkidle" });
    const saText = await adminPage.locator("main").innerText();
    assert(
      saText.includes("Super Admin Accounts") && saText.includes("Change Password"),
      "Super Admin management shows Super Admin & Admin password change controls"
    );

    // /admin/listings, /admin/orders, /admin/tracking
    for (const p of ["/admin/listings", "/admin/orders", "/admin/tracking"]) {
      await adminPage.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
      assert(adminPage.url().includes(p), `Admin route ${p} loads cleanly`);
    }

    // Keep adminCtx open for Real-Time Order Lifecycle test in Section 4

    // =====================================================
    // 3. HARISH (ADMIN ROLE) CONFIDENTIALITY CHECK
    // =====================================================
    const harishCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const harishPage = await harishCtx.newPage();
    attachErrorGuards(harishPage, "AdminHarish", runtimeErrors);

    await harishPage.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
    await harishPage.fill('input[placeholder="Enter your User ID"]', "harish");
    await harishPage.fill('input[placeholder="Enter your password"]', "Harish@5657");
    await harishPage.click('button[type="submit"]');
    await harishPage.waitForURL("**/admin", { timeout: 15000 });
    await harishPage.goto(`${BASE}/admin/reports`, { waitUntil: "networkidle" });
    const harishBody = await harishPage.locator("body").innerText();
    assert(!harishBody.includes("Super Admin"), "Admin Harish never sees 'Super Admin' anywhere on /admin/reports");
    await harishPage.screenshot({ path: path.join(SHOT_DIR, "06-harish-admin-reports.png"), fullPage: true });
    await harishCtx.close();

    // =====================================================
    // 4. DELIVERY PARTNER MOBILE PORTAL & REAL-TIME HUMAN E2E ORDER LIFECYCLE
    // =====================================================
    const dpCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const dpPage = await dpCtx.newPage();
    attachErrorGuards(dpPage, "DeliveryPartner", runtimeErrors);

    await dpPage.goto(`${BASE}/delivery/login`, { waitUntil: "networkidle" });
    assert((await dpPage.locator("body").innerText()).includes("Delivery Partner"), "Delivery Login page renders on mobile");
    await dpPage.screenshot({ path: path.join(SHOT_DIR, "07-delivery-login-mobile.png") });

    // Create a dedicated test listing (owned by verma) & test delivery partner (via Admin API inside adminPage)
    const rtSellerUser = await prisma.user.findUniqueOrThrow({ where: { username: "verma" } });
    const nairUser = await prisma.user.findUniqueOrThrow({ where: { username: "nair" } });
    const nairBackup = {
      portalPinHash: nairUser.portalPinHash,
      portalPinEnc: nairUser.portalPinEnc,
      acceptedTermsAt: nairUser.acceptedTermsAt,
    };
    await prisma.user.update({
      where: { id: nairUser.id },
      data: { portalPinHash: null, portalPinEnc: null, acceptedTermsAt: new Date() },
    });

    const anyBrand = await prisma.brand.findFirstOrThrow();
    const rtProduct = await prisma.product.create({
      data: {
        slug: `e2e-rt-${Date.now()}`,
        sellerId: rtSellerUser.id,
        brandId: anyBrand.id,
        title: "E2E RealTime Test Phone 5G",
        modelName: "E2E-RT-2026",
        ram: "8GB",
        storage: "256GB",
        condition: "LIKE_NEW",
        price: 30000,
        description: "Real-time human E2E test device",
        images: {
          create: [{ url: "https://placehold.co/600x600/png?text=Phone", sortOrder: 0 }],
        },
        status: "PUBLISHED",
      },
    });

    const dpUsername = `e2e_rider_${Date.now().toString().slice(-6)}`;
    const dpCreateRes = await adminPage.evaluate(async (uname) => {
      const res = await fetch("/api/admin/delivery-partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "E2E RealTime Rider",
          phone: "9876500099",
          city: "Bhuj",
          username: uname,
          password: "Rider@12345",
        }),
      });
      return { ok: res.ok, data: await res.json() };
    }, dpUsername);
    assert(dpCreateRes.ok && Boolean(dpCreateRes.data?.partner?.id), "Admin creates real-time test Delivery Partner");
    const rtPartnerId = dpCreateRes.data.partner.id as string;

    let rtOrderId = "";
    try {
      // 4a. Buyer (nair) logs in and places COD order in browser
      const buyerCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const buyerPage = await buyerCtx.newPage();
      attachErrorGuards(buyerPage, "BuyerRealTime", runtimeErrors);

      await buyerPage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
      await buyerPage.fill('input[placeholder="Enter your User ID"]', "nair");
      await buyerPage.fill('input[placeholder="Enter your password"]', "Shop@12345");
      await buyerPage.click('button[type="submit"]');
      await buyerPage.waitForURL((u) => u.pathname === "/" || u.pathname === "/welcome", { timeout: 15000 });
      await buyerPage.goto(`${BASE}/product/${rtProduct.slug}`, { waitUntil: "networkidle" });
      await buyerPage.click('main form button[type="submit"]');
      await buyerPage.waitForURL("**/orders/**", { timeout: 15000 });

      rtOrderId = buyerPage.url().split("/orders/")[1].split("?")[0];
      const buyerInitialText = await buyerPage.locator("main").innerText();
      assert(buyerInitialText.includes("Order Received"), "Buyer sees Order Received after placing COD order");
      const handoverOtp = (await buyerPage.locator("p.font-mono.text-2xl").first().innerText()).trim();
      assert(/^\d{6}$/.test(handoverOtp), "Buyer sees 6-digit Handover OTP on order page");

      // 4b. Seller (verma) opens /orders/[id] and sees Order Received + 6-digit Pickup OTP
      await page.goto(`${BASE}/orders/${rtOrderId}`, { waitUntil: "networkidle" });
      const sellerInitialText = await page.locator("main").innerText();
      assert(sellerInitialText.includes("Order Received"), "Seller sees Order Received on /orders/[id]");
      const pickupOtp = (await page.locator("p.font-mono.text-2xl").first().innerText()).trim();
      assert(/^\d{6}$/.test(pickupOtp), "Seller sees 6-digit Pickup OTP on order page");

      // 4c. Admin assigns Delivery Partner on /admin/orders/[id]
      await adminPage.goto(`${BASE}/admin/orders/${rtOrderId}`, { waitUntil: "networkidle" });
      await adminPage.selectOption("select", rtPartnerId);
      await adminPage.click('button:has-text("Assign Pickup")');
      await adminPage.waitForSelector('text=Delivery partner assigned.', { timeout: 15000 });
      await adminPage.waitForSelector('text=Pickup Assigned', { timeout: 15000 });
      assert(
        (await adminPage.locator("main").innerText()).includes("Pickup Assigned"),
        "Admin sees status updated to Pickup Assigned"
      );

      await page.reload({ waitUntil: "networkidle" });
      await buyerPage.reload({ waitUntil: "networkidle" });
      assert(
        (await page.locator("main").innerText()).includes("Pickup Assigned") &&
          (await buyerPage.locator("main").innerText()).includes("Pickup Assigned"),
        "Both Seller and Buyer see status updated to Pickup Assigned"
      );

      // 4d. Delivery Partner logs into /delivery/login, opens assigned order, submits Seller Pickup OTP
      await dpPage.fill('input[placeholder*="User ID" i], input[name="username"]', dpUsername);
      await dpPage.fill('input[type="password"]', "Rider@12345");
      await dpPage.click('button[type="submit"]');
      await dpPage.waitForURL("**/delivery", { timeout: 15000 });
      assert(
        (await dpPage.locator("main").innerText()).includes("E2E RealTime Test Phone 5G"),
        "Delivery Partner sees assigned order on /delivery dashboard"
      );

      await dpPage.goto(`${BASE}/delivery/orders/${rtOrderId}`, { waitUntil: "networkidle" });
      await dpPage.click('button:has-text("Accept Order")');
      const slider = dpPage.locator('[role="slider"]').first();
      await slider.waitFor({ state: "visible", timeout: 10000 });
      const box = await slider.boundingBox();
      if (box) {
        const startX = box.x + box.width / 2;
        const startY = box.y + box.height / 2;
        await dpPage.mouse.move(startX, startY);
        await dpPage.mouse.down();
        await dpPage.mouse.move(startX + 280, startY, { steps: 12 });
        await dpPage.mouse.up();
      }
      await dpPage.waitForSelector('input[placeholder="Enter 6-digit OTP"]', { timeout: 15000 });
      assert(true, "Delivery Partner accepts order via Slide-To-Confirm");
      await dpPage.fill('input[placeholder="Enter 6-digit OTP"]', pickupOtp);
      await dpPage.click('button:has-text("Verify Pickup")');
      await dpPage.waitForSelector('text=Pickup OTP verified!', { timeout: 15000 });

      // Verify status updated everywhere after Pickup OTP
      await adminPage.reload({ waitUntil: "networkidle" });
      await page.reload({ waitUntil: "networkidle" });
      await buyerPage.reload({ waitUntil: "networkidle" });
      assert(
        (await adminPage.locator("main").innerText()).includes("Collected") &&
          (await page.locator("main").innerText()).includes("Collected") &&
          (await buyerPage.locator("main").innerText()).includes("Collected"),
        "Pickup OTP updates status to Collected across Admin, Seller, and Buyer"
      );

      // 4e. Read fresh Handover OTP issued to Buyer after Pickup, then Delivery Partner submits it
      const freshHandoverOtp = (await buyerPage.locator("p.font-mono.text-2xl").first().innerText()).trim();
      assert(/^\d{6}$/.test(freshHandoverOtp), "Buyer receives fresh 6-digit Handover OTP after Pickup");

      await dpPage.reload({ waitUntil: "networkidle" });
      await dpPage.fill('input[placeholder="Enter 6-digit OTP"]', freshHandoverOtp);
      await dpPage.click('button:has-text("Complete Handover")');
      await dpPage.waitForSelector('text=Delivery completed and handover verified', { timeout: 20000 });

      await adminPage.reload({ waitUntil: "networkidle" });
      await page.reload({ waitUntil: "networkidle" });
      await buyerPage.reload({ waitUntil: "networkidle" });
      const adminDone = await adminPage.locator("main").innerText();
      const sellerDone = await page.locator("main").innerText();
      const buyerDone = await buyerPage.locator("main").innerText();
      assert(
        adminDone.includes("Completed") &&
          sellerDone.includes("Completed") &&
          buyerDone.includes("Completed"),
        "Handover OTP updates status to Completed across Admin, Seller, and Buyer"
      );
      await buyerPage.screenshot({ path: path.join(SHOT_DIR, "08-realtime-order-delivered.png") });
      await buyerCtx.close();
    } finally {
      if (rtOrderId) {
        await prisma.otpVerification.deleteMany({ where: { orderId: rtOrderId } });
        await prisma.orderEvent.deleteMany({ where: { orderId: rtOrderId } });
        await prisma.order.deleteMany({ where: { id: rtOrderId } });
      }
      await prisma.product.deleteMany({ where: { id: rtProduct.id } });
      await prisma.user.deleteMany({ where: { id: rtPartnerId } });
      await prisma.user.update({
        where: { id: nairUser.id },
        data: nairBackup,
      });
    }

    await dpCtx.close();
    // Keep userCtx open for Real-Time Order Lifecycle test in Section 4
    // Keep adminCtx open for Real-Time Order Lifecycle test in Section 4

    assert(runtimeErrors.length === 0, `Zero console/page/500 errors across all flows (found ${runtimeErrors.length})`);
    if (runtimeErrors.length > 0) {
      console.error("Runtime errors detected:\n", runtimeErrors.join("\n"));
    }
  } finally {
    await browser.close();
    await prisma.user.update({
      where: { username: "verma" },
      data: { portalPinHash: null, portalPinEnc: null },
    });
    await prisma.$disconnect();
  }

  console.log(`\nFull E2E summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Full E2E error:", err);
  process.exit(1);
});
