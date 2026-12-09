import { expect, test, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { createTestUser, deleteTestUser } from "./helpers";

/** Visual tour of the main admin pages (set SHOT_DIR to save screenshots). Skipped otherwise; the polish checks live in admin-shell.spec.ts. */
const SHOT_DIR = process.env.SHOT_DIR;
const PAGES = ["/admin", "/admin/orders", "/admin/products", "/admin/inventory", "/admin/returns", "/admin/messages", "/admin/reports", "/admin/fabrics", "/admin/settings", "/admin/settings/notifications", "/admin/marketing/meta-ads", "/admin/staff", "/admin/media", "/admin/storefront"];

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Can't scan? Enter the key manually").click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await page.getByLabel("Authentication code").fill(new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) }).generate());
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test("admin visual tour", async ({ page }) => {
  test.skip(!SHOT_DIR, "screenshots only");
  test.setTimeout(180_000);
  const owner = await createTestUser("super_admin");
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, owner.email, owner.password);
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${SHOT_DIR}/${path.replace(/\//g, "_").replace(/^_/, "") || "admin"}.png`, fullPage: true });
    }
  } finally {
    await deleteTestUser(owner.id);
  }
});

