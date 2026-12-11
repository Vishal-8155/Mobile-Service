import { test } from './fixtures/auth.fixture';
import { expect } from '@playwright/test';
import { MarketplacePage } from './pages/MarketplacePage';
import { generateTestData, validateIMEI } from './utils/test-helpers';

test.describe.configure({ retries: 1 });

test.describe('Marketplace Portal - Customer Display Mode', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ page }) => {
    marketplace = new MarketplacePage(page);
  });

  test('should load display root without authentication', async () => {
    await marketplace.helpers.waitForPageLoad('/');
    await expect(marketplace.displayRoot).toBeVisible();
    await marketplace.assertDisplayModeNoPrices();
  });

  test('should not show wholesale prices in display mode', async () => {
    await marketplace.helpers.waitForPageLoad('/');
    await marketplace.assertNoWholesalePricesInDisplay();
  });

  test('should redirect unauthenticated /mobiles to login', async () => {
    await marketplace.helpers.waitForPageLoad('/mobiles');
    await expect(marketplace.page).toHaveURL(/\/login/);
  });

  test('should redirect unauthenticated /sell to login', async () => {
    await marketplace.helpers.waitForPageLoad('/sell');
    await expect(marketplace.page).toHaveURL(/\/login/);
  });

  test('should redirect unauthenticated /orders to login', async () => {
    await marketplace.helpers.waitForPageLoad('/orders');
    await expect(marketplace.page).toHaveURL(/\/login/);
  });

  test('should show product cards on /mobiles after login', async ({ dealerPage }) => {
    const mp = new MarketplacePage(dealerPage);
    await mp.login('verma', 'Shop@12345');
    await mp.gotoMobiles();
    await mp.assertOnMobilesPage();
  });
});

test.describe('Marketplace Portal - Dealer Authentication', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ page }) => {
    marketplace = new MarketplacePage(page);
  });

  test('should login with phone/password', async () => {
    await marketplace.gotoLogin();
    await marketplace.login('verma', 'Shop@12345');
    await expect(marketplace.page).not.toHaveURL(/\/login/);
  });

  test('should login with OTP flow', async () => {
    await marketplace.gotoLogin();
    await marketplace.requestOTP('9810001001');
    // In real test, would fetch OTP from test database or use known test OTP
    // await marketplace.verifyOTP('123456');
    // For now, skip OTP verification as it requires backend integration
    test.skip('OTP flow requires backend SMS integration');
  });

  test('should fail login with wrong password', async () => {
    await marketplace.gotoLogin();
    await marketplace.identifierInput.fill('verma');
    await marketplace.passwordInput.fill('WrongPassword');
    await marketplace.loginButton.click();
    await expect(marketplace.page.locator('text=/Invalid|Incorrect|Failed/i')).toBeVisible({ timeout: 5000 });
  });

  test('should enforce Portal PIN for dealer features', async ({ dealerPage }) => {
    const mp = new MarketplacePage(dealerPage);
    await mp.login('verma', 'Shop@12345');
    await mp.navigateToSell();
    // Should either be on /sell (PIN already set) or PIN setup page
    await expect(mp.page).toHaveURL(/\/sell/);
  });
});

