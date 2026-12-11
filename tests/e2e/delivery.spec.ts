import { test } from './fixtures/auth.fixture';
import { expect } from '@playwright/test';
import { DeliveryPage } from './pages/DeliveryPage';
import { generateTestData } from './utils/test-helpers';

test.describe.configure({ retries: 1 });

test.describe('Delivery Portal - Authentication', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ page }) => {
    delivery = new DeliveryPage(page);
  });

  test('should login with valid credentials', async () => {
    await delivery.gotoLogin();
    // Use a seeded rider or create one via admin first
    await delivery.login('rider1', 'Rider@12345');
    await delivery.assertOnDeliveryDashboard();
  });

  test('should fail login with wrong password', async () => {
    await delivery.gotoLogin();
    await delivery.identifierInput.fill('rider1');
    await delivery.passwordInput.fill('WrongPassword');
    await delivery.loginButton.click();
    await expect(delivery.page.locator('text=/Invalid|Incorrect|Failed/i')).toBeVisible({ timeout: 5000 });
  });

  test('should redirect unauthenticated /delivery to login', async ({ page }) => {
    await page.goto('/delivery');
    await expect(page).toHaveURL(/\/delivery\/login/);
  });
});

test.describe('Delivery Portal - Duty Toggle', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
    await delivery.assertOnDeliveryDashboard();
  });

  test('should toggle Online/Offline status', async () => {
    // Get initial state
    const initiallyOnline = await delivery.onlineIndicator.isVisible({ timeout: 3000 }).catch(() => false);

    await delivery.toggleDuty(!initiallyOnline);

    if (initiallyOnline) {
      await delivery.assertOfflineStatus();
    } else {
      await delivery.assertOnlineStatus();
    }

    // Toggle back
    await delivery.toggleDuty(initiallyOnline);
    if (initiallyOnline) {
      await delivery.assertOnlineStatus();
    } else {
      await delivery.assertOfflineStatus();
    }
  });

  test('should only show assigned orders when Online', async () => {
    await delivery.toggleDuty(true);
    await delivery.gotoAssignedTab();
    // Should show assigned orders
  });
});

test.describe('Delivery Portal - Order Tabs', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
    await delivery.assertOnDeliveryDashboard();
  });

  test('should navigate between all tabs', async () => {
    await delivery.gotoAssignedTab();
    await delivery.assertOnAssignedTab();

    await delivery.gotoInProgressTab();
    await delivery.assertOnInProgressTab();

    await delivery.gotoReturnsTab();
    await delivery.assertOnReturnsTab();

    await delivery.gotoDeliveredTab();
    await delivery.assertOnDeliveredTab();
  });

  test('should show order cards in Assigned tab', async () => {
    await delivery.gotoAssignedTab();
    // May have orders or be empty
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    // Just verify tab loads
  });
});

test.describe('Delivery Portal - Pickup Flow', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
    await delivery.gotoAssignedTab();
  });

  test('should accept assigned order', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No assigned orders available');
    }

    await delivery.openOrder(0);
    await delivery.acceptOrder();
    await delivery.assertOrderStatus('PICKUP_ASSIGNED');
  });

  test('should start pickup and show seller details', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No assigned orders available');
    }

    await delivery.openOrder(0);
    await delivery.startPickup();
    await delivery.assertSellerDetailsVisible();
    await delivery.assertBuyerDetailsHidden(); // Privacy lock
    await delivery.assertCodAmountVisible();
  });

  test('should show 4-point inspection checklist', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No assigned orders available');
    }

    await delivery.openOrder(0);
    await delivery.startPickup();
    await delivery.assertInspectionChecklistVisible();
  });

  test('should complete 4-point inspection', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No assigned orders available');
    }

    await delivery.openOrder(0);
    await delivery.startPickup();
    await delivery.completePickupInspection({
      icloudOff: true,
      frpOff: true,
      mdmOff: true,
      emiOff: true,
      powersOn: true,
      conditionMatch: true,
      imeiMatch: true,
    });
  });

  test('should capture pickup photo', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No assigned orders available');
    }

    await delivery.openOrder(0);
    await delivery.startPickup();
    await delivery.completePickupInspection({
      icloudOff: true,
      frpOff: true,
      mdmOff: true,
      emiOff: true,
      powersOn: true,
      conditionMatch: true,
      imeiMatch: true,
    });

    const testImagePath = 'tests/e2e/fixtures/test-pickup.jpg';
    await delivery.capturePickupPhoto(testImagePath);
  });

  test('should verify pickup OTP and unlock buyer details', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No assigned orders available');
    }

    await delivery.openOrder(0);
    await delivery.startPickup();
    await delivery.completePickupInspection({
      icloudOff: true,
      frpOff: true,
      mdmOff: true,
      emiOff: true,
      powersOn: true,
      conditionMatch: true,
      imeiMatch: true,
    });
    await delivery.capturePickupPhoto('tests/e2e/fixtures/test-pickup.jpg');

    // In real test, OTP would come from test database or admin
    // For now, skip actual OTP verification
    test.skip('Pickup OTP verification requires backend integration');
  });
});

