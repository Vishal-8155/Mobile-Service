import { Page, Locator, expect } from '@playwright/test';
import { TestHelpers } from '../utils/test-helpers';

export class AdminPage {
  readonly helpers: TestHelpers;

  constructor(readonly page: Page) {
    this.helpers = new TestHelpers(page);
  }

  // Login
  get identifierInput() { return this.page.locator('input[name="identifier"], input[type="text"]').first(); }
  get passwordInput() { return this.page.locator('input[name="password"], input[type="password"]').first(); }
  get loginButton() { return this.page.locator('button[type="submit"]'); }
  get turnstileWidget() { return this.page.locator('[data-testid="turnstile"], .cf-turnstile').first(); }

  // Navigation (Sidebar)
  get dashboardLink() { return this.page.locator('a[href="/admin"], nav a:has-text("Dashboard")').first(); }
  get shopsLink() { return this.page.locator('a[href="/admin/shops"], nav a:has-text("Shops")').first(); }
  get ridersLink() { return this.page.locator('a[href="/admin/delivery"], nav a:has-text("Riders"), nav a:has-text("Delivery")').first(); }
  get listingsLink() { return this.page.locator('a[href="/admin/listings"], nav a:has-text("Listings")').first(); }
  get ordersLink() { return this.page.locator('a[href="/admin/orders"], nav a:has-text("Orders")').first(); }
  get returnsLink() { return this.page.locator('a[href="/admin/returns"], nav a:has-text("Returns")').first(); }
  get trackingLink() { return this.page.locator('a[href="/admin/tracking"], nav a:has-text("Tracking")').first(); }
  get reportsLink() { return this.page.locator('a[href="/admin/reports"], nav a:has-text("Reports")').first(); }
  get superAdminsLink() { return this.page.locator('a[href="/admin/super-admins"], nav a:has-text("Super Admins")').first(); }
  get settingsLink() { return this.page.locator('a[href="/admin/settings"], nav a:has-text("Settings")').first(); }

  // Shops Management
  get shopsTable() { return this.page.locator('table[data-testid="shops-table"], table:has(th:has-text("Shop"))').first(); }
  get shopRows() { return this.page.locator('tbody tr, [data-testid="shop-row"]'); }
  get addShopButton() { return this.page.locator('button:has-text("Add Shop"), a:has-text("Add Shop")').first(); }
  get shopNameFilter() { return this.page.locator('input[placeholder*="Search" i], input[placeholder*="Filter" i]').first(); }
  get statusFilter() { return this.page.locator('select[name="status"], select[id*="status"]').first(); }
  get subscriptionFilter() { return this.page.locator('select[name="subscription"], select[id*="subscription"]').first(); }

  // Shop Detail/Edit
  get editShopButton() { return this.page.locator('button:has-text("Edit"), a:has-text("Edit")').first(); }
  get shopNameInput() { return this.page.locator('input[name="shopName"], input[id*="shop"]').first(); }
  get ownerNameInput() { return this.page.locator('input[name="name"], input[id*="name"]').first(); }
  get phoneInput() { return this.page.locator('input[name="phone"], input[type="tel"]').first(); }
  get emailInput() { return this.page.locator('input[name="email"], input[type="email"]').first(); }
  get addressInput() { return this.page.locator('input[name="address"], textarea[name="address"]').first(); }
  get gstInput() { return this.page.locator('input[name="gstNumber"], input[id*="gst"]').first(); }
  get subscriptionStatusSelect() { return this.page.locator('select[name="subscriptionStatus"], select[id*="subscription"]').first(); }
  get subscriptionExpiryInput() { return this.page.locator('input[name="expiryDate"], input[type="date"]').first(); }
  get saveShopButton() { return this.page.locator('button[type="submit"]:has-text("Save"), button:has-text("Update")').first(); }
  get toggleActiveButton() { return this.page.locator('button:has-text("Activate"), button:has-text("Deactivate")').first(); }
  get resetPinButton() { return this.page.locator('button:has-text("Reset PIN")').first(); }
  get viewOrdersButton() { return this.page.locator('button:has-text("View Orders")').first(); }

