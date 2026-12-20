import { expect, test, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { Pool } from "pg";
import sharp from "sharp";
import { createTestUser, deleteTestUser, openAdminMenu, serviceClient } from "./helpers";

/**
 * Catalogue step: fabrics with sub-fabrics and options, a product linked to a
 * fabric, a size guide, all seen on the product page, plus the media library.
 * Set SHOT_DIR to save review screenshots. Everything is removed afterwards.
 */
const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SHOT_DIR = process.env.SHOT_DIR;
const created: string[] = [];
let pool: Pool;
const shot = async (page: Page, name: string, fullPage = false) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
};

async function cleanup() {
  const { rows } = await pool.query<{ path: string }>(
    `select swatch_path as path from public.fabrics where slug like 'e2e-%' and swatch_path is not null
     union all select o.image_path from public.fabric_options o join public.fabrics f on f.id = o.fabric_id where f.slug like 'e2e-%' and o.image_path is not null`,
  );
  if (rows.length) await serviceClient().storage.from("site-media").remove(rows.map((r) => r.path));
  await pool.query(`delete from public.product_fabrics where fabric_id in (select id from public.fabrics where slug like 'e2e-%')`);
  await pool.query(`delete from public.fabrics where slug like 'e2e-%' and parent_id is not null`);
  await pool.query(`delete from public.fabrics where slug like 'e2e-%'`);
  await pool.query(`delete from public.size_guides where name like 'E2E %'`);
}

