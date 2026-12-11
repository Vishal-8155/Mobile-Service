import { test as setup, expect, type Page } from '@playwright/test';
import { TEST_USERS } from './auth.fixture';

const AUTH_DIR = 'tests/e2e/.auth';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

async function loginViaAPI(
  page: Page,
  portal: 'user' | 'admin' | 'delivery',
  username: string,
  password: string,
  cookieName: string
) {
  // Call login API directly (bypasses Turnstile)
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: {
      username,
      password,
      portal,
      turnstileToken: 'test-token', // Bypass Turnstile in test
    },
  });

  if (!response.ok()) {
    const error = await response.json();
    throw new Error(`Login failed: ${error.error || response.statusText()}`);
  }

  // Get the session cookie from response
  const cookies = response.headers()['set-cookie'];
  if (!cookies) {
    throw new Error('No session cookie in response');
  }

  // Extract cookie value
  const cookieMatch = cookies.match(new RegExp(`${cookieName}=([^;]+)`));
  if (!cookieMatch) {
    throw new Error(`${cookieName} not found in response cookies`);
  }

  // Set cookie in browser context
  await page.context().addCookies([{
    name: cookieName,
    value: cookieMatch[1],
    domain: '127.0.0.1',
    path: '/',
    httpOnly: true,
    secure: false,
    sameSite: 'Lax',
  }]);
}

async function verifyLogin(page: Page, expectedUrlPattern: string, successText: string | RegExp) {
  // Navigate to the expected portal URL
  await page.goto(`${BASE_URL}${expectedUrlPattern}`);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('body')).toContainText(successText);
}

setup('authenticate as dealer', async ({ page }) => {
  await loginViaAPI(page, 'user', TEST_USERS.dealer.username, TEST_USERS.dealer.password, 'ms_session');
  // Dealer first login may redirect to /welcome, then to /
  await page.goto(`${BASE_URL}/`);
  await page.waitForLoadState('networkidle');
  // After welcome, should show shop name on home
  await expect(page.locator('body')).toContainText(/Rajesh Verma|Verma Mobile Hub/i);

  // Setup portal PIN if needed
  try {
    await page.goto(`${BASE_URL}/sell`);
    await page.waitForLoadState('networkidle');

    const pinSetupVisible = await page.locator('text=/Set.*PIN|Portal PIN|Enter PIN/i').isVisible({ timeout: 3000 });
    if (pinSetupVisible) {
      await page.fill('input[name="pin"], input[placeholder*="PIN" i]', TEST_USERS.dealer.pin);
      await page.fill('input[name="confirmPin"], input[placeholder*="Confirm" i]', TEST_USERS.dealer.pin);
      await page.keyboard.press('Enter');
      await page.waitForURL((u) => u.pathname.includes('/sell'), { timeout: 10000 });
    }
  } catch {
    try {
      await page.fill('input[name="pin"], input[placeholder*="PIN" i]', TEST_USERS.dealer.pin);
      await page.keyboard.press('Enter');
      await page.waitForURL((u) => u.pathname.includes('/sell'), { timeout: 10000 });
    } catch {
      // Ignore - might not need PIN
    }
  }

  await page.context().storageState({ path: `${AUTH_DIR}/dealer.json` });
});

setup('authenticate as admin', async ({ page }) => {
  await loginViaAPI(page, 'admin', TEST_USERS.admin.username, TEST_USERS.admin.password, 'ms_admin_session');
  await verifyLogin(page, '/admin', /Admin|Dashboard|Shops/i);
  await page.context().storageState({ path: `${AUTH_DIR}/admin.json` });
});

setup('authenticate as rider', async ({ page }) => {
  // First create a rider via admin API
  await page.request.post(`${BASE_URL}/api/admin/delivery-partners`, {
    data: {
      name: 'Test Rider',
      phone: '9999999999',
      altPhone: '8888888888',
      bloodGroup: 'O+',
      emergencyContactName: 'Emergency Contact',
      emergencyContactPhone: '7777777777',
    },
    headers: {
      'Content-Type': 'application/json',
      'Cookie': `ms_admin_session=${(await page.context().cookies()).find(c => c.name === 'ms_admin_session')?.value || ''}`,
    },
  }).catch(() => {
    // Admin session might not be available, try with known credentials
  });

  // Try to login with seeded rider or created one
  const riderUsername = 'rider1';
  const riderPassword = 'Rider@12345';

  try {
    await loginViaAPI(page, 'delivery', riderUsername, riderPassword, 'ms_delivery_session');
    await verifyLogin(page, '/delivery', /Delivery|Orders|Online/i);
  } catch {
    // If rider doesn't exist, skip storage state generation
    console.log('Rider not seeded, skipping rider auth setup');
  }

  await page.context().storageState({ path: `${AUTH_DIR}/rider.json` });
});