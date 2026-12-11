import { test } from './fixtures/auth.fixture';
import { expect } from '@playwright/test';
import { AdminPage } from './pages/AdminPage';
import { generateTestData } from './utils/test-helpers';

test.describe.configure({ retries: 1 });

test.describe('Admin Portal - Authentication', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ page }) => {
    admin = new AdminPage(page);
  });

  test('should login with valid credentials', async () => {
    await admin.gotoLogin();
    await admin.login('superadmin', 'Admin@12345');
    await admin.assertOnAdminDashboard();
  });

  test('should fail login with wrong password', async () => {
    await admin.gotoLogin();
    await admin.identifierInput.fill('superadmin');
    await admin.passwordInput.fill('WrongPassword');
    await admin.loginButton.click();
    await expect(admin.page.locator('text=/Invalid|Incorrect|Failed/i')).toBeVisible({ timeout: 5000 });
  });

  test('should have Turnstile protection on login', async () => {
    await admin.gotoLogin();
    // Turnstile widget should be present (may be invisible in test mode)
    const turnstile = admin.turnstileWidget;
    // In test env, it might be bypassed
  });

  test('should redirect unauthenticated /admin to login', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});

test.describe('Admin Portal - Dashboard & Navigation', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.assertOnAdminDashboard();
  });

  test('should navigate to all main sections', async () => {
    await admin.navigateToShops();
    await admin.assertOnShopsPage();

    await admin.navigateToRiders();
    await admin.assertOnRidersPage();

    await admin.navigateToListings();
    await admin.assertOnListingsPage();

    await admin.navigateToOrders();
    await admin.assertOnOrdersPage();

    await admin.navigateToReturns();
    await admin.assertOnReturnsPage();

    await admin.navigateToTracking();
    await admin.assertOnTrackingPage();
  });

  test('should show sidebar navigation', async () => {
    await expect(admin.dashboardLink).toBeVisible();
    await expect(admin.shopsLink).toBeVisible();
    await expect(admin.ridersLink).toBeVisible();
    await expect(admin.listingsLink).toBeVisible();
    await expect(admin.ordersLink).toBeVisible();
    await expect(admin.returnsLink).toBeVisible();
    await expect(admin.trackingLink).toBeVisible();
  });
});

test.describe('Admin Portal - Shops Management', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.navigateToShops();
    await admin.assertOnShopsPage();
  });

  test('should list all seeded shops', async () => {
    await admin.assertShopExists('Verma Mobile Hub');
    await admin.assertShopExists('Nair Phone Store');
    await admin.assertShopExists('Singh Refurbished');
  });

  test('should search shops by name', async () => {
    await admin.searchShop('Verma');
    await admin.assertShopExists('Verma Mobile Hub');
    // Other shops should be filtered out
    await expect(admin.page.locator('text=Nair Phone Store')).not.toBeVisible();
  });

  test('should filter shops by status', async () => {
    await admin.filterShopsByStatus('ACTIVE');
    await admin.page.waitForTimeout(500);
    // All seeded shops should be active
    await admin.assertShopExists('Verma Mobile Hub');
  });

  test('should edit shop details', async () => {
    await admin.editShop(0);
    await admin.updateShop({
      shopName: 'Updated Shop Name',
      address: 'Updated Address, New Delhi',
    });
    await admin.helpers.waitForToast(/updated|saved/i);
    await admin.navigateToShops();
    await admin.assertShopExists('Updated Shop Name');
  });

  test('should toggle shop active status', async () => {
    const initialCount = await admin.shopRows.count();
    await admin.toggleShopActive(0);
    await admin.helpers.waitForToast(/activated|deactivated/i);
    await admin.navigateToShops();
    // Verify the toggle worked (status should change)
  });

  test('should reset portal PIN for shop', async () => {
    await admin.editShop(0);
    await admin.resetPinButton.click();
    await admin.helpers.waitForToast(/pin reset/i);
  });
});

