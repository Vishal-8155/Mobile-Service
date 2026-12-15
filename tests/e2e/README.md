# TRADe E2E Test Suite

Comprehensive Playwright E2E tests for all three portals with click-by-click user journeys.

## Structure

```
tests/e2e/
├── playwright.config.ts          # Playwright configuration
├── README.md                     # This file
├── fixtures/
│   ├── auth.fixture.ts           # Auth fixtures & test data
│   └── auth.setup.ts             # Storage state generation
├── pages/
│   ├── MarketplacePage.ts        # Marketplace/Dealer page object
│   ├── AdminPage.ts              # Admin portal page object
│   └── DeliveryPage.ts           # Delivery rider page object
├── utils/
│   └── test-helpers.ts           # Common utilities & helpers
├── marketplace.spec.ts           # Marketplace portal tests
├── admin.spec.ts                 # Admin portal tests
├── delivery.spec.ts              # Delivery portal tests
├── cross-portal.spec.ts          # Cross-portal integration tests
└── .auth/                        # Storage states (generated)
    ├── dealer.json
    ├── admin.json
    └── rider.json
```

## Quick Start

### Prerequisites

1. **Local database running:**
   ```bash
   npm run db:local
   npx prisma migrate dev
   npx prisma db seed
   ```

2. **Dev server running:**
   ```bash
   npm run dev
   ```

3. **Install Playwright browsers:**
   ```bash
   npx playwright install --with-deps chromium
   ```

### Run Tests

```bash
# All tests
npx playwright test

# Specific portal
npx playwright test marketplace.spec.ts
npx playwright test admin.spec.ts
npx playwright test delivery.spec.ts

# Cross-portal integration
npx playwright test cross-portal.spec.ts

# With UI mode
npx playwright test --ui

# Headed mode (watch browser)
npx playwright test --headed

# Specific project (mobile/desktop)
npx playwright test --project=mobile-chromium
npx playwright test --project=desktop-chromium
```

### Generate Auth Storage States

```bash
# Run auth setup (requires seeded DB)
npx playwright test --project=auth-setup
# Or
npx playwright test tests/e2e/fixtures/auth.setup.ts
```

### Test Against Staging/Production

```bash
# Set BASE_URL and allow staging
BASE_URL=https://trade-mobiles.vercel.app ALLOW_STAGING_E2E=1 npx playwright test

# For admin portal
BASE_URL=https://trade-mobiles-admin.vercel.app ALLOW_STAGING_E2E=1 npx playwright test admin.spec.ts

# For delivery portal
BASE_URL=https://trade-mobiles-rider.vercel.app ALLOW_STAGING_E2E=1 npx playwright test delivery.spec.ts
```

## Test Accounts (Seeded)

| Portal | Username | Password | Role |
|--------|----------|----------|------|
| Marketplace | `verma` | `Shop@12345` | Shop Dealer |
| Marketplace | `nair` | `Shop@12345` | Shop Dealer |
| Marketplace | `singh` | `Shop@12345` | Shop Dealer |
| Admin | `superadmin` | `Admin@12345` | Super Admin |
| Admin | `harish` | `Harish@5657` | Super Admin |
| Admin | `subham7571` | `Subham@83019` | Owner |
| Admin | `vishal8155` | `Vishal@83019` | Owner |
| Delivery | `rider1` | `Rider@12345` | Rider (create via admin) |

> **Note:** Rider accounts must be created via Admin → Riders → Add Rider before testing delivery portal.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `BASE_URL` | `http://127.0.0.1:3000` | Target URL for tests |
| `QA_DEALER_USER` | `verma` | Dealer login username |
| `QA_DEALER_PASS` | `Shop@12345` | Dealer login password |
| `QA_DEALER_PIN` | `1234` | Dealer Portal PIN |
| `QA_ADMIN_USER` | `superadmin` | Admin login username |
| `QA_ADMIN_PASS` | `Admin@12345` | Admin login password |
| `QA_RIDER_USER` | `rider1` | Rider login username |
| `QA_RIDER_PASS` | `Rider@12345` | Rider login password |
| `ALLOW_STAGING_E2E` | `0` | Set to `1` to allow non-local URLs |

## Test Categories

