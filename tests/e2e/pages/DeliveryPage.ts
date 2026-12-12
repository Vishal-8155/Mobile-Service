import { Page, Locator, expect } from '@playwright/test';
import { TestHelpers } from '../utils/test-helpers';

export class DeliveryPage {
  readonly helpers: TestHelpers;

  constructor(readonly page: Page) {
    this.helpers = new TestHelpers(page);
  }

  // Login
  get identifierInput() { return this.page.locator('input[name="identifier"], input[type="text"]').first(); }
  get passwordInput() { return this.page.locator('input[name="password"], input[type="password"]').first(); }
  get loginButton() { return this.page.locator('button[type="submit"]'); }

  // Dashboard Tabs
  get assignedTab() { return this.page.locator('[role="tab"]:has-text("Assigned"), button:has-text("Assigned")').first(); }
  get inProgressTab() { return this.page.locator('[role="tab"]:has-text("In Progress"), button:has-text("In Progress")').first(); }
  get returnsTab() { return this.page.locator('[role="tab"]:has-text("Returns"), button:has-text("Returns")').first(); }
  get deliveredTab() { return this.page.locator('[role="tab"]:has-text("Delivered"), button:has-text("Delivered")').first(); }

  // Online/Offline Toggle
  get dutyToggle() { return this.page.locator('[role="switch"], button:has-text("Online"), button:has-text("Offline")').first(); }
  get onlineIndicator() { return this.page.locator('text=Online, .online-badge, [data-status="online"]').first(); }
  get offlineIndicator() { return this.page.locator('text=Offline, .offline-badge, [data-status="offline"]').first(); }

  // Order Cards
  get orderCards() { return this.page.locator('[data-testid="order-card"], .order-card, article:has-text("Order")').first(); }
  orderCardByIndex(index: number) { return this.orderCards.nth(index); }

  // Order Detail
  get orderDetailView() { return this.page.locator('[data-testid="order-detail"], .order-detail').first(); }
  get sellerName() { return this.page.locator('[data-testid="seller-name"], .seller-name').first(); }
  get sellerAddress() { return this.page.locator('[data-testid="seller-address"], .seller-address').first(); }
  get sellerPhone() { return this.page.locator('[data-testid="seller-phone"], .seller-phone').first(); }
  get buyerName() { return this.page.locator('[data-testid="buyer-name"], .buyer-name').first(); }
  get buyerAddress() { return this.page.locator('[data-testid="buyer-address"], .buyer-address').first(); }
  get buyerPhone() { return this.page.locator('[data-testid="buyer-phone"], .buyer-phone').first(); }
  get productInfo() { return this.page.locator('[data-testid="product-info"], .product-info').first(); }
  get codAmount() { return this.page.locator('[data-testid="cod-amount"], .cod-amount, text=/COD|Cash on Delivery/i').first(); }

  // Map/Navigation
  get mapContainer() { return this.page.locator('[data-testid="map"], .leaflet-container, #map').first(); }
  get navigateToSellerButton() { return this.page.locator('button:has-text("Navigate to Seller"), a:has-text("Navigate to Seller")').first(); }
  get navigateToBuyerButton() { return this.page.locator('button:has-text("Navigate to Buyer"), a:has-text("Navigate to Buyer")').first(); }

  // OTP Verification
  get pickupOtpInput() { return this.page.locator('input[name="pickupOtp"], input[placeholder*="Pickup OTP" i]').first(); }
  get handoverOtpInput() { return this.page.locator('input[name="handoverOtp"], input[placeholder*="Handover OTP" i]').first(); }
  get returnPickupOtpInput() { return this.page.locator('input[name="returnPickupOtp"], input[placeholder*="Return Pickup OTP" i]').first(); }
  get verifyPickupButton() { return this.page.locator('button:has-text("Verify Pickup"), button:has-text("Verify Pickup OTP")').first(); }
  get verifyHandoverButton() { return this.page.locator('button:has-text("Verify Handover"), button:has-text("Verify Handover OTP")').first(); }
  get verifyReturnPickupButton() { return this.page.locator('button:has-text("Verify Return Pickup"), button:has-text("Verify Return OTP")').first(); }