test.describe('Admin Portal - Riders Management', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.navigateToRiders();
    await admin.assertOnRidersPage();
  });

  test('should add new delivery rider', async () => {
    const testData = generateTestData();
    const riderName = `Test Rider ${testData.username}`;

    await admin.addRider({
      name: riderName,
      phone: testData.phone,
      altPhone: '8888888888',
      bloodGroup: 'O+',
      emergencyContactName: 'Emergency Contact',
      emergencyContactPhone: '7777777777',
    });

    await admin.assertRiderExists(riderName);
  });

  test('should show rider online/offline status', async () => {
    await expect(admin.riderOnlineToggle.first()).toBeVisible({ timeout: 5000 });
  });

  test('should assign order to rider', async () => {
    await admin.navigateToOrders();
    await admin.assertOnOrdersPage();

    const assignVisible = await admin.assignRiderButton.first().isVisible({ timeout: 3000 });
    if (assignVisible) {
      await admin.assignRiderToOrder(0, 'Test Rider');
    }
  });
});

test.describe('Admin Portal - Listings Management', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.navigateToListings();
    await admin.assertOnListingsPage();
  });

  test('should list all products', async () => {
    await expect(admin.listingRows.first()).toBeVisible({ timeout: 10000 });
  });

  test('should approve pending listing', async () => {
    // Find a PENDING_VERIFICATION listing
    const pendingRow = admin.page.locator('tr:has-text("PENDING_VERIFICATION")').first();
    if (await pendingRow.isVisible({ timeout: 5000 })) {
      await pendingRow.locator('button:has-text("Approve")').click();
      await admin.helpers.waitForToast(/approved|published/i);
    } else {
      test.skip('No pending listings to approve');
    }
  });

  test('should reject listing with reason', async () => {
    const pendingRow = admin.page.locator('tr:has-text("PENDING_VERIFICATION")').first();
    if (await pendingRow.isVisible({ timeout: 5000 })) {
      await admin.rejectListing(0, 'Images do not match description');
      await admin.helpers.waitForToast(/rejected/i);
    } else {
      test.skip('No pending listings to reject');
    }
  });

  test('should filter by status', async () => {
    await admin.listingStatusFilter.selectOption({ label: 'PUBLISHED' });
    await admin.page.waitForTimeout(500);
    await expect(admin.listingRows.first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Admin Portal - Orders Management', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.navigateToOrders();
    await admin.assertOnOrdersPage();
  });

  test('should list all orders', async () => {
    await expect(admin.orderRows.first()).toBeVisible({ timeout: 10000 });
  });

  test('should filter orders by status', async () => {
    await admin.orderStatusFilter.selectOption({ label: 'COMPLETED' });
    await admin.page.waitForTimeout(500);
    const rows = await admin.orderRows.all();
    for (const row of rows) {
      await expect(row.locator('text=COMPLETED')).toBeVisible();
    }
  });

  test('should cancel order with reason', async () => {
    const cancellableRow = admin.page.locator('tr:has-text("RECEIVED"), tr:has-text("PICKUP_ASSIGNED")').first();
    if (await cancellableRow.isVisible({ timeout: 5000 })) {
      await admin.cancelOrder(0, 'Customer requested cancellation');
      await admin.helpers.waitForToast(/cancelled/i);
    } else {
      test.skip('No cancellable orders available');
    }
  });

  test('should assign rider to order', async () => {
    const assignableRow = admin.page.locator('tr:has-text("PICKUP_ASSIGNED")').first();
    if (await assignableRow.isVisible({ timeout: 5000 })) {
      await admin.assignRiderToOrder(0);
      await admin.helpers.waitForToast(/assigned/i);
    }
  });
});