  // Riders Management
  get ridersTable() { return this.page.locator('table[data-testid="riders-table"], table:has(th:has-text("Rider"))').first(); }
  get riderRows() { return this.page.locator('tbody tr[data-rider-id], [data-testid="rider-row"]'); }
  get addRiderButton() { return this.page.locator('button:has-text("Add Rider"), a:has-text("Add Rider")').first(); }
  get riderNameInput() { return this.page.locator('input[name="name"], input[id*="name"]').first(); }
  get riderPhoneInput() { return this.page.locator('input[name="phone"], input[type="tel"]').first(); }
  get riderAltPhoneInput() { return this.page.locator('input[name="altPhone"], input[placeholder*="Alternate" i]').first(); }
  get riderBloodGroupSelect() { return this.page.locator('select[name="bloodGroup"], select[id*="blood"]').first(); }
  get riderEmergencyContactName() { return this.page.locator('input[name="emergencyContactName"], input[placeholder*="Emergency" i]').first(); }
  get riderEmergencyContactPhone() { return this.page.locator('input[name="emergencyContactPhone"], input[placeholder*="Emergency Phone" i]').first(); }
  get riderLivePhotoInput() { return this.page.locator('input[type="file"][accept*="image"]').first(); }
  get saveRiderButton() { return this.page.locator('button[type="submit"]:has-text("Create"), button:has-text("Add Rider")').first(); }
  get riderOnlineToggle() { return this.page.locator('button:has-text("Online"), button:has-text("Offline"), [role="switch"]').first(); }
  get assignOrderButton() { return this.page.locator('button:has-text("Assign"), button:has-text("Assign Order")').first(); }

  // Listings Management
  get listingsTable() { return this.page.locator('table[data-testid="listings-table"], table:has(th:has-text("Product"))').first(); }
  get listingRows() { return this.page.locator('tbody tr[data-product-id], [data-testid="listing-row"]'); }
  get approveButton() { return this.page.locator('button:has-text("Approve"), button:has-text("Publish")').first(); }
  get rejectButton() { return this.page.locator('button:has-text("Reject")').first(); }
  get editListingButton() { return this.page.locator('button:has-text("Edit Listing")').first(); }
  get listingStatusFilter() { return this.page.locator('select[name="status"], select[id*="status"]').first(); }
  get listingSearchInput() { return this.page.locator('input[placeholder*="Search" i]').first(); }

  // Orders Management
  get ordersTable() { return this.page.locator('table[data-testid="orders-table"], table:has(th:has-text("Order"))').first(); }
  get orderRows() { return this.page.locator('tbody tr[data-order-id], [data-testid="order-row"]'); }
  get orderStatusFilter() { return this.page.locator('select[name="status"], select[id*="status"]').first(); }
  get orderDateRangeStart() { return this.page.locator('input[name="dateFrom"], input[id*="from"]').first(); }
  get orderDateRangeEnd() { return this.page.locator('input[name="dateTo"], input[id*="to"]').first(); }
  get cancelOrderButton() { return this.page.locator('button:has-text("Cancel Order")').first(); }
  get assignRiderButton() { return this.page.locator('button:has-text("Assign Rider")').first(); }
  get viewOrderButton() { return this.page.locator('button:has-text("View"), a:has-text("View")').first(); }

  // Returns Management
  get returnsTable() { return this.page.locator('table[data-testid="returns-table"], table:has(th:has-text("Return"))').first(); }
  get returnRows() { return this.page.locator('tbody tr[data-return-id], [data-testid="return-row"]'); }
  get returnStatusFilter() { return this.page.locator('select[name="returnStatus"], select[id*="return"]').first(); }
  get approveReturnButton() { return this.page.locator('button:has-text("Approve Return")').first(); }
  get rejectReturnButton() { return this.page.locator('button:has-text("Reject Return")').first(); }
  get assignReturnRiderButton() { return this.page.locator('button:has-text("Assign Rider")').first(); }

