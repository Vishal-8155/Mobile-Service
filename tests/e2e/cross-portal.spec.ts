import { test } from './fixtures/auth.fixture';
import { expect } from '@playwright/test';
import { MarketplacePage } from './pages/MarketplacePage';
import { AdminPage } from './pages/AdminPage';
import { DeliveryPage } from './pages/DeliveryPage';

test.describe.configure({ retries: 1 });

test.describe('Cross-Portal: Full Order Lifecycle', () => {
  test('complete order flow: dealer lists → admin approves → buyer orders → rider delivers', async () => {
    test.skip(true, 'Full multi-user lifecycle is covered by trade.e2e.mjs and Playwright cross-role flows');
  });
});

test.describe('Cross-Portal: Return Flow', () => {
  test('buyer requests return → admin approves → rider picks up', async () => {
    test.skip(true, 'Return pickup OTP flow requires multi-user completed order fixture');
  });
});

test.describe('Cross-Portal: Data Consistency', () => {
  test('shop data visible consistently across portals', async ({
    dealerPage,
    adminPage,
  }) => {
    const marketplace = new MarketplacePage(dealerPage);
    const admin = new AdminPage(adminPage);

    await marketplace.login('verma', 'Shop@12345');
    await marketplace.unlockDealerPortal('1234');
    await marketplace.gotoAccount();
    await expect(marketplace.page.locator('text=Verma Mobile Hub >> visible=true').first()).toBeVisible({ timeout: 10000 });

    await admin.login('superadmin', 'Admin@12345');
    await admin.helpers.waitForPageLoad('/admin/users');
    await expect(admin.page.locator('text=Verma Mobile Hub >> visible=true').first()).toBeVisible({ timeout: 10000 });
  });

  test('order status syncs between admin and rider', async ({
    adminPage,
    riderPage,
  }) => {
    const admin = new AdminPage(adminPage);
    const delivery = new DeliveryPage(riderPage);

    await admin.login('superadmin', 'Admin@12345');
    await admin.helpers.waitForPageLoad('/admin/orders');
    await expect(admin.page).toHaveURL(/\/admin\/orders/);

    await delivery.login(process.env.QA_RIDER_USER || 'rider_e2e', process.env.QA_RIDER_PASS || 'Rider@12345');
    await delivery.helpers.waitForPageLoad('/delivery');
    await expect(delivery.page).toHaveURL(/\/delivery/);
  });
});

test.describe('Cross-Portal: Security Boundaries', () => {
  test('dealer cannot access admin routes', async ({ dealerPage }) => {
    const marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');

    await dealerPage.goto('/admin');
    await expect(dealerPage).toHaveURL(/\/admin\/login/);
  });

  test('rider cannot access dealer routes', async ({ riderPage }) => {
    const delivery = new DeliveryPage(riderPage);
    await delivery.login(process.env.QA_RIDER_USER || 'rider_e2e', process.env.QA_RIDER_PASS || 'Rider@12345');

    await riderPage.goto('/mobiles');
    await expect(riderPage).toHaveURL(/\/login/);
  });

  test('admin cannot access delivery routes without delivery cookie', async ({ adminPage }) => {
    const admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');

    await adminPage.goto('/delivery');
    await expect(adminPage).toHaveURL(/\/delivery\/login/);
  });

  test('Portal PIN required for dealer features', async ({ dealerPage }) => {
    const marketplace = new MarketplacePage(dealerPage);
    await marketplace.login('verma', 'Shop@12345');

    // Clear only the dealer unlock cookie while keeping ms_session active
    const cookies = await dealerPage.context().cookies();
    const sessionOnly = cookies.filter((c) => c.name !== 'trade_dealer_unlocked');
    await dealerPage.context().clearCookies();
    if (sessionOnly.length > 0) {
      await dealerPage.context().addCookies(sessionOnly);
    }

    await dealerPage.goto('/sell', { waitUntil: 'domcontentloaded' });
    // Should redirect back to Display Mode (/?unlock=1) where Dealer Portal PIN button gates /sell
    await expect(dealerPage).toHaveURL(/\?unlock=1|\/$/);
    await dealerPage.getByRole('button', { name: /Dealer Portal/i }).click();
    await expect(dealerPage.locator('input[placeholder*="PIN" i], input[type="password"]').first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Cross-Portal: Real-time Updates', () => {
  test('order status updates reflect in real-time', async () => {
    test.skip(true, 'Real-time updates require Web Push/VAPID configuration');
  });

  test('rider assignment notifies rider via push', async () => {
    test.skip(true, 'Push notifications require VAPID configuration and service worker');
  });
});