  // 4-Point Pickup Inspection Checklist
  get inspectionChecklist() { return this.page.locator('[data-testid="inspection-checklist"], .inspection-checklist').first(); }
  get icloudOffCheckbox() { return this.page.locator('input[name="icloudOff"], input[id*="icloud"]').first(); }
  get frpOffCheckbox() { return this.page.locator('input[name="frpOff"], input[id*="frp"]').first(); }
  get mdmOffCheckbox() { return this.page.locator('input[name="mdmOff"], input[id*="mdm"]').first(); }
  get emiOffCheckbox() { return this.page.locator('input[name="emiOff"], input[id*="emi"]').first(); }
  get powersOnCheckbox() { return this.page.locator('input[name="powersOn"], input[id*="power"]').first(); }
  get conditionMatchCheckbox() { return this.page.locator('input[name="conditionMatch"], input[id*="condition"]').first(); }
  get imeiMatchCheckbox() { return this.page.locator('input[name="imeiMatch"], input[id*="imei"]').first(); }

  // Photo Capture
  get capturePhotoButton() { return this.page.locator('button:has-text("Capture Photo"), button:has-text("Take Photo")').first(); }
  get photoInput() { return this.page.locator('input[type="file"][accept*="image"], input[capture="environment"]').first(); }
  get photoPreview() { return this.page.locator('[data-testid="photo-preview"], .photo-preview img').first(); }
  get retakePhotoButton() { return this.page.locator('button:has-text("Retake"), button:has-text("Re-capture")').first(); }

  // Actions
  get acceptOrderButton() { return this.page.locator('button:has-text("Accept"), button:has-text("Accept Order")').first(); }
  get startPickupButton() { return this.page.locator('button:has-text("Start Pickup"), button:has-text("Out for Pickup")').first(); }
  get completePickupButton() { return this.page.locator('button:has-text("Complete Pickup"), button:has-text("Mark Collected")').first(); }
  get startDeliveryButton() { return this.page.locator('button:has-text("Start Delivery"), button:has-text("Out for Delivery")').first(); }
  get completeDeliveryButton() { return this.page.locator('button:has-text("Complete Delivery"), button:has-text("Mark Delivered")').first(); }
  get collectCodButton() { return this.page.locator('button:has-text("Collect COD"), button:has-text("Mark COD Collected")').first(); }

  // Return Flow
  get returnOrderCards() { return this.page.locator('[data-testid="return-order-card"], .return-order-card').first(); }
  get returnCapturePhotoButton() { return this.page.locator('button:has-text("Capture Return Photo")').first(); }
  get returnPhotoInput() { return this.page.locator('input[type="file"][accept*="image"]').first(); }

  // Profile
  get profileLink() { return this.page.locator('a[href="/delivery/profile"], nav a:has-text("Profile")').first(); }
  get profileName() { return this.page.locator('[data-testid="profile-name"], .profile-name').first(); }
  get profilePhone() { return this.page.locator('[data-testid="profile-phone"], .profile-phone').first(); }
  get profileBloodGroup() { return this.page.locator('[data-testid="profile-blood-group"], .profile-blood-group').first(); }
  get profileEmergencyContact() { return this.page.locator('[data-testid="profile-emergency"], .profile-emergency').first(); }
  get profileLivePhoto() { return this.page.locator('[data-testid="profile-live-photo"], .profile-live-photo img').first(); }
  get editProfileButton() { return this.page.locator('button:has-text("Edit Profile")').first(); }
  get saveProfileButton() { return this.page.locator('button[type="submit"]:has-text("Save")').first(); }

  // Notifications/Push
  get enablePushButton() { return this.page.locator('button:has-text("Enable Notifications"), button:has-text("Allow Notifications")').first(); }
  get pushStatus() { return this.page.locator('[data-testid="push-status"], .push-status').first(); }

  // --- Actions ---

  async gotoLogin() {
    await this.helpers.waitForPageLoad('/delivery/login');
  }

