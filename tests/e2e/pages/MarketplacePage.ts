import { Page, Locator, expect } from '@playwright/test';
import { TestHelpers, generateTestData, validateIMEI } from '../utils/test-helpers';

export class MarketplacePage {
  readonly helpers: TestHelpers;

  constructor(readonly page: Page) {
    this.helpers = new TestHelpers(page);
  }

  // Selectors
  get loginButton() { return this.page.locator('button[type="submit"]'); }
  get identifierInput() { return this.page.locator('input[name="identifier"], input[type="text"]').first(); }
  get passwordInput() { return this.page.locator('input[name="password"], input[type="password"]').first(); }
  get otpInput() { return this.page.locator('input[name="otp"], input[placeholder*="OTP" i]').first(); }
  get requestOtpButton() { return this.page.locator('button:has-text("Send OTP"), button:has-text("Request OTP")'); }
  get verifyOtpButton() { return this.page.locator('button:has-text("Verify"), button:has-text("Login")'); }

  // Navigation
  get homeLink() { return this.page.locator('a[href="/"], nav a:has-text("Home")').first(); }
  get mobilesLink() { return this.page.locator('a[href="/mobiles"], nav a:has-text("Mobiles")').first(); }
  get sellLink() { return this.page.locator('a[href="/sell"], nav a:has-text("Sell")').first(); }
  get ordersLink() { return this.page.locator('a[href="/orders"], nav a:has-text("Orders")').first(); }
  get accountLink() { return this.page.locator('a[href="/account"], nav a:has-text("Account")').first(); }
  get rewardsLink() { return this.page.locator('a[href="/rewards"], nav a:has-text("Rewards")').first(); }

  // Display mode
  get displayRoot() { return this.page.locator('main, [data-testid="display-root"]').first(); }
  get productCards() { return this.page.locator('[data-testid="product-card"], .product-card, article').first(); }

  // Dealer Portal PIN
  get pinInput() { return this.page.locator('input[name="pin"], input[placeholder*="PIN" i]').first(); }
  get confirmPinInput() { return this.page.locator('input[name="confirmPin"], input[placeholder*="Confirm" i]').first(); }
  get pinSetupButton() { return this.page.locator('button:has-text("Set PIN"), button:has-text("Save PIN")'); }
  get pinVerifyButton() { return this.page.locator('button:has-text("Unlock"), button:has-text("Verify PIN")'); }

  // Sell Form
  get sellForm() { return this.page.locator('form[data-testid="sell-form"], form:has(input[name="title"])').first(); }
  get brandSelect() { return this.page.locator('select[name="brandId"], select[id*="brand"]').first(); }
  get modelSelect() { return this.page.locator('select[name="modelName"], select[id*="model"]').first(); }
  get titleInput() { return this.page.locator('input[name="title"], input[id*="title"]').first(); }
  get ramSelect() { return this.page.locator('select[name="ram"], select[id*="ram"]').first(); }
  get storageSelect() { return this.page.locator('select[name="storage"], select[id*="storage"]').first(); }
  get conditionSelect() { return this.page.locator('select[name="condition"], select[id*="condition"]').first(); }
  get priceInput() { return this.page.locator('input[name="price"], input[id*="price"]').first(); }
  get imeiInput() { return this.page.locator('input[name="imei"], input[placeholder*="IMEI" i]').first(); }
  get hasBillingCheckbox() { return this.page.locator('input[name="hasBilling"], input[id*="billing"]').first(); }
  get billNumberInput() { return this.page.locator('input[name="billNumber"], input[id*="bill"]').first(); }
  get descriptionTextarea() { return this.page.locator('textarea[name="description"], textarea[id*="description"]').first(); }
  get submitButton() { return this.page.locator('button[type="submit"]:has-text("List"), button:has-text("Submit")').first(); }

  // Map/Location
  get mapContainer() { return this.page.locator('[data-testid="map"], .leaflet-container, #map').first(); }
  get searchAddressInput() { return this.page.locator('input[placeholder*="Search" i], input[placeholder*="Address" i]').first(); }
  get confirmLocationButton() { return this.page.locator('button:has-text("Confirm"), button:has-text("Save Location")').first(); }

  // Image upload
  get imageUploadInput() { return this.page.locator('input[type="file"][accept*="image"]').first(); }
  get imagePreview() { return this.page.locator('[data-testid="image-preview"], .image-preview img').first(); }

  // --- Actions ---

  async gotoLogin() {
    await this.helpers.waitForPageLoad('/login');
  }

