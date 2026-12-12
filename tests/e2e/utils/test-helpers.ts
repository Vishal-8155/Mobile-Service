import { Page, Locator, expect } from '@playwright/test';

export class TestHelpers {
  constructor(private page: Page) {}

  /**
   * Wait for page to be fully loaded (network idle + DOM ready)
   */
  async waitForPageLoad(path: string, options: { timeout?: number } = {}) {
    await this.page.goto(path, { waitUntil: 'load', timeout: options.timeout || 30000 });
    await this.page.waitForLoadState('domcontentloaded');
  }

  async waitForTurnstile() {
    if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return;
    await this.page.waitForFunction(
      () => {
        const el = document.querySelector('input[name="cf-turnstile-response"]');
        return Boolean(el && el.getAttribute('value'));
      },
      { timeout: 15000 }
    );
  }

  /**
   * Fill form field with multiple selector fallbacks
   */
  async fillField(selectors: string | string[], value: string) {
    const selectorArray = Array.isArray(selectors) ? selectors : [selectors];
    let filled = false;

    for (const selector of selectorArray) {
      try {
        await this.page.fill(selector, value, { timeout: 5000 });
        filled = true;
        break;
      } catch {
        continue;
      }
    }

    if (!filled) {
      throw new Error(`Could not fill field with any selector: ${selectorArray.join(', ')}`);
    }
  }

  /**
   * Click element with multiple selector fallbacks
   */
  async clickElement(selectors: string | string[], options: { force?: boolean; timeout?: number } = {}) {
    const selectorArray = Array.isArray(selectors) ? selectors : [selectors];
    let clicked = false;

    for (const selector of selectorArray) {
      try {
        await this.page.click(selector, { force: options.force, timeout: options.timeout || 5000 });
        clicked = true;
        break;
      } catch {
        continue;
      }
    }

    if (!clicked) {
      throw new Error(`Could not click element with any selector: ${selectorArray.join(', ')}`);
    }
  }

  /**
   * Wait for element to be visible
   */
  async waitForVisible(selector: string, timeout = 10000) {
    await this.page.waitForSelector(selector, { state: 'visible', timeout });
  }

  /**
   * Wait for element to be hidden
   */
  async waitForHidden(selector: string, timeout = 10000) {
    await this.page.waitForSelector(selector, { state: 'hidden', timeout });
  }

  /**
   * Get text content safely
   */
  async getText(selector: string): Promise<string> {
    const element = this.page.locator(selector).first();
    await element.waitFor({ state: 'attached', timeout: 5000 });
    return (await element.textContent()) || '';
  }

  /**
   * Check if element exists in DOM
   */
  async exists(selector: string): Promise<boolean> {
    const count = await this.page.locator(selector).count();
    return count > 0;
  }

  /**
   * Take screenshot with timestamp
   */
  async screenshot(name: string) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    await this.page.screenshot({
      path: `test-results/screenshots/${name}-${timestamp}.png`,
      fullPage: true,
    });
  }

  /**
   * Wait for API response
   */
  async waitForApiResponse(urlPattern: string | RegExp, timeout = 15000) {
    return this.page.waitForResponse(
      (response) => {
        const url = response.url();
        return typeof urlPattern === 'string' ? url.includes(urlPattern) : urlPattern.test(url);
      },
      { timeout }
    );
  }

  /**
   * Assert no console errors (optional - can be strict)
   */
  async assertNoConsoleErrors(ignorePatterns: RegExp[] = []) {
    const errors: string[] = [];
    this.page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!ignorePatterns.some((p) => p.test(text))) {
          errors.push(text);
        }
      }
    });

    // Return function to check at end of test
    return () => {
      if (errors.length > 0) {
        throw new Error(`Console errors detected:\n${errors.join('\n')}`);
      }
    };
  }

  /**
   * Wait for toast/notification
   */
  async waitForToast(message?: string | RegExp, timeout = 10000) {
    const base = this.page.locator('[role="alert"], [role="status"], .toast, .notification, .alert');
    const target = message ? base.filter({ hasText: message }) : base;

    const toast = target.first();
    await toast.waitFor({ state: 'visible', timeout });
    return await toast.textContent();
  }

  /**
   * Navigate and wait for navigation
   */
  async navigateAndWait(path: string, waitForSelector?: string) {
    await this.page.goto(path, { waitUntil: 'networkidle' });
    if (waitForSelector) {
      await this.waitForVisible(waitForSelector);
    }
  }
}

/**
 * Generate unique test data
 */
export function generateTestData() {
  const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return {
    phone: `98${Math.floor(Math.random() * 9000000000) + 1000000000}`,
    email: `test${suffix}@example.com`,
    username: `user${suffix}`,
    imei: generateValidIMEI(),
    pin: '1234',
  };
}

/**
 * Generate valid 15-digit IMEI with Luhn checksum
 */
export function generateValidIMEI(): string {
  // Generate 14 random digits
  let imei = '';
  for (let i = 0; i < 14; i++) {
    imei += Math.floor(Math.random() * 10).toString();
  }

  // Calculate Luhn checksum
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    let digit = parseInt(imei[13 - i], 10);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  const checkDigit = (10 - (sum % 10)) % 10;

  return imei + checkDigit;
}

/**
 * Validate IMEI format
 */
export function validateIMEI(imei: string): boolean {
  if (!/^\d{15}$/.test(imei)) return false;

  // Luhn check
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let digit = parseInt(imei[14 - i], 10);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/**
 * Wait for element with retry
 */
export async function waitForElementWithRetry(
  page: Page,
  selector: string,
  maxRetries = 3,
  retryDelay = 1000
): Promise<Locator> {
  let lastError: Error | null = null;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const element = page.locator(selector).first();
      await element.waitFor({ state: 'visible', timeout: 5000 });
      return element;
    } catch (error) {
      lastError = error as Error;
      if (i < maxRetries - 1) {
        await page.waitForTimeout(retryDelay);
      }
    }
  }

  throw lastError || new Error(`Element not found after ${maxRetries} retries: ${selector}`);
}

/**
 * Click with verification
 */
export async function clickAndVerify(
  page: Page,
  selector: string,
  verification: { url?: string; text?: string; selector?: string },
  timeout = 10000
) {
  await page.click(selector, { timeout: 5000 });

  if (verification.url) {
    await page.waitForURL(new RegExp(verification.url), { timeout });
  }
  if (verification.text) {
    await expect(page.locator('body')).toContainText(verification.text, { timeout });
  }
  if (verification.selector) {
    await page.waitForSelector(verification.selector, { state: 'visible', timeout });
  }
}

/**
 * Format INR currency for assertions
 */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}