### Marketplace Portal (`marketplace.spec.ts`)
- **Display Mode** - Unauthenticated browsing, no wholesale prices
- **Authentication** - Login, OTP, Portal PIN
- **Sell Flow** - Form validation, IMEI, images, billing
- **Shop Location** - Map integration
- **Orders** - List, detail, cancellation
- **Account & Rewards** - Profile, progress
- **Accessibility** - Headers, CSP, keyboard nav, ARIA

### Admin Portal (`admin.spec.ts`)
- **Authentication** - Login with Turnstile
- **Navigation** - Sidebar, all sections
- **Shops** - CRUD, search, filter, PIN reset, toggle active
- **Riders** - CRUD, online status, assignment
- **Listings** - Approve/reject, filter
- **Orders** - Filter, cancel, assign rider
- **Returns** - Approve/reject, assign rider
- **Tracking** - Live OTP orders
- **Reports** - Revenue, profit split (Owner only)
- **Super Admins** - Management (Owner only)
- **Clean Inventory** - Dangerous operation (Owner only)
- **Security** - CSP, keyboard nav, ARIA

### Delivery Portal (`delivery.spec.ts`)
- **Authentication** - Login
- **Duty Toggle** - Online/Offline
- **Tabs** - Assigned, In Progress, Returns, Delivered
- **Pickup Flow** - Accept, start, 4-point inspection, photo, OTP
- **Handover Flow** - Start delivery, COD, OTP, complete
- **Return Flow** - Photo, OTP
- **Profile** - View, edit, push notifications
- **Map** - Navigation to seller/buyer
- **Security** - Buyer privacy before pickup OTP

### Cross-Portal (`cross-portal.spec.ts`)
- **Full Order Lifecycle** - Dealer → Admin → Buyer → Rider
- **Return Flow** - Buyer → Admin → Rider
- **Data Consistency** - Shop/order data across portals
- **Security Boundaries** - Portal isolation
- **Real-time Updates** - Push notifications, status sync

## Page Object Pattern

Each portal has a Page Object class with:
- **Selectors** - Getter properties for all UI elements
- **Actions** - High-level user interactions (login, fillForm, clickButton)
- **Assertions** - Verification methods (assertOnPage, assertElementVisible)

Example:
```typescript
const marketplace = new MarketplacePage(page);
await marketplace.login('verma', 'Shop@12345');
await marketplace.fillSellForm({...});
await marketplace.assertOnSellPage();
```

## Best Practices

1. **Use Page Objects** - Never use raw selectors in tests
2. **Wait for networkidle** - After navigation and submissions
3. **Handle dynamic content** - Use `waitForVisible` with retries
4. **Test data isolation** - Use `generateTestData()` for unique values
5. **Screenshot on failure** - Automatic via Playwright config
6. **No hardcoded waits** - Use `waitForSelector`, `waitForURL`, `waitForResponse`
7. **Cleanup** - Storage states in `.auth/` are auto-generated

## CI/CD Integration

```yaml
# .github/workflows/e2e.yml
- name: Run E2E Tests
  run: |
    npm run db:local &
    npx prisma migrate dev
    npx prisma db seed
    npm run build
    npm run start &
    npx playwright install --with-deps chromium
    npx playwright test
```

## Troubleshooting

### Tests timeout
- Increase timeout in `playwright.config.ts`
- Check if dev server is running: `curl http://127.0.0.1:3000/api/health`

### Auth fails
- Regenerate storage states: `npx playwright test tests/e2e/fixtures/auth.setup.ts`
- Verify seeded accounts exist: `npx prisma db seed`

### Selector not found
- Check if UI changed - update Page Object selectors
- Use `page.locator('text=...')` for text-based selection
- Add `data-testid` attributes to components for stable selectors

### Cross-portal tests fail
- Ensure all three portals are accessible
- Check CORS configuration on AWS backend
- Verify cookies are set correctly per portal

## Adding New Tests

1. **Add selectors** to appropriate Page Object
2. **Add actions** for new user flows
3. **Add assertions** for verification
4. **Write test** in appropriate `.spec.ts` file
5. **Run locally** to verify
6. **Commit** with test changes

## Debugging

```bash
# Run with debug output
DEBUG=pw:api npx playwright test marketplace.spec.ts --headed

# Open trace viewer
npx playwright show-trace trace.zip

# Generate trace on all tests
npx playwright test --trace=on
```