  // Tracking (Live OTP Orders)
  get trackingTable() { return this.page.locator('table[data-testid="tracking-table"], table:has(th:has-text("Tracking"))').first(); }
  get trackingRows() { return this.page.locator('tbody tr[data-tracking-id]'); }
  get refreshTrackingButton() { return this.page.locator('button:has-text("Refresh")').first(); }

  // Reports (Owner only)
  get revenueReport() { return this.page.locator('[data-testid="revenue-report"], .revenue-report').first(); }
  get profitSplitReport() { return this.page.locator('[data-testid="profit-split"], .profit-split').first(); }
  get dateRangePicker() { return this.page.locator('input[type="date"], [data-testid="date-range"]').first(); }
  get exportReportButton() { return this.page.locator('button:has-text("Export"), button:has-text("Download")').first(); }

  // Super Admins (Owner only)
  get superAdminsTable() { return this.page.locator('table[data-testid="super-admins-table"], table:has(th:has-text("Admin"))').first(); }
  get addSuperAdminButton() { return this.page.locator('button:has-text("Add Super Admin")').first(); }
  get superAdminUsernameInput() { return this.page.locator('input[name="username"], input[placeholder*="Username" i]').first(); }
  get superAdminRoleSelect() { return this.page.locator('select[name="role"], select[id*="role"]').first(); }
  get saveSuperAdminButton() { return this.page.locator('button[type="submit"]:has-text("Add")').first(); }

  // Clean Inventory (Owner only - dangerous)
  get cleanInventoryButton() { return this.page.locator('button:has-text("Clean Inventory"), button:has-text("Reset Data")').first(); }
  get confirmCleanInput() { return this.page.locator('input[name="confirm"], input[placeholder*="CONFIRM" i]').first(); }
  get executeCleanButton() { return this.page.locator('button:has-text("Execute"), button[type="submit"]:has-text("Clean")').first(); }

  // --- Actions ---

  async gotoLogin() {
    await this.helpers.waitForPageLoad('/admin/login');
  }

  async login(username: string, password: string) {
    await this.identifierInput.fill(username);
    await this.passwordInput.fill(password);

    // Handle Turnstile if present
    if (await this.turnstileWidget.isVisible({ timeout: 3000 })) {
      // In test environment, Turnstile should be bypassed or use test token
      await this.page.waitForTimeout(2000);
    }

    await this.loginButton.click();
    await this.page.waitForURL((u) => !u.pathname.includes('/admin/login'), { timeout: 15000 });
  }