test.describe('Marketplace Portal - Dealer Portal PIN', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ dealerPage }) => {
    marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');
  });

  test('should setup Portal PIN on first access to /sell', async () => {
    await marketplace.navigateToSell();
    const pinSetupVisible = await marketplace.helpers.exists('input[name="pin"], input[placeholder*="PIN" i]');
    if (pinSetupVisible) {
      await marketplace.setupPortalPin('1234');
      await marketplace.assertOnSellPage();
    }
  });

  test('should verify existing Portal PIN', async () => {
    await marketplace.navigateToSell();
    const pinVerifyVisible = await marketplace.helpers.exists('input[name="pin"], input[placeholder*="PIN" i]');
    if (pinVerifyVisible) {
      await marketplace.verifyPortalPin('1234');
      await marketplace.assertOnSellPage();
    }
  });

  test('should reject wrong Portal PIN', async () => {
    await marketplace.navigateToSell();
    const pinVerifyVisible = await marketplace.helpers.exists('input[name="pin"], input[placeholder*="PIN" i]');
    if (pinVerifyVisible) {
      await marketplace.pinInput.fill('9999');
      await marketplace.pinVerifyButton.click();
      await expect(marketplace.page.locator('text=/Invalid|Incorrect|Failed/i')).toBeVisible({ timeout: 5000 });
    }
  });

  test('should lock after 5 failed PIN attempts', async () => {
    await marketplace.navigateToSell();
    const pinVerifyVisible = await marketplace.helpers.exists('input[name="pin"], input[placeholder*="PIN" i]');
    if (pinVerifyVisible) {
      for (let i = 0; i < 5; i++) {
        await marketplace.pinInput.fill('9999');
        await marketplace.pinVerifyButton.click();
        await marketplace.page.waitForTimeout(500);
      }
      await expect(marketplace.page.locator('text=/locked|blocked|attempts exceeded/i')).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('Marketplace Portal - Sell Phone Flow', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ dealerPage }) => {
    marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');
    await marketplace.navigateToSell();
    const pinVisible = await marketplace.helpers.exists('input[name="pin"], input[placeholder*="PIN" i]');
    if (pinVisible) {
      await marketplace.verifyPortalPin('1234');
    }
    await marketplace.assertOnSellPage();
  });

  test('should show all required fields in sell form', async () => {
    await expect(marketplace.brandSelect).toBeVisible();
    await expect(marketplace.modelSelect).toBeVisible();
    await expect(marketplace.titleInput).toBeVisible();
    await expect(marketplace.ramSelect).toBeVisible();
    await expect(marketplace.storageSelect).toBeVisible();
    await expect(marketplace.conditionSelect).toBeVisible();
    await expect(marketplace.priceInput).toBeVisible();
    await expect(marketplace.imeiInput).toBeVisible();
    await expect(marketplace.descriptionTextarea).toBeVisible();
  });

  test('should validate 15-digit IMEI field', async () => {
    await marketplace.assertIMEIFieldPresent();

    // Test invalid IMEI (too short)
    await marketplace.imeiInput.fill('12345');
    await marketplace.priceInput.click(); // blur
    await expect(marketplace.page.locator('text=/15.digit|invalid IMEI/i')).toBeVisible({ timeout: 3000 });

    // Test valid IMEI format
    const validImei = generateTestData().imei;
    expect(validateIMEI(validImei)).toBe(true);
    await marketplace.imeiInput.fill(validImei);
  });

  test('should populate model options after brand selection', async () => {
    await marketplace.brandSelect.selectOption({ label: 'Apple' });
    await marketplace.page.waitForTimeout(500);
    const options = await marketplace.modelSelect.locator('option').allTextContents();
    expect(options.length).toBeGreaterThan(1);
    expect(options.some(o => o.includes('iPhone'))).toBe(true);
  });

  test('should complete full sell form submission', async () => {
    const testData = {
      brand: 'Apple',
      model: 'iPhone 11',
      title: 'Apple iPhone 11 - 128GB - Product Red',
      ram: '4GB',
      storage: '128GB',
      condition: 'EXCELLENT',
      price: 18800,
      imei: generateTestData().imei,
      hasBilling: false,
      description: 'Test listing from E2E - Original display, Face ID working, 88% battery health, comes with box.',
    };

    await marketplace.fillSellForm(testData);
    await marketplace.submitSellForm();

    // Should redirect to /mobiles or show success
    await expect(marketplace.page.locator('text=/listed|success|created/i')).toBeVisible({ timeout: 10000 });
  });

  test('should handle image upload', async () => {
    // Create a test image file
    const testImagePath = 'tests/e2e/fixtures/test-phone.jpg';
    await marketplace.uploadImages([testImagePath]);
    await expect(marketplace.imagePreview).toBeVisible({ timeout: 10000 });
  });

  test('should show billing fields when hasBilling is checked', async () => {
    await marketplace.hasBillingCheckbox.check();
    await expect(marketplace.billNumberInput).toBeVisible();
    await marketplace.hasBillingCheckbox.uncheck();
    await expect(marketplace.billNumberInput).not.toBeVisible();
  });
});

