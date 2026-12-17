import { expect, test } from "@playwright/test";
import { TEST_USERS } from "./fixtures/auth.fixture";

test("dealer can compare phones privately, review photos and check the COD total", async ({ page }) => {
  const dealer = TEST_USERS.dealer;
  await page.goto("/login");
  await page.getByText("Need help signing in?").click();
  await expect(page.getByText(/contact your existing TRADe representative/)).toBeVisible();
  await page.getByText("Need help signing in?").click();
  await page.getByLabel("User ID").fill(dealer.username);
  const password = page.getByLabel("Password", { exact: true });
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await password.fill(dealer.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Smartphones" })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search phones" });
  await search.fill("unmatched-model-000000");
  await expect(page.getByText(/No phones match/)).toBeVisible();
  await page.getByRole("link", { name: "Clear all" }).click();
  await expect(search).toHaveValue("");
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole("button", { name: "Filter by 3G/4G/5G" }).click();
    await page.getByRole("option", { name: "5G", exact: true }).click();
  } else {
    await page.locator("aside").getByRole("link", { name: "5G", exact: true }).click();
  }
  await expect(page).toHaveURL(/network=5G/);
  await page.getByRole("link", { name: "Remove 5G" }).click();
  await expect(page).not.toHaveURL(/network=/);
  const choices = page.locator("article button[aria-pressed]");
  await choices.nth(0).click();
  await choices.nth(1).click();
  const compare = page.getByRole("button", { name: "Compare", exact: true });
  await compare.click();
  const dialog = page.getByRole("dialog", { name: "Compare phones" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link")).toHaveCount(2);
  await expect(page.locator("main")).not.toContainText("₹");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByLabel("Clear comparison").click();

  await page.getByRole("button", { name: "Dealer Portal", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Dealer Portal", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Portal PIN").fill(dealer.pin);
  await page.getByRole("button", { name: "Unlock Dealer Portal" }).click();
  await expect(page.getByRole("heading", { name: "Buy Mobiles" })).toBeVisible();
  await choices.nth(0).click();
  await choices.nth(1).click();
  await compare.click();
  await expect(dialog).toContainText("₹");
  await dialog.getByRole("link").first().click();
  await page.getByLabel("Zoom image").click();
  const gallery = page.getByRole("dialog", { name: /Photos of/ });
  await expect(gallery).toBeVisible();
  await page.keyboard.press("=");
  await expect(gallery).toContainText("150%");
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
  await expect(page.getByText("Total Payable (COD)")).toBeVisible();
  await page.route("**/api/orders*", route => route.fulfill({
    status: 409, json: { error: "Listing no longer available" },
  }));
  await page.getByLabel("Portal PIN", { exact: false }).fill("0000");
  await page.getByRole("button", { name: /Place COD Order/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Listing no longer available" })).toBeVisible();
});