  async login(username: string, password: string) {
    if (this.page.url() === 'about:blank') {
      await this.helpers.waitForPageLoad('/');
    }
    if (this.page.url().includes('/login')) {
      await this.identifierInput.fill(username);
      await this.passwordInput.fill(password);
      await this.helpers.waitForTurnstile();
      await this.loginButton.click();
      await this.page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15000 });
    }
  }

  async requestOTP(phone: string) {
    await this.identifierInput.fill(phone);
    await this.requestOtpButton.click();
    await this.helpers.waitForVisible('input[name="otp"], input[placeholder*="OTP" i]');
  }

  async verifyOTP(otp: string) {
    await this.otpInput.fill(otp);
    await this.verifyOtpButton.click();
    await this.page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15000 });
  }

  async setupPortalPin(pin: string) {
    await this.helpers.waitForVisible('input[name="pin"], input[placeholder*="PIN" i]');
    await this.pinInput.fill(pin);
    await this.confirmPinInput.fill(pin);
    await this.pinSetupButton.click();
    await this.page.waitForURL((u) => u.pathname.includes('/sell') || u.pathname.includes('/mobiles'), { timeout: 10000 });
  }

  async verifyPortalPin(pin: string) {
    await this.helpers.waitForVisible('input[name="pin"], input[placeholder*="PIN" i]');
    await this.pinInput.fill(pin);
    await this.pinVerifyButton.click();
    await this.page.waitForURL((u) => u.pathname.includes('/sell') || u.pathname.includes('/mobiles'), { timeout: 10000 });
  }

  async unlockDealerPortal(pin: string) {
    const verifyRes = await this.page.request.post('/api/auth/portal-pin', {
      data: { action: 'verify', pin },
    });
    if (verifyRes.ok()) return;
    const setupRes = await this.page.request.post('/api/auth/portal-pin', {
      data: { action: 'setup', pin },
    });
    if (!setupRes.ok()) {
      throw new Error(`Failed to unlock dealer portal PIN: ${setupRes.status()}`);
    }
  }

  async navigateToSell() {
    await this.helpers.waitForPageLoad('/sell');
  }

  async fillSellForm(data: {
    brand: string;
    model: string;
    title: string;
    ram: string;
    storage: string;
    condition: string;
    price: number;
    imei?: string;
    hasBilling?: boolean;
    billNumber?: string;
    description: string;
  }) {
    await this.helpers.waitForVisible('select[name="brandId"], select[id*="brand"]');

    await this.brandSelect.selectOption({ label: data.brand });
    await this.page.waitForTimeout(500); // Wait for model options

    await this.modelSelect.selectOption({ label: data.model });
    await this.titleInput.fill(data.title);
    await this.ramSelect.selectOption({ label: data.ram });
    await this.storageSelect.selectOption({ label: data.storage });
    await this.conditionSelect.selectOption({ label: data.condition });
    await this.priceInput.fill(data.price.toString());

    if (data.imei) {
      await this.imeiInput.fill(data.imei);
    }

    if (data.hasBilling) {
      await this.hasBillingCheckbox.check();
      if (data.billNumber) {
        await this.billNumberInput.fill(data.billNumber);
      }
    }

    await this.descriptionTextarea.fill(data.description);
  }

  async submitSellForm() {
    await this.submitButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async uploadImages(filePaths: string[]) {
    await this.imageUploadInput.setInputFiles(filePaths);
    await this.page.waitForTimeout(2000); // Wait for upload
  }

  async setShopLocation(address: string) {
    await this.helpers.waitForVisible('input[placeholder*="Search" i], input[placeholder*="Address" i]');
    await this.searchAddressInput.fill(address);
    await this.page.waitForTimeout(1000);
    await this.page.keyboard.press('Enter');
    await this.page.waitForTimeout(2000);
    await this.confirmLocationButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async gotoMobiles() {
    await this.helpers.waitForPageLoad('/mobiles');
  }

  async gotoOrders() {
    await this.helpers.waitForPageLoad('/orders');
  }

  async gotoAccount() {
    await this.helpers.waitForPageLoad('/account');
  }

  async gotoRewards() {
    await this.helpers.waitForPageLoad('/rewards');
  }

  // --- Assertions ---

  async assertDisplayModeNoPrices() {
    const html = await this.page.content();
    // Should not contain INR currency format with wholesale prices
    expect(html).not.toMatch(/₹\s?\d{3,}/);
  }

  async assertOnSellPage() {
    await expect(this.page).toHaveURL(/\/sell/);
    await expect(this.sellForm).toBeVisible();
  }

  async assertOnMobilesPage() {
    await expect(this.page).toHaveURL(/\/mobiles/);
    await expect(this.productCards.first()).toBeVisible({ timeout: 10000 });
  }

  async assertOnOrdersPage() {
    await expect(this.page).toHaveURL(/\/orders/);
  }

  async assertOnAccountPage() {
    await expect(this.page).toHaveURL(/\/account/);
  }

  async assertOnRewardsPage() {
    await expect(this.page).toHaveURL(/\/rewards/);
  }

  async assertProductListed(title: string) {
    await expect(this.page.locator(`text=${title}`).first()).toBeVisible({ timeout: 10000 });
  }

  async assertIMEIFieldPresent() {
    await expect(this.imeiInput).toBeVisible();
    await expect(this.imeiInput).toHaveAttribute('maxlength', '15');
  }

  async assertNoWholesalePricesInDisplay() {
    const displayHtml = await this.page.locator('main').innerHTML();
    // Check for price patterns that indicate wholesale pricing
    expect(displayHtml).not.toMatch(/cost|wholesale|margin|profit/i);
  }
}