  async login(username: string, password: string) {
    if (this.page.url() === 'about:blank') {
      await this.helpers.waitForPageLoad('/delivery');
    }
    if (this.page.url().includes('/delivery/login')) {
      await this.identifierInput.fill(username);
      await this.passwordInput.fill(password);
      await this.helpers.waitForTurnstile();
      await this.loginButton.click();
      await this.page.waitForURL((u) => !u.pathname.includes('/delivery/login'), { timeout: 15000 });
    }
  }

  async toggleDuty(online: boolean) {
    const isOnline = await this.onlineIndicator.isVisible({ timeout: 3000 }).catch(() => false);
    if (isOnline !== online) {
      await this.dutyToggle.click();
      await this.page.waitForTimeout(1000);
      if (online) {
        await expect(this.onlineIndicator).toBeVisible({ timeout: 5000 });
      } else {
        await expect(this.offlineIndicator).toBeVisible({ timeout: 5000 });
      }
    }
  }

  async gotoAssignedTab() {
    await this.assignedTab.click();
    await this.page.waitForLoadState('networkidle');
  }

  async gotoInProgressTab() {
    await this.inProgressTab.click();
    await this.page.waitForLoadState('networkidle');
  }

  async gotoReturnsTab() {
    await this.returnsTab.click();
    await this.page.waitForLoadState('networkidle');
  }

  async gotoDeliveredTab() {
    await this.deliveredTab.click();
    await this.page.waitForLoadState('networkidle');
  }

  async openOrder(index: number = 0) {
    await this.orderCards.nth(index).click();
    await this.helpers.waitForVisible('[data-testid="order-detail"], .order-detail');
  }

  async openReturnOrder(index: number = 0) {
    await this.returnOrderCards.nth(index).click();
    await this.helpers.waitForVisible('[data-testid="order-detail"], .order-detail');
  }

