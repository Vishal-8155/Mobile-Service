import { test as base, type Page, type BrowserContext } from '@playwright/test';

// Extend base test with authenticated contexts
interface AuthFixtures {
  dealerPage: Page;
  adminPage: Page;
  riderPage: Page;
  dealerContext: BrowserContext;
  adminContext: BrowserContext;
  riderContext: BrowserContext;
}

export const test = base.extend<AuthFixtures>({
  // Dealer (shop owner) authenticated session
  dealerContext: async ({ browser }, provide) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 800 },
      storageState: 'tests/e2e/.auth/dealer.json',
    });
    await provide(context);
    await context.close();
  },

  dealerPage: async ({ dealerContext }, provide) => {
    const page = await dealerContext.newPage();
    await provide(page);
    await page.close();
  },

  // Admin authenticated session
  adminContext: async ({ browser }, provide) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      storageState: 'tests/e2e/.auth/admin.json',
    });
    await provide(context);
    await context.close();
  },

  adminPage: async ({ adminContext }, provide) => {
    const page = await adminContext.newPage();
    await provide(page);
    await page.close();
  },

  // Rider (delivery partner) authenticated session
  riderContext: async ({ browser }, provide) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 800 },
      storageState: 'tests/e2e/.auth/rider.json',
    });
    await provide(context);
    await context.close();
  },

  riderPage: async ({ riderContext }, provide) => {
    const page = await riderContext.newPage();
    await provide(page);
    await page.close();
  },
});

// Test data constants
export const TEST_USERS = {
  dealer: {
    username: process.env.QA_DEALER_USER || 'verma',
    password: process.env.QA_DEALER_PASS || 'Shop@12345',
    pin: process.env.QA_DEALER_PIN || '1234',
    portal: 'marketplace',
    loginPath: '/login',
    cookie: 'ms_session',
  },
  admin: {
    username: process.env.QA_ADMIN_USER || 'superadmin',
    password: process.env.QA_ADMIN_PASS || 'Admin@12345',
    portal: 'admin',
    loginPath: '/admin/login',
    cookie: 'ms_admin_session',
  },
  rider: {
    username: process.env.QA_RIDER_USER || 'rider1',
    password: process.env.QA_RIDER_PASS || 'Rider@12345',
    portal: 'delivery',
    loginPath: '/delivery/login',
    cookie: 'ms_delivery_session',
  },
} as const;

export const PORTAL_URLS = {
  marketplace: '/',
  admin: '/admin',
  delivery: '/delivery',
} as const;
