import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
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

class SessionClient {
  cookie = "";

  async fetch(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    if (this.cookie) headers.set("cookie", this.cookie);
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      redirect: "manual",
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const m = setCookie.match(/ms_session=([^;]+)/);
      if (m) {
        this.cookie = m[1] ? `ms_session=${m[1]}` : "";
      }
    }
    return res;
  }

  async json(path: string, init: RequestInit = {}) {
    const res = await this.fetch(path, init);
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    return { res, data };
  }
}

async function main() {
  const admin1 = new SessionClient();
  const admin2 = new SessionClient();
  const seller = new SessionClient();
  const buyer = new SessionClient();

  // 1. Logins
  {
    const { res } = await admin1.json("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "subham7571", password: "Subham@83019", portal: "admin" }),
    });
    assert(res.status === 200, "Admin login (subham)");
  }
  {
    const { res } = await admin2.json("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "superadmin", password: "Admin@12345", portal: "admin" }),
    });
    assert(res.status === 200, "Super Admin login (superadmin)");
  }
  {
    const { res } = await seller.json("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "verma", password: "Shop@12345", portal: "user" }),
    });
    assert(res.status === 200, "Shop owner login (verma)");
  }
  {
    const { res } = await buyer.json("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "nair", password: "Shop@12345", portal: "user" }),
    });
    assert(res.status === 200, "Shop owner login (nair)");
  }

  // 2. Page access checks
  for (const path of ["/", "/mobiles", "/sell", "/account"]) {
    const res = await seller.fetch(path);
    assert(res.status === 200, `User page ${path} returns 200`);
  }
  for (const path of ["/admin", "/admin/users", "/admin/orders", "/admin/tracking", "/admin/listings"]) {
    const res = await admin1.fetch(path);
    assert(res.status === 200, `Admin page ${path} returns 200`);
  }

  // 3. Create & archive listing
  const brand = await prisma.brand.findFirst({ orderBy: { sortOrder: "asc" } });
  assert(Boolean(brand), "Brand exists in DB");

  const tempListing = await seller.json("/api/seller/listings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      brandId: brand!.id,
      title: "Smoke Test Temp Phone",
      modelName: "SMK-01",
      ram: "8GB",
      storage: "128GB",
      networkType: "5G",
      usageDuration: "4 months",
      hasBilling: true,
      price: 15000,
      condition: "EXCELLENT",
      description: "Temporary phone for smoke testing archive flow.",
      images: ["https://picsum.photos/seed/smoke-temp/800/800"],
    }),
  });
  assert(tempListing.res.status === 201, "Create temporary listing");
  const tempProductId = (tempListing.data.product as { id: string }).id;
  assert(
    (tempListing.data.product as { status: string }).status === "PENDING_VERIFICATION",
    "New listing starts as PENDING_VERIFICATION"
  );

  // Duplicate model number check
  const dupListing = await seller.json("/api/seller/listings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      brandId: brand!.id,
      title: "Duplicate Model Phone",
      modelName: "SMK-01",
      ram: "8GB",
      storage: "128GB",
      networkType: "4G",
      usageDuration: "2 months",
      hasBilling: false,
      price: 12000,
      condition: "GOOD",
      description: "Duplicate model number should be rejected.",
      images: ["https://picsum.photos/seed/smoke-dup/800/800"],
    }),
  });
  assert(dupListing.res.status === 409, "Duplicate modelNumber rejected with 409");

  const delTemp = await seller.json(`/api/seller/listings/${tempProductId}`, {
    method: "DELETE",
  });
  assert(delTemp.res.status === 200, "Archive own listing");

  // 4. Create listing, Admin verifies -> PUBLISHED, & place COD order
  const liveListing = await seller.json("/api/seller/listings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      brandId: brand!.id,
      title: "Smoke Test Order Phone",
      modelName: "SMK-02",
      ram: "12GB",
      storage: "256GB",
      networkType: "5G",
      usageDuration: "6 months",
      hasBilling: true,
      price: 25000,
      condition: "LIKE_NEW",
      description: "Smoke test phone for complete COD OTP order lifecycle.",
      images: ["https://picsum.photos/seed/smoke-order/800/800"],
    }),
  });
  assert(liveListing.res.status === 201, "Create listing for order");
  const liveProductId = (liveListing.data.product as { id: string }).id;

  const verifyListing = await admin1.json(`/api/admin/listings/${liveProductId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "PUBLISHED" }),
  });
  assert(verifyListing.res.status === 200, "Admin verifies and publishes listing");

  const sellerNotifs = await seller.json("/api/notifications");
  assert(
    sellerNotifs.res.status === 200 &&
      Array.isArray(sellerNotifs.data.notifications) &&
      (sellerNotifs.data.notifications as unknown[]).length > 0,
    "Seller receives notification on listing verification"
  );

  const orderRes = await buyer.json("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: liveProductId, phone: "9810001002" }),
  });
  assert(orderRes.res.status === 201, "Place COD order");
  const orderId = (orderRes.data.order as { id: string }).id;

  const createdOrder = await prisma.order.findUnique({ where: { id: orderId } });
  assert(
    createdOrder?.deliveryFee === 199 &&
      createdOrder?.platformFee === 250 &&
      createdOrder?.buyerTotal === 25449 &&
      createdOrder?.sellerPayout === 24750,
    "Order stores ₹199 delivery + ₹250 platform fee for buyer & ₹250 platform fee only for seller"
  );

  const reservedProd = await prisma.product.findUnique({ where: { id: liveProductId } });
  assert(reservedProd?.status === "RESERVED", "Product becomes RESERVED");

  // 5. Pickup OTP reveal (seller only)
  const buyerPickupOtp = await buyer.json(`/api/orders/${orderId}/otp?type=PICKUP`);
  assert(buyerPickupOtp.res.status === 403, "Buyer cannot reveal pickup OTP");

  const sellerPickupOtp = await seller.json(`/api/orders/${orderId}/otp?type=PICKUP`);
  assert(sellerPickupOtp.res.status === 200, "Seller reveals pickup OTP");
  const pickupOtp = sellerPickupOtp.data.otp as string;
  assert(/^\d{6}$/.test(pickupOtp), "Pickup OTP is 6 digits");

  // 6. Admin workflow: assign -> begin -> wrong OTP -> right OTP
  const assignRes = await admin1.json(`/api/admin/orders/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "assign_pickup", pickupPersonName: "Ramesh Runner" }),
  });
  assert(assignRes.res.status === 200, "Admin assign_pickup");

  const beginPickupRes = await admin1.json(`/api/admin/orders/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "begin_pickup_verification" }),
  });
  assert(beginPickupRes.res.status === 200, "Admin begin_pickup_verification");

  const wrongOtp = pickupOtp === "000000" ? "111111" : "000000";
  const wrongPickupRes = await admin1.json(`/api/admin/orders/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "verify_pickup", otp: wrongOtp }),
  });
  assert(wrongPickupRes.res.status === 400, "Wrong pickup OTP rejected");
  assert(wrongPickupRes.data.remainingAttempts === 4, "Remaining attempts decremented to 4");

  const rightPickupRes = await admin1.json(`/api/admin/orders/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "verify_pickup", otp: pickupOtp }),
  });
  assert(rightPickupRes.res.status === 200, "Correct pickup OTP accepted -> COLLECTED");

  const reusePickup = await seller.json(`/api/orders/${orderId}/otp?type=PICKUP`);
  assert(reusePickup.res.status === 409, "Verified pickup OTP cannot be revealed again");

  // 7. Handover OTP reveal (buyer only) -> complete
  const sellerHandoverOtp = await seller.json(`/api/orders/${orderId}/otp?type=HANDOVER`);
  assert(sellerHandoverOtp.res.status === 403, "Seller cannot reveal handover OTP");

  const buyerHandoverOtp = await buyer.json(`/api/orders/${orderId}/otp?type=HANDOVER`);
  assert(buyerHandoverOtp.res.status === 200, "Buyer reveals handover OTP");
  const handoverOtp = buyerHandoverOtp.data.otp as string;

  const beginHandoverRes = await admin1.json(`/api/admin/orders/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "begin_handover" }),
  });
  assert(beginHandoverRes.res.status === 200, "Admin begin_handover");

  const verifyHandoverRes = await admin1.json(`/api/admin/orders/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "verify_handover", otp: handoverOtp }),
  });
  assert(verifyHandoverRes.res.status === 200, "Correct handover OTP accepted -> COMPLETED");

  const soldProd = await prisma.product.findUnique({ where: { id: liveProductId } });
  assert(soldProd?.status === "SOLD", "Product becomes SOLD");

  const delSold = await seller.json(`/api/seller/listings/${liveProductId}`, {
    method: "DELETE",
  });
  assert(delSold.res.status === 409, "SOLD listing cannot be removed");

  // 8. Admin user creation (with Gmail, Google Maps, cashPin), renew, deactivate, reactivate
  const smokePhone = `99${Date.now().toString().slice(-8)}`;
  const createUserRes = await admin2.json("/api/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Smoke Owner",
      shopName: "Smoke Telecom",
      phone: smokePhone,
      email: `smoke_${Date.now()}@gmail.com`,
      googleMapsUrl: "https://maps.google.com/?q=12.9716,77.5946",
      address: "MG Road, Bengaluru",
      gstNumber: "29ABCDE1234F1Z5",
      idProof: "ABCDE1234F",
      cashAdminPhone: "9810000000",
      cashPin: "Admin@12345",
    }),
  });
  assert(createUserRes.res.status === 201, "Admin creates user with Gmail & Google Maps");
  const newUserId = (createUserRes.data.user as { id: string }).id;
  const uniqueUser = (createUserRes.data.user as { username: string }).username;
  assert(uniqueUser.startsWith("smoke_owner"), "Auto username matches owner_name format");
  const genPwd = createUserRes.data.generatedPassword as string;
  assert(Boolean(genPwd && genPwd.length >= 8), "One-time generatedPassword returned");

  const newUserClient = new SessionClient();
  const newLogin = await newUserClient.json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: uniqueUser, password: genPwd, portal: "user" }),
  });
  assert(newLogin.res.status === 200, "Newly created user logs in");

  const beforeSub = await prisma.subscription.findUnique({ where: { userId: newUserId } });
  const renewRes = await admin1.json(`/api/admin/users/${newUserId}/subscription`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "renew" }),
  });
  assert(renewRes.res.status === 200, "Admin renews subscription");
  const afterSub = await prisma.subscription.findUnique({ where: { userId: newUserId } });
  assert(
    Boolean(afterSub && beforeSub && afterSub.expiryDate > beforeSub.expiryDate),
    "Renew extends subscription expiryDate"
  );

  const deactRes = await admin1.json(`/api/admin/users/${newUserId}/subscription`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "deactivate" }),
  });
  assert(deactRes.res.status === 200, "Admin deactivates user");

  const invalidatedMe = await newUserClient.json("/api/orders");
  assert(invalidatedMe.res.status === 401, "Deactivate invalidates existing session");

  const reactRes = await admin1.json(`/api/admin/users/${newUserId}/subscription`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "activate" }),
  });
  assert(reactRes.res.status === 200, "Admin reactivates user");

  const relogin = await newUserClient.json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: uniqueUser, password: genPwd, portal: "user" }),
  });
  assert(relogin.res.status === 200, "Reactivated user can log in again");

  // 9. Delivery Partner Portal, RBAC, Two-Step OTP, and Admin Reports/Hierarchy
  const dpPhone1 = `97${Date.now().toString().slice(-8)}`;
  const dpPhone2 = `96${Date.now().toString().slice(-8)}`;
  const createDp1 = await admin2.json("/api/admin/delivery-partners", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Smoke Rider One",
      phone: dpPhone1,
      address: "Hub A, Delhi",
    }),
  });
  assert(createDp1.res.status === 201, "Admin creates delivery partner 1");
  const dp1User = createDp1.data.partner as { id: string; username: string };
  const dp1Pwd = createDp1.data.password as string;

  const createDp2 = await admin2.json("/api/admin/delivery-partners", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Smoke Rider Two",
      phone: dpPhone2,
      address: "Hub B, Delhi",
    }),
  });
  assert(createDp2.res.status === 201, "Admin creates delivery partner 2");
  const dp2User = createDp2.data.partner as { id: string; username: string };
  const dp2Pwd = createDp2.data.password as string;

  const dp1Client = new SessionClient();
  const dp1Login = await dp1Client.json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: dp1User.username, password: dp1Pwd, portal: "delivery" }),
  });
  assert(dp1Login.res.status === 200, "Delivery partner 1 logs into /delivery portal");

  const dpWrongPortal = await dp1Client.json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: dp1User.username, password: dp1Pwd, portal: "admin" }),
  });
  assert(dpWrongPortal.res.status === 403, "Delivery partner blocked from admin portal");

  const dp2Client = new SessionClient();
  const dp2Login = await dp2Client.json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: dp2User.username, password: dp2Pwd, portal: "delivery" }),
  });
  assert(dp2Login.res.status === 200, "Delivery partner 2 logs into /delivery portal");

  // Create & approve a second listing for delivery partner OTP verification
  const dpProdRes = await seller.json("/api/seller/listings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      brandId: brand!.id,
      title: "Smoke Delivery Phone 5G",
      modelName: `SMK-DEL-${Date.now().toString().slice(-4)}`,
      storage: "256GB",
      ram: "8GB",
      networkType: "5G",
      usageDuration: "6 months",
      hasBilling: true,
      condition: "LIKE_NEW",
      description: "Smoke delivery test phone",
      price: 18000,
      images: ["https://picsum.photos/seed/smoke-del/800/800"],
    }),
  });
  assert(dpProdRes.res.status === 201, "Seller creates phone for delivery flow");
  const dpProdId = (dpProdRes.data.product as { id: string }).id;

  const dpApproveRes = await admin1.json(`/api/admin/listings/${dpProdId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "PUBLISHED" }),
  });
  assert(dpApproveRes.res.status === 200, "Admin approves phone for delivery flow");

  const customerFeedRes = await buyer.fetch(`/?q=${encodeURIComponent("Smoke Delivery Phone")}`);
  assert(
    customerFeedRes.status === 200,
    `Customer View (/) responds 200 for approved listing [status=${customerFeedRes.status}]`
  );

  const dealerFeedRes = await buyer.fetch(`/mobiles?q=${encodeURIComponent("Smoke Delivery Phone")}`);
  assert(
    dealerFeedRes.status === 200,
    `Dealer Dashboard (/mobiles) responds 200 for approved listing [status=${dealerFeedRes.status}]`
  );

  const dpOrderRes = await buyer.json("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: dpProdId,
      buyerPhone: "9810001001",
    }),
  });
  assert(
    dpOrderRes.res.status === 201,
    `Buyer places order for delivery flow [status=${dpOrderRes.res.status}, err=${JSON.stringify(dpOrderRes.data)}]`
  );
  const dpOrderId = (dpOrderRes.data.order as { id: string }).id;

  const dpAssignRes = await admin1.json(`/api/admin/orders/${dpOrderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "assign_pickup", deliveryPartnerId: dp1User.id }),
  });
  assert(dpAssignRes.res.status === 200, "Admin assigns delivery partner 1 to order");

  const dpPickupOtpRes = await seller.json(`/api/orders/${dpOrderId}/otp?type=PICKUP`);
  assert(dpPickupOtpRes.res.status === 200, "Seller reveals pickup OTP for delivery partner");
  const dpPickupOtp = dpPickupOtpRes.data.otp as string;

  const dp2BlockedRes = await dp2Client.json(`/api/delivery/orders/${dpOrderId}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step: "PICKUP", otp: dpPickupOtp }),
  });
  assert(dp2BlockedRes.res.status === 403, "Unassigned delivery partner blocked (403)");

  const dp1Accept = await dp1Client.json(`/api/delivery/orders/${dpOrderId}/accept`, {
    method: "POST",
  });
  assert(dp1Accept.res.status === 200, "Assigned delivery partner accepts & confirms pickup -> PICKUP_VERIFICATION_PENDING");

  const dp1PickupVerify = await dp1Client.json(`/api/delivery/orders/${dpOrderId}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step: "PICKUP", otp: dpPickupOtp }),
  });
  assert(dp1PickupVerify.res.status === 200, "Assigned delivery partner verifies PICKUP OTP -> COLLECTED");

  const dpHandoverOtpRes = await buyer.json(`/api/orders/${dpOrderId}/otp?type=HANDOVER`);
  assert(dpHandoverOtpRes.res.status === 200, "Buyer reveals handover OTP for delivery partner");
  const dpHandoverOtp = dpHandoverOtpRes.data.otp as string;

  const dp1HandoverVerify = await dp1Client.json(`/api/delivery/orders/${dpOrderId}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step: "HANDOVER", otp: dpHandoverOtp }),
  });
  assert(dp1HandoverVerify.res.status === 200, "Assigned delivery partner verifies HANDOVER OTP -> COMPLETED");

  const admin2SuperAdminsBlocked = await admin2.json("/api/admin/super-admins");
  assert(admin2SuperAdminsBlocked.res.status === 403, "Admin (SUPER_ADMIN) cannot access Super Admin management");

  const admin1SuperAdmins = await admin1.json("/api/admin/super-admins");
  assert(
    admin1SuperAdmins.res.status === 200 &&
      Array.isArray(admin1SuperAdmins.data.owners) &&
      Array.isArray(admin1SuperAdmins.data.admins),
    "Super Admin (OWNER) can list Super Admins and Admins with password field"
  );

  const harishClient = new SessionClient();
  const harishLogin = await harishClient.json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "harish", password: "Harish@5657", portal: "admin" }),
  });
  assert(harishLogin.res.status === 200, "Admin harish (Harish@5657) logs into admin portal");

  const harishReports = await harishClient.fetch("/admin/reports");
  const harishReportsHtml = await harishReports.text();
  assert(
    harishReports.status === 200 && !harishReportsHtml.includes("Super Admin"),
    "Admin harish /admin/reports hides 'Super Admin' label"
  );

  const admin2UsersList = await admin2.json("/api/admin/users");
  const createdShopRow = Array.isArray(admin2UsersList.data.users)
    ? (admin2UsersList.data.users as { id: string; password?: string | null }[]).find((u) => u.id === newUserId)
    : null;
  assert(
    admin2UsersList.res.status === 200 && createdShopRow?.password === genPwd,
    "Admin /api/admin/users returns decrypted Shop Owner password"
  );

  const admin1Reports = await admin1.fetch("/admin/reports");
  assert(admin1Reports.status === 200, "Super Admin can access /admin/reports");
  const admin2Reports = await admin2.fetch("/admin/reports");
  assert(admin2Reports.status === 200, "Admin can access /admin/reports");
  const admin2DeliveryPage = await admin2.fetch("/admin/delivery");
  assert(admin2DeliveryPage.status === 200, "Admin can access /admin/delivery");

  const admin2DeliveryDetail = await admin2.fetch(`/admin/delivery/${dp1User.id}`);
  assert(admin2DeliveryDetail.status === 200, "Admin can access /admin/delivery/[id]");

  const shopLocRes = await newUserClient.json("/api/account/location", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      address: "Updated Shop 12, Karol Bagh, New Delhi",
      googleMapsUrl: "https://www.google.com/maps/dir/?api=1&destination=28.6517,77.1909",
      latitude: 28.6517,
      longitude: 77.1909,
    }),
  });
  assert(shopLocRes.res.status === 200, "Shop owner can update shop address & location");

  const adminLocRes = await admin2.json(`/api/admin/users/${newUserId}/location`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      address: "Admin Verified Shop 12, Karol Bagh, New Delhi",
      googleMapsUrl: "https://www.google.com/maps/dir/?api=1&destination=28.6518,77.191",
      latitude: 28.6518,
      longitude: 77.191,
    }),
  });
  assert(adminLocRes.res.status === 200, "Admin can update shop owner address & location");

  const geoIpRes = await seller.json("/api/geocode?mode=ip");
  assert(geoIpRes.res.status === 200 && typeof geoIpRes.data.lat === "number", "/api/geocode?mode=ip returns coordinates");

  const geoRevRes = await seller.json("/api/geocode?lat=28.6139&lng=77.2090");
  assert(geoRevRes.res.status === 200 && Boolean(geoRevRes.data.label), "/api/geocode reverse returns address label");

  const pinSetupRes = await newUserClient.json("/api/auth/portal-pin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "setup", pin: "5678" }),
  });
  const pinStored = await prisma.user.findUnique({ where: { id: newUserId }, select: { portalPinEnc: true } });
  assert(pinSetupRes.res.status === 200 && Boolean(pinStored?.portalPinEnc), "Portal PIN setup stores portalPinEnc for Admin view");

  const healthRes = await admin1.json("/api/health");
  assert(healthRes.res.status === 200, "/api/health returns 200");

  const cronUnauth = await admin1.fetch("/api/cron/subscriptions", { method: "POST" });
  assert(cronUnauth.status === 401, "/api/cron/subscriptions rejects missing CRON_SECRET");

  const cronAuth = await admin1.fetch("/api/cron/subscriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CRON_SECRET || "8f55691e119535fad34c9385545237da6d465cb130c9d72ba95f2b46846c57b5"}`,
    },
  });
  assert(cronAuth.status === 200, "/api/cron/subscriptions succeeds with CRON_SECRET");

  // Cleanup smoke test records
  await prisma.order.deleteMany({ where: { id: { in: [orderId, dpOrderId] } } });
  await prisma.product.deleteMany({ where: { id: { in: [tempProductId, liveProductId, dpProdId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [newUserId, dp1User.id, dp2User.id] } } });

  console.log(`\nSmoke summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main()
  .catch((err) => {
    console.error("Smoke test error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