  async acceptOrder() {
    await this.acceptOrderButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/accepted/i);
  }

  async startPickup() {
    await this.startPickupButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/pickup|out for pickup/i);
  }

  async completePickupInspection(checks: {
    icloudOff: boolean;
    frpOff: boolean;
    mdmOff: boolean;
    emiOff: boolean;
    powersOn: boolean;
    conditionMatch: boolean;
    imeiMatch: boolean;
  }) {
    if (checks.icloudOff) await this.icloudOffCheckbox.check();
    if (checks.frpOff) await this.frpOffCheckbox.check();
    if (checks.mdmOff) await this.mdmOffCheckbox.check();
    if (checks.emiOff) await this.emiOffCheckbox.check();
    if (checks.powersOn) await this.powersOnCheckbox.check();
    if (checks.conditionMatch) await this.conditionMatchCheckbox.check();
    if (checks.imeiMatch) await this.imeiMatchCheckbox.check();

    await this.helpers.waitForToast(/inspection complete|ready to verify/i);
  }

  async capturePickupPhoto(filePath: string) {
    await this.capturePhotoButton.click();
    await this.photoInput.setInputFiles(filePath);
    await this.page.waitForTimeout(2000);
    await expect(this.photoPreview).toBeVisible({ timeout: 5000 });
  }

  async verifyPickupOtp(otp: string) {
    await this.pickupOtpInput.fill(otp);
    await this.verifyPickupButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/verified|pickup verified/i);
  }

  async verifyHandoverOtp(otp: string) {
    await this.handoverOtpInput.fill(otp);
    await this.verifyHandoverButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/verified|handover verified|completed/i);
  }

  async verifyReturnPickupOtp(otp: string) {
    await this.returnPickupOtpInput.fill(otp);
    await this.verifyReturnPickupButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/verified|return pickup verified/i);
  }

  async startDelivery() {
    await this.startDeliveryButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/delivery started|out for delivery/i);
  }

  async collectCod() {
    await this.collectCodButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/cod collected|cash collected/i);
  }

  async completeDelivery() {
    await this.completeDeliveryButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/delivered|completed/i);
  }

  async captureReturnPhoto(filePath: string) {
    await this.returnCapturePhotoButton.click();
    await this.returnPhotoInput.setInputFiles(filePath);
    await this.page.waitForTimeout(2000);
    await expect(this.photoPreview).toBeVisible({ timeout: 5000 });
  }

  async gotoProfile() {
    await this.profileLink.click();
    await this.page.waitForLoadState('networkidle');
  }

  async updateProfile(data: Partial<{
    name: string;
    phone: string;
    bloodGroup: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }>) {
    await this.editProfileButton.click();
    if (data.name) await this.page.locator('input[name="name"]').fill(data.name);
    if (data.phone) await this.page.locator('input[name="phone"]').fill(data.phone);
    if (data.bloodGroup) await this.page.locator('select[name="bloodGroup"]').selectOption({ label: data.bloodGroup });
    if (data.emergencyContactName) await this.page.locator('input[name="emergencyContactName"]').fill(data.emergencyContactName);
    if (data.emergencyContactPhone) await this.page.locator('input[name="emergencyContactPhone"]').fill(data.emergencyContactPhone);
    await this.saveProfileButton.click();
    await this.page.waitForLoadState('networkidle');
    await this.helpers.waitForToast(/profile updated|saved/i);
  }

  async enablePushNotifications() {
    if (await this.enablePushButton.isVisible({ timeout: 3000 })) {
      await this.enablePushButton.click();
      await this.page.waitForTimeout(2000);
      // Handle browser permission prompt if needed
      await this.helpers.waitForToast(/notifications enabled|push enabled/i);
    }
  }

  // --- Assertions ---

  async assertOnDeliveryDashboard() {
    await expect(this.page).toHaveURL(/\/delivery$/);
    await expect(this.dutyToggle).toBeVisible({ timeout: 10000 });
  }

  async assertOnAssignedTab() {
    await expect(this.assignedTab).toHaveAttribute('aria-selected', 'true');
  }

  async assertOnInProgressTab() {
    await expect(this.inProgressTab).toHaveAttribute('aria-selected', 'true');
  }

  async assertOnReturnsTab() {
    await expect(this.returnsTab).toHaveAttribute('aria-selected', 'true');
  }

  async assertOnDeliveredTab() {
    await expect(this.deliveredTab).toHaveAttribute('aria-selected', 'true');
  }

  async assertOrderVisible(orderId: string) {
    await expect(this.page.locator(`text=${orderId}`).first()).toBeVisible({ timeout: 10000 });
  }

  async assertSellerDetailsVisible() {
    await expect(this.sellerName).toBeVisible();
    await expect(this.sellerAddress).toBeVisible();
    await expect(this.sellerPhone).toBeVisible();
  }

  async assertBuyerDetailsHidden() {
    await expect(this.buyerName).not.toBeVisible();
    await expect(this.buyerAddress).not.toBeVisible();
    await expect(this.buyerPhone).not.toBeVisible();
  }

  async assertBuyerDetailsVisible() {
    await expect(this.buyerName).toBeVisible();
    await expect(this.buyerAddress).toBeVisible();
    await expect(this.buyerPhone).toBeVisible();
  }

  async assertCodAmountVisible() {
    await expect(this.codAmount).toBeVisible();
    const text = await this.codAmount.textContent();
    expect(text).toMatch(/₹\s?\d+/);
  }

  async assertInspectionChecklistVisible() {
    await expect(this.inspectionChecklist).toBeVisible();
    await expect(this.icloudOffCheckbox).toBeVisible();
    await expect(this.frpOffCheckbox).toBeVisible();
    await expect(this.mdmOffCheckbox).toBeVisible();
    await expect(this.emiOffCheckbox).toBeVisible();
    await expect(this.powersOnCheckbox).toBeVisible();
    await expect(this.conditionMatchCheckbox).toBeVisible();
    await expect(this.imeiMatchCheckbox).toBeVisible();
  }

  async assertOrderStatus(status: string) {
    await expect(this.page.locator(`text=${status}`).first()).toBeVisible({ timeout: 5000 });
  }

  async assertOnlineStatus() {
    await expect(this.onlineIndicator).toBeVisible();
  }

  async assertOfflineStatus() {
    await expect(this.offlineIndicator).toBeVisible();
  }

  async assertProfileLoaded() {
    await expect(this.profileName).toBeVisible();
    await expect(this.profilePhone).toBeVisible();
  }
}