test.describe('Marketplace Portal - Shop Location', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ dealerPage }) => {
    marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');
  });

  test('should set shop location on map', async () => {
    await marketplace.setShopLocation('Karol Bagh, New Delhi');
    await expect(marketplace.page.locator('text=/saved|updated|location set/i')).toBeVisible({ timeout: 10000 });
  });

  test('should show map on /mobiles', async () => {
    await marketplace.gotoMobiles();
    await expect(marketplace.mapContainer).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Marketplace Portal - Orders Management', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ dealerPage }) => {
    marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');
    await marketplace.navigateToSell();
    const pinVisible = await marketplace.helpers.exists('input[name="pin"], input[placeholder*="PIN" i]');
    if (pinVisible) await marketplace.verifyPortalPin('1234');
  });

  test('should view orders list', async () => {
    await marketplace.gotoOrders();
    await marketplace.assertOnOrdersPage();
  });

  test('should show order details', async () => {
    await marketplace.gotoOrders();
    const orderLink = marketplace.page.locator('a[href*="/orders/"], button:has-text("View")').first();
    if (await orderLink.isVisible({ timeout: 3000 })) {
      await orderLink.click();
      await expect(marketplace.page).toHaveURL(/\/orders\/[a-z0-9]+/);
    }
  });

  test('should request cancellation for eligible order', async () => {
    await marketplace.gotoOrders();
    const cancelButton = marketplace.page.locator('button:has-text("Request Cancellation")').first();
    if (await cancelButton.isVisible({ timeout: 3000 })) {
      await cancelButton.click();
      await marketplace.page.locator('textarea[name="reason"]').fill('Customer changed mind');
      await marketplace.page.locator('button:has-text("Confirm")').click();
      await marketplace.helpers.waitForToast(/cancellation requested/i);
    }
  });
});

test.describe('Marketplace Portal - Account & Rewards', () => {
  let marketplace: MarketplacePage;

  test.beforeEach(async ({ dealerPage }) => {
    marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');
  });

  test('should show account details', async () => {
    await marketplace.gotoAccount();
    await marketplace.assertOnAccountPage();
    await expect(marketplace.page.locator('text=/Verma Mobile Hub/i')).toBeVisible();
  });

  test('should show rewards progress', async () => {
    await marketplace.gotoRewards();
    await marketplace.assertOnRewardsPage();
    await expect(marketplace.page.locator('text=/Business Tablet|rewards|progress/i')).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Marketplace Portal - Accessibility & Security', () => {
  test('should have proper security headers', async ({ page }) => {
    const response = await page.goto('/login');
    // Use page.expect from Playwright test
    expect(response?.headers()['x-frame-options']).toBe('DENY');
    expect(response?.headers()['x-content-type-options']).toBe('nosniff');
    expect(response?.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });

  test('should have proper CSP', async ({ page }) => {
    const response = await page.goto('/');
    const csp = response?.headers()['content-security-policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src");
  });

  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/login');
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="identifier"], input[type="text"]').first()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="password"], input[type="password"]').first()).toBeFocused();
  });

  test('should have proper ARIA labels on forms', async ({ page }) => {
    await page.goto('/login');
    const identifier = page.locator('input[name="identifier"], input[type="text"]').first();
    const password = page.locator('input[name="password"], input[type="password"]').first();
    await expect(identifier).toHaveAttribute('aria-label');
    await expect(password).toHaveAttribute('aria-label');
  });
});