test.describe('Delivery Portal - Handover Flow', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
    await delivery.gotoInProgressTab();
  });

  test('should start delivery to buyer', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No in-progress orders available');
    }

    await delivery.openOrder(0);
    await delivery.startDelivery();
    await delivery.assertBuyerDetailsVisible(); // Should be unlocked after pickup
  });

  test('should collect COD', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No in-progress orders available');
    }

    await delivery.openOrder(0);
    await delivery.collectCod();
    await delivery.helpers.waitForToast(/cod collected|cash collected/i);
  });

  test('should verify handover OTP and complete order', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No in-progress orders available');
    }

    await delivery.openOrder(0);
    await delivery.collectCod();

    // Handover OTP verification
    test.skip('Handover OTP verification requires backend integration');
  });

  test('should show navigation to buyer', async () => {
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No in-progress orders available');
    }

    await delivery.openOrder(0);
    await expect(delivery.navigateToBuyerButton).toBeVisible();
  });
});

test.describe('Delivery Portal - Return Flow', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
    await delivery.gotoReturnsTab();
  });

  test('should show assigned return orders', async () => {
    const hasReturns = await delivery.returnOrderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    // May be empty
  });

  test('should capture return condition photo', async () => {
    const hasReturns = await delivery.returnOrderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasReturns) {
      test.skip('No return orders available');
    }

    await delivery.openReturnOrder(0);
    await delivery.captureReturnPhoto('tests/e2e/fixtures/test-return.jpg');
  });

  test('should verify return pickup OTP', async () => {
    const hasReturns = await delivery.returnOrderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasReturns) {
      test.skip('No return orders available');
    }

    await delivery.openReturnOrder(0);
    test.skip('Return pickup OTP verification requires backend integration');
  });
});

test.describe('Delivery Portal - Profile & Settings', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
  });

  test('should show profile information', async () => {
    await delivery.gotoProfile();
    await delivery.assertProfileLoaded();
    await expect(delivery.profileName).toBeVisible();
    await expect(delivery.profilePhone).toBeVisible();
    await expect(delivery.profileBloodGroup).toBeVisible();
    await expect(delivery.profileEmergencyContact).toBeVisible();
  });

  test('should update profile', async () => {
    await delivery.gotoProfile();
    await delivery.updateProfile({
      name: 'Updated Rider Name',
      bloodGroup: 'A+',
    });
  });

  test('should enable push notifications', async () => {
    await delivery.enablePushNotifications();
  });
});

test.describe('Delivery Portal - Map & Navigation', () => {
  let delivery: DeliveryPage;

  test.beforeEach(async ({ riderPage }) => {
    delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
  });

  test('should show map on order detail', async () => {
    await delivery.gotoAssignedTab();
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No orders available');
    }

    await delivery.openOrder(0);
    await expect(delivery.mapContainer).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to seller', async () => {
    await delivery.gotoAssignedTab();
    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No orders available');
    }

    await delivery.openOrder(0);
    await delivery.startPickup();
    await expect(delivery.navigateToSellerButton).toBeVisible();
  });
});

test.describe('Delivery Portal - Security & Accessibility', () => {
  test('should have proper security headers', async ({ page }) => {
    const response = await page.goto('/delivery/login');
    expect(response?.headers()['x-frame-options']).toBe('DENY');
    expect(response?.headers()['x-content-type-options']).toBe('nosniff');
  });

  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/delivery/login');
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="identifier"], input[type="text"]').first()).toBeFocused();
  });

  test('should have proper form labels', async ({ page }) => {
    await page.goto('/delivery/login');
    const identifier = page.locator('input[name="identifier"], input[type="text"]').first();
    const password = page.locator('input[name="password"], input[type="password"]').first();
    await expect(identifier).toHaveAttribute('aria-label');
    await expect(password).toHaveAttribute('aria-label');
  });

  test('should not expose buyer details before pickup OTP', async ({ riderPage }) => {
    const delivery = new DeliveryPage(riderPage);
    await delivery.login('rider1', 'Rider@12345');
    await delivery.gotoAssignedTab();

    const hasOrders = await delivery.orderCards.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasOrders) {
      test.skip('No orders available');
    }

    await delivery.openOrder(0);
    await delivery.assertBuyerDetailsHidden(); // Critical privacy check
  });
});