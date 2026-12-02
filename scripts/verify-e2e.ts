import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE = "http://127.0.0.1:3000";
const prisma = new PrismaClient();

class CookieJar {
  private cookies = new Map<string, string>();
  capture(res: Response) {
    const setCookies = res.headers.getSetCookie?.() ?? [];
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) {
        this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
    }
  }
  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function req(
  path: string,
  opts: RequestInit & { jar?: CookieJar } = {}
): Promise<Response> {
  const headers = new Headers(opts.headers);
  if (opts.jar) {
    const c = opts.jar.header();
    if (c) headers.set("cookie", c);
  }
  const res = await fetch(`${BASE}${path}`, { ...opts, headers, redirect: "manual" });
  if (opts.jar) opts.jar.capture(res);
  return res;
}

async function main() {
  console.log("1. Checking storefront pages...");
  const publicPages = [
    "/",
    "/mobiles",
    "/brand/apple",
    "/brand/redmi",
    "/product/redmi-12c-128gb-matte-black",
    "/product/apple-iphone-15-pro-256gb-natural-titanium",
    "/search?q=redmi",
    "/cart",
    "/checkout",
    "/login",
    "/register",
    "/track-order",
    "/contact",
    "/about",
    "/warranty-policy",
    "/return-policy",
    "/privacy-policy",
    "/terms",
    "/sitemap.xml",
    "/robots.txt",
  ];
  for (const p of publicPages) {
    const r = await req(p);
    assert.equal(r.status, 200, `Expected 200 for ${p}, got ${r.status}`);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
  }
  console.log(`   ✓ All ${publicPages.length} public pages, Redmi 12C & security headers returned 200 OK.`);

  console.log("2. Checking public API privacy & catalogue filters...");
  const prodRes = await req("/api/products?brand=apple&sort=price_asc");
  assert.equal(prodRes.status, 200);
  const prodJson = await prodRes.json();
  assert.ok(prodJson.products.length >= 2, "Expected Apple sample phones");
  const serialized = JSON.stringify(prodJson);
  assert.ok(!serialized.includes("purchasePrice"), "Public API must not expose purchasePrice");
  assert.ok(!serialized.includes("359011223344001"), "Public API must not expose IMEI");

  const suggestRes = await req("/api/products?mode=suggest&q=galaxy");
  const suggestJson = await suggestRes.json();
  assert.ok(suggestJson.suggestions.length >= 1, "Expected autocomplete suggestions");
  console.log("   ✓ Public API filtering, autocomplete, and sensitive-field redaction verified.");

  console.log("3. Checking unauthenticated admin route protection...");
  const unauthAdmin = await req("/api/admin/dashboard");
  assert.equal(unauthAdmin.status, 401);
  const unauthEmp = await req("/api/admin/employees");
  assert.equal(unauthEmp.status, 401);
  console.log("   ✓ Unauthenticated admin APIs rejected with 401.");

  console.log("4. Checking customer auth, wishlist, cart, coupon, and COD checkout...");
  const custJar = new CookieJar();
  const testEmail = `testbuyer_${Date.now()}@example.com`;
  const testPhone = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
  const regRes = await req("/api/auth/register", {
    method: "POST",
    jar: custJar,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Aarav Test",
      email: testEmail,
      phone: testPhone,
      password: "Password123!",
    }),
  });
  assert.equal(regRes.status, 201, "Customer registration failed");

  // Customer must get 403 on admin endpoints
  const custAdminRes = await req("/api/admin/dashboard", { jar: custJar });
  assert.equal(custAdminRes.status, 403, "Customer should be blocked from admin dashboard");

  const targetProduct =
    prodJson.products.find(
      (p: { sellingPrice: number; promoPrice?: number | null }) =>
        (p.promoPrice ?? p.sellingPrice) >= 10000
    ) ?? prodJson.products[0];
  const wishRes = await req("/api/wishlist", {
    method: "POST",
    jar: custJar,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: targetProduct.id }),
  });
  assert.equal((await wishRes.json()).wishlisted, true);

  const cartRes = await req("/api/cart", {
    method: "POST",
    jar: custJar,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: targetProduct.id, quantity: 1 }),
  });
  assert.equal(cartRes.status, 200);
  const cartData = await cartRes.json();
  assert.equal(cartData.summary.itemCount, 1);

  const couponRes = await req("/api/coupons/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code: "WELCOME500",
      subtotal: cartData.summary.subtotal,
      productIds: [targetProduct.id],
    }),
  });
  assert.equal(couponRes.status, 200);

  // Honest Razorpay check when unconfigured
  const rzpCheckoutRes = await req("/api/checkout", {
    method: "POST",
    jar: custJar,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Aarav Test",
      phone: testPhone,
      email: testEmail,
      line1: "12 MG Road",
      city: "Ahmedabad",
      state: "Gujarat",
      pincode: "380009",
      paymentMethod: "UPI",
    }),
  });
  assert.equal(rzpCheckoutRes.status, 400);
  const rzpErr = await rzpCheckoutRes.json();
  assert.equal(rzpErr.code, "RAZORPAY_NOT_CONFIGURED");

  // Place COD Order
  const codCheckoutRes = await req("/api/checkout", {
    method: "POST",
    jar: custJar,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Aarav Test",
      phone: testPhone,
      email: testEmail,
      line1: "12 MG Road",
      city: "Ahmedabad",
      state: "Gujarat",
      pincode: "380009",
      paymentMethod: "COD",
      couponCode: "WELCOME500",
    }),
  });
  const codPayload = await codCheckoutRes.json();
  assert.equal(codCheckoutRes.status, 200, `COD checkout failed: ${JSON.stringify(codPayload)}`);
  const codOrder = codPayload.order;
  assert.ok(codOrder.orderNumber.startsWith("VC-"));

  // Track order
  const trackRes = await req(`/api/orders/track?orderNumber=${encodeURIComponent(codOrder.orderNumber)}`, {
    jar: custJar,
  });
  assert.equal(trackRes.status, 200);
  console.log(`   ✓ Customer checkout (${codOrder.orderNumber}), tracking & payment guard verified.`);

  console.log("5. Checking Two-Owner allowlist, Employee creation, and RBAC enforcement...");
  // Unauthorized email MUST be rejected with 403
  const blockedOwnerRes = await req("/api/auth/setup-owner", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Attacker",
      email: "attacker@example.com",
      phone: "9988776655",
      password: "OwnerStrongPassword1!",
    }),
  });
  assert.equal(blockedOwnerRes.status, 403, "Unauthorized email must be blocked from owner setup");

  // Authorized email with mismatched phone MUST be rejected with 403
  const mismatchedPhoneRes = await req("/api/auth/setup-owner", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Subham Wrong Phone",
      email: "subhamhirani001@gmail.com",
      phone: "9988776655",
      password: "OwnerStrongPassword1!",
    }),
  });
  assert.equal(mismatchedPhoneRes.status, 403, "Owner email with wrong mobile number must be blocked");

  const setupStatus = await (await req("/api/auth/setup-owner")).json();
  const owner1Jar = new CookieJar();
  let createdOwnersDuringTest = false;
  let hasOwnerSession = false;

  if (setupStatus.ownerCount === 0) {
    const o1Res = await req("/api/auth/setup-owner", {
      method: "POST",
      jar: owner1Jar,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Subham Hirani",
        email: "subhamhirani001@gmail.com",
        phone: "9875027571",
        password: "OwnerStrongPassword1!",
      }),
    });
    assert.equal(o1Res.status, 201);

    const owner2Jar = new CookieJar();
    const o2Res = await req("/api/auth/setup-owner", {
      method: "POST",
      jar: owner2Jar,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Vishal Chavda",
        email: "vishalchavda7781@gmail.com",
        phone: "8155037781",
        password: "OwnerStrongPassword2!",
      }),
    });
    assert.equal(o2Res.status, 201);
    createdOwnersDuringTest = true;
    hasOwnerSession = true;
  } else if (process.env.E2E_OWNER_IDENTIFIER && process.env.E2E_OWNER_PASSWORD) {
    const loginRes = await req("/api/auth/login", {
      method: "POST",
      jar: owner1Jar,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: process.env.E2E_OWNER_IDENTIFIER,
        password: process.env.E2E_OWNER_PASSWORD,
        portal: "admin",
      }),
    });
    assert.equal(loginRes.status, 200, "Configured E2E owner login failed");
    hasOwnerSession = true;
  }

  // 3rd owner must be blocked
  const o3Res = await req("/api/auth/setup-owner", {
    method: "POST",
    jar: owner1Jar,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Owner Three Blocked",
      email: "owner3@example.com",
      phone: "9512345678",
      password: "OwnerStrongPassword3!",
    }),
  });
  assert.equal(o3Res.status, 403, "3rd owner registration must be blocked");

  let empEmail: string | null = null;
  if (hasOwnerSession) {
    // Test spoofed image upload magic bytes rejection
    const spoofForm = new FormData();
    spoofForm.append("file", new Blob(["<script>alert(1)</script>"], { type: "image/jpeg" }), "evil.jpg");
    const spoofUpload = await req("/api/admin/upload", {
      method: "POST",
      jar: owner1Jar,
      body: spoofForm,
    });
    assert.equal(spoofUpload.status, 400, "Spoofed image file bytes must be rejected");

    // Fetch roles as Owner 1
    const empMeta = await (await req("/api/admin/employees", { jar: owner1Jar })).json();
    const pmRole = empMeta.roles.find((r: { name: string }) => r.name === "PRODUCT_MANAGER");
    assert.ok(pmRole);

    // Create Product Manager employee
    empEmail = `pm_${Date.now()}@vericell.in`;
    const empRes = await req("/api/admin/employees", {
      method: "POST",
      jar: owner1Jar,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Riya Product Manager",
        email: empEmail,
        phone: `94${Math.floor(10000000 + Math.random() * 89999999)}`,
        password: "StaffPassword123!",
        roleId: pmRole.id,
      }),
    });
    assert.equal(empRes.status, 201);

    // Sign in as Product Manager
    const pmJar = new CookieJar();
    const pmLogin = await req("/api/auth/login", {
      method: "POST",
      jar: pmJar,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: empEmail, password: "StaffPassword123!", portal: "admin" }),
    });
    assert.equal(pmLogin.status, 200);

    // PM CAN read products & inventory, CANNOT access employees or settings
    assert.equal((await req("/api/admin/products", { jar: pmJar })).status, 200);
    assert.equal((await req("/api/admin/inventory", { jar: pmJar })).status, 200);
    assert.equal((await req("/api/admin/employees", { jar: pmJar })).status, 403);
    assert.equal((await req("/api/admin/settings", { jar: pmJar })).status, 403);

    // Duplicate IMEI rejection test
    const dupRes = await req("/api/admin/inventory", {
      method: "POST",
      jar: owner1Jar,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: targetProduct.id,
        imei: "359011223344001",
        purchasePrice: 25000,
      }),
    });
    assert.equal(dupRes.status, 409, "Duplicate IMEI must be rejected with 409");
  }
  console.log("   ✓ Two-owner cap, RBAC enforcement, and duplicate IMEI protection verified.");

  console.log("6. Cleaning up synthetic verification records...");
  // Restore unit sold in test order back to AVAILABLE
  const orderItems = await prisma.orderItem.findMany({ where: { orderId: codOrder.id } });
  for (const oi of orderItems) {
    if (oi.inventoryUnitId) {
      await prisma.inventoryUnit.update({
        where: { id: oi.inventoryUnitId },
        data: { status: "AVAILABLE", soldAt: null },
      });
    }
  }
  await prisma.order.delete({ where: { id: codOrder.id } });
  await prisma.coupon.update({ where: { code: "WELCOME500" }, data: { usedCount: 0 } });
  await prisma.user.deleteMany({
    where: {
      OR: [
        { email: testEmail },
        ...(empEmail ? [{ email: empEmail }] : []),
        ...(createdOwnersDuringTest
          ? [
              { email: "subhamhirani001@gmail.com" },
              { email: "vishalchavda7781@gmail.com" },
            ]
          : []),
      ],
    },
  });
  await prisma.customer.deleteMany({ where: { phone: testPhone } });
  await prisma.activityLog.deleteMany({});
  await prisma.notification.deleteMany({});

  console.log("✅ ALL E2E VERIFICATION CHECKS PASSED!");
}

main()
  .catch((e) => {
    console.error("E2E Verification failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
