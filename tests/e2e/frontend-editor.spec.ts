import { expect, test, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { Pool } from "pg";
import { createTestUser, deleteTestUser, openAdminMenu } from "./helpers";

/**
 * Frontend Editor: header menu, home page sections, product card options and
 * footer text, each saved in the admin and seen on the shop. Set SHOT_DIR to
 * also save review screenshots. Settings are removed again afterwards.
 */
const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SHOT_DIR = process.env.SHOT_DIR;
const created: string[] = [];
let pool: Pool;
const shot = async (page: Page, name: string, fullPage = false) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
};

test.beforeAll(() => {
  if (/supabase\.co/.test(DB_URL)) throw new Error("E2E fixtures only run against local Supabase");
  pool = new Pool({ connectionString: DB_URL, max: 2 });
});
test.afterAll(async () => {
  await pool.query(`delete from public.site_settings where key like 'storefront.%'`).catch(() => undefined);
  for (const id of created) await deleteTestUser(id).catch(() => undefined);
  await pool.end();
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

test("frontend editor changes the shop header, home page, cards and footer", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const owner = await createTestUser("super_admin");
  created.push(owner.id);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInWithMfa(page, owner.email, owner.password);

  const nav = await openAdminMenu(page);
  await nav.getByRole("link", { name: "Frontend overview" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Frontend Editor" })).toBeVisible();
  await expect(page.getByTestId("info-pages")).toContainText("Delivery policy");
  await shot(page, "frontend-overview");

  // Header: rename the first link, add a Panjabi link, change the button.
  await page.goto("/admin/storefront/header");
  const header = page.getByRole("form", { name: "Header" });
  await header.getByLabel("Link 1 name").fill("Just in");
  await header.getByRole("button", { name: "Add a link" }).click();
  await header.getByLabel("Link 6 name").fill("Panjabi");
  await header.getByLabel("Link 6 page").fill("/category/panjabi");
  await header.getByRole("button", { name: "Move link 6 up" }).click();
  await header.getByLabel("Button text").fill("Showroom");
  await header.getByRole("button", { name: "Save header" }).click();
  await expect(header.getByRole("status")).toContainText("Header saved");
  await shot(page, "frontend-header", true);

  // Home page: hide VirtualFit, move reviews to the top, rename Featured.
  await page.goto("/admin/storefront/home");
  const home = page.getByRole("form", { name: "Home page" });
  await home.getByText("Shown VirtualFit try-on").click();
  for (let i = 0; i < 5; i++) await home.getByRole("button", { name: "Move What customers say up" }).click();
  await home.getByLabel("Featured title").fill("Editor's picks");
  await home.getByRole("button", { name: "Save home page" }).click();
  await expect(home.getByRole("status")).toContainText("Home page saved");
  await shot(page, "frontend-home", true);

  // Product cards: hide the style code, square pictures.
  await page.goto("/admin/storefront/product-cards");
  const cards = page.getByRole("form", { name: "Product cards" });
  await cards.getByText("Style code", { exact: true }).click();
  await cards.getByLabel("Square (1:1)").check();
  await cards.getByRole("button", { name: "Save product cards" }).click();
  await expect(cards.getByRole("status")).toContainText("Product cards saved");
  await shot(page, "frontend-cards", true);

  // Footer: own about text and bottom line.
  await page.goto("/admin/storefront/footer");
  const footer = page.getByRole("form", { name: "Footer" });
  await footer.getByLabel("About the shop").fill("Handpicked fabrics, tailored in Dhaka.");
  await footer.getByLabel("Bottom line").fill("Made with care in Bangladesh");
  await footer.getByRole("button", { name: "Save footer" }).click();
  await expect(footer.getByRole("status")).toContainText("Footer saved");

  // A visitor sees all of it.
  const visitor = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await visitor.goto("/");
  const primary = visitor.getByRole("navigation", { name: "Primary" });
  await expect(primary.getByRole("link").first()).toHaveText("Just in");
  await expect(primary.getByRole("link", { name: "Panjabi" })).toHaveAttribute("href", "/category/panjabi");
  await expect(primary.getByRole("link").nth(4)).toHaveText("Panjabi");
  await expect(visitor.getByTestId("header-outlets")).toHaveText("Showroom");
  await expect(visitor.getByRole("heading", { name: "Editor's picks" })).toBeVisible();
  const headings = await visitor.locator("main h2").allTextContents();
  const reviewsAt = headings.findIndex((h) => /customers say/i.test(h));
  const picksAt = headings.indexOf("Editor's picks");
  expect(reviewsAt).toBeGreaterThanOrEqual(0);
  expect(reviewsAt).toBeLessThan(picksAt);
  await expect(visitor.locator("main")).toHaveAttribute("data-card-code", "off");
  await expect(visitor.locator("main")).toHaveAttribute("data-card-ratio", "1-1");
  const firstCode = visitor.locator('main [data-card-part="code"]').first();
  if (await firstCode.count()) await expect(firstCode).toBeHidden();
  await expect(visitor.getByRole("contentinfo")).toContainText("Handpicked fabrics, tailored in Dhaka.");
  await expect(visitor.getByTestId("footer-note")).toHaveText("Made with care in Bangladesh");
  await visitor.close();
});

test("staff without content rights cannot open the editor", async ({ page }) => {
  const agent = await createTestUser("support_agent");
  created.push(agent.id);
  await signInWithMfa(page, agent.email, agent.password);
  const nav = await openAdminMenu(page);
  await expect(nav.getByRole("button", { name: "Frontend Editor" })).toHaveCount(0);
  await page.goto("/admin/storefront/header");
  await expect(page).toHaveURL(/denied=cms\.edit/);
});