  async navigateToShops() {
    await this.shopsLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToRiders() {
    await this.ridersLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToListings() {
    await this.listingsLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToOrders() {
    await this.ordersLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToReturns() {
    await this.returnsLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToTracking() {
    await this.trackingLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToReports() {
    await this.reportsLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToSuperAdmins() {
    await this.superAdminsLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async navigateToSettings() {
    await this.settingsLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async searchShop(query: string) {
    await this.shopNameFilter.fill(query);
    await this.page.waitForTimeout(500);
  }

  async filterShopsByStatus(status: string) {
    await this.statusFilter.selectOption({ label: status });
    await this.page.waitForTimeout(500);
  }

  async editShop(rowIndex: number = 0) {
    const row = this.shopRows.nth(rowIndex);
    await row.locator('button:has-text("Edit"), a:has-text("Edit")').click();
    await this.page.waitForLoadState('networkidle');
  }

  async updateShop(data: Partial<{
    shopName: string;
    ownerName: string;
    phone: string;
    email: string;
    address: string;
    gstNumber: string;
    subscriptionStatus: string;
    expiryDate: string;
  }>) {
    if (data.shopName) await this.shopNameInput.fill(data.shopName);
    if (data.ownerName) await this.ownerNameInput.fill(data.ownerName);
    if (data.phone) await this.phoneInput.fill(data.phone);
    if (data.email) await this.emailInput.fill(data.email);
    if (data.address) await this.addressInput.fill(data.address);
    if (data.gstNumber) await this.gstInput.fill(data.gstNumber);
    if (data.subscriptionStatus) await this.subscriptionStatusSelect.selectOption({ label: data.subscriptionStatus });
    if (data.expiryDate) await this.subscriptionExpiryInput.fill(data.expiryDate);
    await this.saveShopButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async toggleShopActive(rowIndex: number = 0) {
    const row = this.shopRows.nth(rowIndex);
    await row.locator('button:has-text("Activate"), button:has-text("Deactivate")').click();
    await this.page.waitForLoadState('networkidle');
  }

  async addRider(data: {
    name: string;
    phone: string;
    altPhone?: string;
    bloodGroup: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    livePhotoPath?: string;
  }) {
    await this.addRiderButton.click();
    await this.page.waitForLoadState('networkidle');

    await this.riderNameInput.fill(data.name);
    await this.riderPhoneInput.fill(data.phone);
    if (data.altPhone) await this.riderAltPhoneInput.fill(data.altPhone);
    await this.riderBloodGroupSelect.selectOption({ label: data.bloodGroup });
    await this.riderEmergencyContactName.fill(data.emergencyContactName);
    await this.riderEmergencyContactPhone.fill(data.emergencyContactPhone);
    if (data.livePhotoPath) await this.riderLivePhotoInput.setInputFiles(data.livePhotoPath);

    await this.saveRiderButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async approveListing(rowIndex: number = 0) {
    const row = this.listingRows.nth(rowIndex);
    await row.locator('button:has-text("Approve"), button:has-text("Publish")').click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/approved|published/i);
  }

  async rejectListing(rowIndex: number = 0, reason?: string) {
    const row = this.listingRows.nth(rowIndex);
    await row.locator('button:has-text("Reject")').click();

    // Handle rejection reason modal if present
    const reasonInput = this.page.locator('textarea[name="reason"], input[name="reason"]').first();
    if (await reasonInput.isVisible({ timeout: 3000 })) {
      await reasonInput.fill(reason || 'Does not meet quality standards');
      await this.page.locator('button:has-text("Confirm"), button:has-text("Reject")').click();
    }

    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/rejected/i);
  }

  async assignRiderToOrder(orderRowIndex: number = 0, riderName?: string) {
    const row = this.orderRows.nth(orderRowIndex);
    await row.locator('button:has-text("Assign Rider")').click();

    if (riderName) {
      const riderSelect = this.page.locator('select[name="riderId"], select[id*="rider"]').first();
      await riderSelect.selectOption({ label: riderName });
    }

    await this.page.locator('button:has-text("Assign"), button[type="submit"]').click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/assigned/i);
  }

  async cancelOrder(orderRowIndex: number = 0, reason: string) {
    const row = this.orderRows.nth(orderRowIndex);
    await row.locator('button:has-text("Cancel")').click();

    const reasonInput = this.page.locator('textarea[name="reason"], input[name="reason"]').first();
    await reasonInput.fill(reason);
    await this.page.locator('button:has-text("Confirm"), button:has-text("Cancel Order")').click();

    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/cancelled/i);
  }

  async approveReturn(returnRowIndex: number = 0, assignRider?: string) {
    const row = this.returnRows.nth(returnRowIndex);
    await row.locator('button:has-text("Approve Return")').click();

    if (assignRider) {
      const riderSelect = this.page.locator('select[name="returnDeliveryPartnerId"], select[id*="rider"]').first();
      await riderSelect.selectOption({ label: assignRider });
    }

    await this.page.locator('button:has-text("Confirm"), button[type="submit"]').click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/approved/i);
  }

  async rejectReturn(returnRowIndex: number = 0, reason: string) {
    const row = this.returnRows.nth(returnRowIndex);
    await row.locator('button:has-text("Reject Return")').click();

    const reasonInput = this.page.locator('textarea[name="reason"], input[name="reason"]').first();
    await reasonInput.fill(reason);
    await this.page.locator('button:has-text("Confirm"), button:has-text("Reject")').click();

    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/rejected/i);
  }

  async addSuperAdmin(username: string, role: 'SUPER_ADMIN' | 'OWNER' = 'SUPER_ADMIN') {
    await this.addSuperAdminButton.click();
    await this.superAdminUsernameInput.fill(username);
    await this.superAdminRoleSelect.selectOption({ label: role });
    await this.saveSuperAdminButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/added|created/i);
  }

  async runCleanInventory(confirmText: string = 'CONFIRM') {
    await this.cleanInventoryButton.click();
    await this.confirmCleanInput.fill(confirmText);
    await this.executeCleanButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/cleaned|reset/i);
  }

  // --- Assertions ---

  async assertOnAdminDashboard() {
    await expect(this.page).toHaveURL(/\/admin$/);
    await expect(this.dashboardLink).toBeVisible();
  }

  async assertOnShopsPage() {
    await expect(this.page).toHaveURL(/\/admin\/shops/);
    await expect(this.shopsTable).toBeVisible({ timeout: 10000 });
  }

  async assertOnRidersPage() {
    await expect(this.page).toHaveURL(/\/admin\/delivery/);
    await expect(this.ridersTable).toBeVisible({ timeout: 10000 });
  }

  async assertOnListingsPage() {
    await expect(this.page).toHaveURL(/\/admin\/listings/);
    await expect(this.listingsTable).toBeVisible({ timeout: 10000 });
  }

  async assertOnOrdersPage() {
    await expect(this.page).toHaveURL(/\/admin\/orders/);
    await expect(this.ordersTable).toBeVisible({ timeout: 10000 });
  }

  async assertOnReturnsPage() {
    await expect(this.page).toHaveURL(/\/admin\/returns/);
    await expect(this.returnsTable).toBeVisible({ timeout: 10000 });
  }

  async assertOnTrackingPage() {
    await expect(this.page).toHaveURL(/\/admin\/tracking/);
    await expect(this.trackingTable).toBeVisible({ timeout: 10000 });
  }

  async assertOnReportsPage() {
    await expect(this.page).toHaveURL(/\/admin\/reports/);
    await expect(this.revenueReport).toBeVisible({ timeout: 10000 });
  }

  async assertOnSuperAdminsPage() {
    await expect(this.page).toHaveURL(/\/admin\/super-admins/);
    await expect(this.superAdminsTable).toBeVisible({ timeout: 10000 });
  }

  async assertShopExists(shopName: string) {
    await expect(this.page.locator(`text=${shopName}`).first()).toBeVisible({ timeout: 10000 });
  }

  async assertRiderExists(riderName: string) {
    await expect(this.page.locator(`text=${riderName}`).first()).toBeVisible({ timeout: 10000 });
  }

  async assertListingStatus(rowIndex: number, expectedStatus: string) {
    const row = this.listingRows.nth(rowIndex);
    await expect(row.locator(`text=${expectedStatus}`)).toBeVisible();
  }

  async assertOrderStatus(rowIndex: number, expectedStatus: string) {
    const row = this.orderRows.nth(rowIndex);
    await expect(row.locator(`text=${expectedStatus}`)).toBeVisible();
  }

  async assertReturnStatus(rowIndex: number, expectedStatus: string) {
    const row = this.returnRows.nth(rowIndex);
    await expect(row.locator(`text=${expectedStatus}`)).toBeVisible();
  }

  async assertNoCleanInventoryInNonOwner() {
    await expect(this.cleanInventoryButton).not.toBeVisible();
  }
}