test.beforeAll(async () => {
  if (/supabase\.co/.test(DB_URL)) throw new Error("E2E fixtures only run against local Supabase");
  pool = new Pool({ connectionString: DB_URL, max: 2 });
  await cleanup();
});
test.afterAll(async () => {
  await cleanup().catch(() => undefined);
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

const swatchPng = () => sharp({ create: { width: 200, height: 200, channels: 3, background: { r: 10, g: 98, b: 74 } } }).png().toBuffer();

test("fabrics, size guides and the media library reach the product page", async ({ page }) => {
  test.setTimeout(240_000);
  const user = await createTestUser("catalog_manager");
  created.push(user.id);
  const { rows: [product] } = await pool.query<{ id: string; slug: string; category_id: string; category: string }>(
    `select p.id, p.slug, p.category_id, c.name as category from public.products p join public.categories c on c.id = p.category_id where p.status = 'active' order by p.created_at limit 1`,
  );
  await signInWithMfa(page, user.email, user.password);

  // Fabrics: a type with a swatch, a sub-fabric, and two options.
  await openAdminMenu(page);
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Fabrics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fabrics", level: 1 })).toBeVisible();
  let form = page.getByRole("form", { name: "New fabric" });
  await form.getByLabel("Name", { exact: true }).fill("E2E Cotton");
  await form.getByLabel(/^Slug/).fill("e2e-cotton");
  await form.getByLabel(/^Swatch picture/).setInputFiles({ name: "swatch.png", mimeType: "image/png", buffer: await swatchPng() });
  await form.getByRole("button", { name: "Add fabric" }).click();
  await expect(form.getByRole("status")).toHaveText("Fabric added.");

  await page.reload();
  form = page.getByRole("form", { name: "New fabric" });
  await form.getByLabel("Name", { exact: true }).fill("E2E Egyptian cotton");
  await form.getByLabel(/^Slug/).fill("e2e-egyptian");
  await form.getByRole("combobox", { name: "Fabric type" }).selectOption({ label: "E2E Cotton" });
  await form.getByLabel(/^Weight \(GSM\)/).fill("140");
  await form.getByLabel(/^Care/).fill("Cold wash, dry in shade.");
  await form.getByRole("button", { name: "Add fabric" }).click();
  await expect(form.getByRole("status")).toHaveText("Fabric added.");

  await page.reload();
  const list = page.getByTestId("fabrics-list");
  await list.getByText("↳ E2E Egyptian cotton").click();
  const opt = page.getByRole("form", { name: "New option for E2E Egyptian cotton" });
  await opt.getByLabel("Option name").fill("Teal");
  await opt.getByLabel(/^Colour code/).fill("#0A624A");
  await opt.getByRole("button", { name: "Add option" }).click();
  await expect(opt.getByRole("status")).toHaveText("Option added.");
  await opt.getByRole("combobox", { name: "Kind" }).selectOption("extra");
  await opt.getByLabel("Option name").fill("Hand embroidery");
  await opt.getByLabel(/^Colour code/).fill("");
  await opt.getByLabel("Extra price (৳)").fill("450");
  await opt.getByRole("button", { name: "Add option" }).click();
  await expect(opt.getByRole("status")).toHaveText("Option added.");
  await opt.getByLabel("Option name").fill("Hand embroidery");
  await opt.getByRole("button", { name: "Add option" }).click();
  await expect(opt.getByRole("alert")).toHaveText("This fabric already has an option with that name.");
  await page.reload();
  await page.getByTestId("fabrics-list").getByText("↳ E2E Egyptian cotton").click();
  await expect(page.getByText("2 options · 0 products").first()).toBeVisible();
  await shot(page, "catalogue-fabrics", true);

  // Link the fabric to a product.
  await page.goto(`/admin/products/${product!.id}`);
  const links = page.getByRole("form", { name: "Product fabrics" });
  await links.getByLabel("E2E Cotton › E2E Egyptian cotton").check();
  await links.getByRole("button", { name: "Save fabrics" }).click();
  await expect(links.getByRole("status")).toHaveText("Fabrics saved.");

  // Size guide for the product's category, edited in the grid.
  await page.goto("/admin/size-guides");
  const guide = page.getByRole("form", { name: "New size guide" });
  await guide.getByLabel("Guide name").fill("E2E Shirts");
  await guide.getByRole("combobox", { name: "Category" }).selectOption(product!.category_id);
  await guide.getByRole("button", { name: "Add measurement" }).click();
  await guide.getByLabel("Measurement 4 name").fill("Shoulder");
  for (const [size, values] of Object.entries({ S: ["38", "28", "24", "17"], M: ["40", "29", "24.5", "17.5"], L: ["42", "30", "25", "18"], XL: ["44", "31", "25.5", "18.5"] })) {
    for (const [i, col] of ["Chest", "Length", "Sleeve", "Shoulder"].entries()) await guide.getByLabel(`${size} ${col}`, { exact: true }).fill(values[i]!);
  }
  await guide.getByRole("button", { name: "Remove size XL" }).click();
  await guide.getByRole("button", { name: "Create size guide" }).click();
  await expect(guide.getByRole("status")).toHaveText("Size guide created.");
  await page.reload();
  await expect(page.getByTestId("size-guides-list")).toContainText("3 sizes · 4 measurements · in");
  await page.getByTestId("size-guides-list").getByText("E2E Shirts").click();
  await shot(page, "catalogue-size-guides", true);

  // The shop shows both on the product page.
  await page.goto(`/product/${product!.slug}`);
  const fabric = page.getByTestId("product-fabric");
  await fabric.getByText("Fabric", { exact: true }).click();
  await expect(fabric).toContainText("E2E Cotton: E2E Egyptian cotton");
  await expect(fabric).toContainText("140 GSM");
  await expect(fabric).toContainText("Hand embroidery(+৳450)");
  const sizes = page.getByTestId("product-size-guide");
  await sizes.getByText("Size guide", { exact: true }).click();
  await expect(sizes.getByRole("columnheader", { name: "Shoulder (in)" })).toBeVisible();
  await expect(sizes.getByRole("row", { name: /^M 40 29 24\.5 17\.5$/ })).toBeVisible();
  await expect(sizes.getByRole("rowheader", { name: "XL" })).toHaveCount(0);
  await shot(page, "catalogue-product-page", true);

  // Media library lists the swatch and where it is used.
  await page.goto("/admin/media?show=fabrics");
  await expect(page.locator('a[aria-current="page"]', { hasText: "Fabrics" })).toBeVisible();
  await expect(page.getByTestId("media-grid").getByRole("link", { name: "E2E Cotton", exact: true })).toBeVisible();
  await shot(page, "catalogue-media-library", true);

  // A fabric in use cannot be deleted.
  await page.goto("/admin/fabrics");
  await page.getByTestId("fabrics-list").getByText("↳ E2E Egyptian cotton").click();
  page.once("dialog", (d) => void d.accept());
  const del = page.getByRole("form", { name: "Delete E2E Egyptian cotton" });
  await del.getByRole("button", { name: "Delete fabric" }).click();
  await expect(del.getByRole("alert")).toContainText("1 product(s) use this fabric");
});
