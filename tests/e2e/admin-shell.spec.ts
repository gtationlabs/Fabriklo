import { expect, test, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { createTestUser, deleteTestUser, openAdminMenu } from "./helpers";

/**
 * Admin shell: grouped sidebar, per-browser Appearance (icons-only sidebar,
 * larger text) and the Settings overview with its read-only connection check.
 * Set SHOT_DIR to also save review screenshots.
 */
const created: string[] = [];
const SHOT_DIR = process.env.SHOT_DIR;
const shot = async (page: Page, name: string, fullPage = false) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
};

test.afterAll(async () => {
  for (const id of created) await deleteTestUser(id).catch(() => undefined);
});

async function signInWithMfa(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/mfa$/);
  await page.getByText("Can't scan? Enter the key manually").click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret), digits: 6, period: 30 }).generate();
  await page.getByLabel("Authentication code").fill(code);
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test("grouped sidebar, appearance preferences and the settings overview", async ({ page }) => {
  test.setTimeout(120_000);
  const owner = await createTestUser("super_admin");
  created.push(owner.id);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInWithMfa(page, owner.email, owner.password);
  const nav = page.getByRole("navigation", { name: "Admin" });

  // Groups start closed; opening one shows its links; the current page's group opens by itself.
  const catalogue = nav.getByRole("button", { name: "Catalogue" });
  await expect(catalogue).toHaveAttribute("aria-expanded", "false");
  await catalogue.click();
  await expect(nav.getByRole("link", { name: "All products" })).toBeVisible();
  await nav.getByRole("button", { name: "Frontend Editor" }).click();
  await shot(page, "sidebar-full");
  await page.goto("/admin/settings/api");
  await expect(nav.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("button", { name: "Integrations" })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "API & Webhooks" })).toHaveAttribute("aria-current", "page");
  await shot(page, "sidebar-settings-open");

  // Settings overview: connections grid and the read-only check.
  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const grid = page.getByTestId("connections-grid");
  for (const label of ["SSLCOMMERZ", "bKash", "Nagad", "WhatsApp Business", "Meta Pixel", "Google Analytics 4", "AI try-on (FASHN)", "Steadfast courier", "API and webhooks"]) {
    await expect(grid.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByTestId("connections-summary")).toContainText(/\d+ of \d+ connected · \d+ live/);
  await page.getByRole("button", { name: "Check all connections" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Checked" })).toContainText("passed");
  await shot(page, "settings-overview", true);

  // Appearance: icons-only sidebar and larger text, kept for this browser.
  await page.goto("/admin/settings/appearance");
  await expect(page.getByRole("heading", { level: 1, name: "Appearance" })).toBeVisible();
  await page.getByLabel(/Icons only/).check();
  await page.getByLabel(/Larger/).check();
  await page.getByRole("button", { name: "Save appearance" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Appearance saved" })).toBeVisible();
  await page.reload();
  await expect(page.locator("#admin-sidebar")).toHaveAttribute("data-sidebar", "icons");
  await expect(page.locator("[data-admin-text]")).toHaveAttribute("data-admin-text", "large");
  await shot(page, "appearance-icons-only");
  // In icons-only mode a group opens as a panel beside the rail.
  await nav.getByRole("button", { name: "Sales and delivery" }).click();
  const flyout = page.getByRole("menu", { name: "Sales and delivery" });
  await expect(flyout.getByRole("link", { name: "Orders" })).toBeVisible();
  await shot(page, "icons-only-flyout");
  await flyout.getByRole("link", { name: "Orders" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();

  // Back to the full sidebar.
  await page.goto("/admin/settings/appearance");
  await page.getByLabel(/^Full/).check();
  await page.getByLabel(/Standard/).check();
  await page.getByRole("button", { name: "Save appearance" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Appearance saved" })).toBeVisible();
  await page.reload();
  await expect(page.locator("#admin-sidebar")).toHaveAttribute("data-sidebar", "full");
});

test("phone layout: drawer menu and the folded settings menu", async ({ page }) => {
  test.setTimeout(90_000);
  const owner = await createTestUser("super_admin");
  created.push(owner.id);
  await page.setViewportSize({ width: 390, height: 844 });
  await signInWithMfa(page, owner.email, owner.password);
  await page.getByRole("button", { name: "Open menu" }).click();
  await openAdminMenu(page);
  await shot(page, "mobile-drawer");
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const fold = page.getByRole("button", { name: /Settings: Overview/ });
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await fold.click();
  await expect(page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "Appearance" })).toBeVisible();
  await shot(page, "mobile-settings");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
