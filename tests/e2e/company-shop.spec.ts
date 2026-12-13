import { test, expect, type APIResponse, type Page } from "@playwright/test";
import { generateValidIMEI } from "./utils/test-helpers";
import { TEST_USERS } from "./fixtures/auth.fixture";

async function copyCookie(page: Page, res: APIResponse, cookieName: string) {
  const setCookie = res.headers()["set-cookie"] || "";
  const match = setCookie.match(new RegExp(`${cookieName}=([^;]+)`));
  if (!match) {
    throw new Error(`Missing cookie ${cookieName} in response`);
  }
  await page.context().addCookies([
    {
      name: cookieName,
      value: match[1],
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    },
  ]);
}

test.describe("Company Shop Portal E2E", () => {
  test("Full lifecycle: Company Shop lists -> Dealer buys -> Admin assigns -> Company Shop reveals Pickup OTP -> Rider picks up & delivers", async ({
    browser,
  }) => {
    const shopContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dealerContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const riderContext = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const shopPage = await shopContext.newPage();
    const dealerPage = await dealerContext.newPage();
    const adminPage = await adminContext.newPage();
    const riderPage = await riderContext.newPage();

    try {
      // 1. Role enforcement: dealer cannot sign into Company Shop
      const deniedRes = await dealerPage.request.post("/api/auth/login", {
        data: {
          username: TEST_USERS.dealer.username,
          password: TEST_USERS.dealer.password,
          portal: "shop",
          turnstileToken: "test-token",
        },
      });
      expect(deniedRes.status()).toBe(403);

      // 2. Authenticate all 4 portals
      const [shopLogin, dealerLogin, adminLogin, riderLogin] = await Promise.all([
        shopPage.request.post("/api/auth/login", {
          data: {
            username: TEST_USERS.admin.username,
            password: TEST_USERS.admin.password,
            portal: "shop",
            turnstileToken: "test-token",
          },
        }),
        dealerPage.request.post("/api/auth/login", {
          data: {
            username: TEST_USERS.dealer.username,
            password: TEST_USERS.dealer.password,
            portal: "user",
            turnstileToken: "test-token",
          },
        }),
        adminPage.request.post("/api/auth/login", {
          data: {
            username: TEST_USERS.admin.username,
            password: TEST_USERS.admin.password,
            portal: "admin",
            turnstileToken: "test-token",
          },
        }),
        riderPage.request.post("/api/auth/login", {
          data: {
            username: TEST_USERS.rider.username,
            password: TEST_USERS.rider.password,
            portal: "delivery",
            turnstileToken: "test-token",
          },
        }),
      ]);

      expect(shopLogin.ok()).toBeTruthy();
      expect(dealerLogin.ok()).toBeTruthy();
      expect(adminLogin.ok()).toBeTruthy();
      expect(riderLogin.ok()).toBeTruthy();

      await Promise.all([
        copyCookie(shopPage, shopLogin, "ms_shop_session"),
        copyCookie(dealerPage, dealerLogin, "ms_session"),
        copyCookie(adminPage, adminLogin, "ms_admin_session"),
        copyCookie(riderPage, riderLogin, "ms_delivery_session"),
      ]);

      // Unlock dealer portal PIN
      const unlockRes = await dealerPage.request.post("/api/auth/portal-pin", {
        data: { action: "verify", pin: TEST_USERS.dealer.pin },
      });
      expect(unlockRes.ok()).toBeTruthy();
      await copyCookie(dealerPage, unlockRes, "trade_dealer_unlocked");

      // 3. Visit /shop/profile and configure Company Shop pickup details
      await shopPage.goto("/shop/profile");
      await expect(
        shopPage.getByRole("heading", { name: "Company Shop Pickup Profile" })
      ).toBeVisible();

      const profileRes = await shopPage.request.patch("/api/shop/profile", {
        data: {
          shopName: "TRADe Company Store",
          phone: "9876501234",
          address: "CG Road Hub, Navrangpura, Ahmedabad 380009",
          googleMapsUrl: "https://maps.google.com/?q=23.0300,72.5600",
          latitude: 23.03,
          longitude: 72.56,
        },
      });
      expect(profileRes.ok()).toBeTruthy();

      // 4. Open /shop/listings/new to get a real brandId and create a Company Shop mobile listing
      await shopPage.goto("/shop/listings/new");
      await expect(
        shopPage.getByRole("heading", { name: "Add Mobile to Company Shop" })
      ).toBeVisible();
      const brandId = await shopPage.locator("select").first().inputValue();

      const base14 = `35${String(Date.now()).slice(-12)}`;
      let luhnSum = 0;
      for (let i = 0; i < 14; i++) {
        let d = Number(base14[i]);
        if (i % 2 === 1) {
          d *= 2;
          if (d > 9) d -= 9;
        }
        luhnSum += d;
      }
      const imei = `${base14}${(10 - (luhnSum % 10)) % 10}`;
      const createRes = await shopPage.request.post("/api/shop/listings", {
        data: {
          brandId,
          title: `Company QA iPhone 14 ${imei.slice(-4)}`,
          modelName: `A2649-CS-${imei.slice(-6)}`,
          ram: "6GB",
          storage: "128GB",
          networkType: "5G",
          usageDuration: "3 months",
          hasBilling: false,
          price: 32000,
          condition: "EXCELLENT",
          description: "Company Store verified QA smartphone with clean display and battery.",
          specifications: "128GB, 6GB RAM, 5G",
          images: ["https://storage.example.invalid/company-phone.jpg"],
          videos: [],
          imei,
        },
      });
      if (createRes.status() !== 201) {
        throw new Error(`POST /api/shop/listings failed (${createRes.status()}): ${await createRes.text()}`);
      }
      const createdJson = await createRes.json();
      const productId = createdJson.product.id as string;
      const productTitle = createdJson.product.title as string;

      await shopPage.goto("/shop/listings");
      await expect(shopPage.getByText(productTitle).first()).toBeVisible();

      // 5. Marketplace Dealer sees listing & places COD order on the Company Shop phone
      await dealerPage.goto("/mobiles");
      await expect(dealerPage.getByText(productTitle)).toBeVisible();

      const orderRes = await dealerPage.request.post("/api/orders", {
        data: {
          productId,
          portalPin: TEST_USERS.dealer.pin,
          buyerPhone: "9876543210",
          notes: "Company Shop E2E test order",
        },
      });
      expect(orderRes.status()).toBe(201);
      const orderJson = await orderRes.json();
      const orderId = orderJson.order.id as string;

      // 6. Admin assigns Delivery Partner to the order
      const ridersRes = await adminPage.request.get("/api/admin/delivery-partners");
      expect(ridersRes.ok()).toBeTruthy();
      const ridersJson = await ridersRes.json();
      const rider = (ridersJson.partners || ridersJson.deliveryPartners || []).find(
        (r: { username?: string }) => r.username === TEST_USERS.rider.username
      );
      expect(rider).toBeTruthy();

      const assignRes = await adminPage.request.post(`/api/admin/orders/${orderId}`, {
        data: { action: "assign_pickup", deliveryPartnerId: rider.id },
      });
      if (!assignRes.ok()) {
        throw new Error(`POST /api/admin/orders/${orderId} failed (${assignRes.status()}): ${await assignRes.text()}`);
      }

      // 7. Company Shop opens /shop and sees the 6-digit Seller Pickup OTP
      await shopPage.goto("/shop");
      await expect(shopPage.getByText(productTitle).first()).toBeVisible();
      const otpLocator = shopPage.getByTestId(`shop-pickup-otp-${orderId}`);
      await expect(otpLocator).toBeVisible();
      const uiPickupOtp = (await otpLocator.textContent())?.trim();
      expect(uiPickupOtp).toMatch(/^\d{6}$/);

      const apiOtpRes = await shopPage.request.get(`/api/shop/orders/${orderId}/otp`);
      expect(apiOtpRes.ok()).toBeTruthy();
      const apiOtpJson = await apiOtpRes.json();
      expect(apiOtpJson.otp).toBe(uiPickupOtp);

      // 8. Delivery Partner sees Company Shop pickup address & verifies Pickup OTP
      await riderPage.goto(`/delivery/orders/${orderId}`);
      await expect(riderPage.getByText("TRADe Company Store").first()).toBeVisible();
      await expect(riderPage.getByText("CG Road Hub, Navrangpura, Ahmedabad 380009")).toBeVisible();

      const acceptRes = await riderPage.request.post(
        `/api/delivery/orders/${orderId}/accept`,
        { data: {} }
      );
      expect(acceptRes.ok()).toBeTruthy();

      const pickupVerifyRes = await riderPage.request.post(
        `/api/delivery/orders/${orderId}/verify`,
        {
          data: {
            step: "PICKUP",
            otp: uiPickupOtp,
          },
        }
      );
      expect(pickupVerifyRes.ok()).toBeTruthy();

      // 9. Buyer reveals Handover OTP and Delivery Partner completes handover
      const handoverOtpRes = await dealerPage.request.get(
        `/api/orders/${orderId}/otp?type=HANDOVER`
      );
      expect(handoverOtpRes.ok()).toBeTruthy();
      const handoverOtpJson = await handoverOtpRes.json();
      expect(handoverOtpJson.otp).toMatch(/^\d{6}$/);

      const handoverVerifyRes = await riderPage.request.post(
        `/api/delivery/orders/${orderId}/verify`,
        {
          data: {
            step: "HANDOVER",
            otp: handoverOtpJson.otp,
          },
        }
      );
      expect(handoverVerifyRes.ok()).toBeTruthy();
      const finalJson = await handoverVerifyRes.json();
      expect(finalJson.order.status).toBe("COMPLETED");

      // 10. Company Shop dashboard now shows order as COMPLETED
      await shopPage.goto(`/shop/orders/${orderId}`);
      await expect(shopPage.getByText("COMPLETED")).toBeVisible();
    } finally {
      await shopContext.close();
      await dealerContext.close();
      await adminContext.close();
      await riderContext.close();
    }
  });
});