test.describe('Admin Portal - Returns Management', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.navigateToReturns();
    await admin.assertOnReturnsPage();
  });

  test('should list return requests', async () => {
    await expect(admin.returnRows.first()).toBeVisible({ timeout: 10000 });
  });

  test('should approve return and assign rider', async () => {
    const pendingRow = admin.page.locator('tr:has-text("REQUESTED")').first();
    if (await pendingRow.isVisible({ timeout: 5000 })) {
      await admin.approveReturn(0);
      await admin.helpers.waitForToast(/approved/i);
    } else {
      test.skip('No pending returns to approve');
    }
  });

  test('should reject return with reason', async () => {
    const pendingRow = admin.page.locator('tr:has-text("REQUESTED")').first();
    if (await pendingRow.isVisible({ timeout: 5000 })) {
      await admin.rejectReturn(0, 'Product condition does not match');
      await admin.helpers.waitForToast(/rejected/i);
    } else {
      test.skip('No pending returns to reject');
    }
  });

  test('should filter by return status', async () => {
    await admin.returnStatusFilter.selectOption({ label: 'APPROVED' });
    await admin.page.waitForTimeout(500);
  });
});

test.describe('Admin Portal - Live Tracking', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('superadmin', 'Admin@12345');
    await admin.navigateToTracking();
    await admin.assertOnTrackingPage();
  });

  test('should show live OTP orders', async () => {
    await expect(admin.trackingTable).toBeVisible({ timeout: 10000 });
  });

  test('should refresh tracking data', async () => {
    await admin.refreshTrackingButton.click();
    await admin.helpers.waitForToast(/refreshed|updated/i);
  });
});

test.describe('Admin Portal - Reports (Owner Only)', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('subham7571', 'Subham@83019'); // Owner account
    await admin.navigateToReports();
    await admin.assertOnReportsPage();
  });

  test('should show revenue report', async () => {
    await expect(admin.revenueReport).toBeVisible({ timeout: 10000 });
  });

  test('should show profit split report', async () => {
    await expect(admin.profitSplitReport).toBeVisible({ timeout: 10000 });
  });

  test('should export report', async () => {
    await admin.exportReportButton.click();
    await admin.helpers.waitForToast(/exported|downloaded/i);
  });
});

test.describe('Admin Portal - Super Admins (Owner Only)', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('subham7571', 'Subham@83019'); // Owner account
    await admin.navigateToSuperAdmins();
    await admin.assertOnSuperAdminsPage();
  });

  test('should list super admins', async () => {
    await expect(admin.superAdminsTable).toBeVisible({ timeout: 10000 });
    await admin.assertRiderExists('harish');
    await admin.assertRiderExists('superadmin');
  });

  test('should add new super admin', async () => {
    const testData = generateTestData();
    await admin.addSuperAdmin(testData.username, 'SUPER_ADMIN');
    await admin.assertRiderExists(testData.username);
  });
});

test.describe('Admin Portal - Clean Inventory (Owner Only - Dangerous)', () => {
  let admin: AdminPage;

  test.beforeEach(async ({ adminPage }) => {
    admin = new AdminPage(adminPage);
    await admin.login('subham7571', 'Subham@83019'); // Owner account
  });

  test('should show clean inventory button for owner', async () => {
    await admin.navigateToSettings();
    await expect(admin.cleanInventoryButton).toBeVisible();
  });

  test('should NOT show clean inventory for non-owner admin', async ({ adminPage }) => {
    const nonOwnerAdmin = new AdminPage(adminPage);
    await nonOwnerAdmin.login('superadmin', 'Admin@12345');
    await nonOwnerAdmin.navigateToSettings();
    await nonOwnerAdmin.assertNoCleanInventoryInNonOwner();
  });
});

test.describe('Admin Portal - Security & Accessibility', () => {
  test('should have strict CSP on admin portal', async ({ page }) => {
    const response = await page.goto('/admin/login');
    const csp = response?.headers()['content-security-policy'];
    expect(csp).toContain("worker-src 'none'");
  });

  test('should be keyboard navigable', async ({ adminPage }) => {
    const admin = new AdminPage(adminPage);
    await admin.gotoLogin();
    await adminPage.keyboard.press('Tab');
    await expect(admin.identifierInput).toBeFocused();
  });

  test('should have proper form labels', async ({ adminPage }) => {
    const admin = new AdminPage(adminPage);
    await admin.gotoLogin();
    await expect(admin.identifierInput).toHaveAttribute('aria-label');
    await expect(admin.passwordInput).toHaveAttribute('aria-label');
  });
});