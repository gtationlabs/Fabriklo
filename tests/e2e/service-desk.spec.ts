import { expect, test, type Browser, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { Pool } from "pg";
import { createTestUser, deleteTestUser } from "./helpers";

/**
 * Step 4: a shopper asks for a size exchange and writes to the shop; staff
 * handle both, read the wishlist counts and reports, and owners edit roles.
 * Set SHOT_DIR to save review screenshots. Fixtures are restored afterwards.
 */
const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SHOT_DIR = process.env.SHOT_DIR;
const created: string[] = [];
let pool: Pool;
let order: { id: string; order_number: string; user_id: string | null; shipment_status: string; fulfillment_status: string };
const shot = async (page: Page, name: string, fullPage = false) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
};

test.beforeAll(async () => {
  if (/supabase\.co/.test(DB_URL)) throw new Error("E2E fixtures only run against local Supabase");
  pool = new Pool({ connectionString: DB_URL, max: 2 });
  const { rows } = await pool.query(`select id, order_number, user_id, shipment_status, fulfillment_status from public.orders o where exists (select 1 from public.order_items i where i.order_id = o.id) order by placed_at limit 1`);
  order = rows[0];
});
test.afterAll(async () => {
  await pool.query(`delete from public.return_requests where order_id = $1`, [order.id]).catch(() => undefined);
  await pool.query(`update public.orders set user_id = $2, shipment_status = $3, fulfillment_status = $4 where id = $1`, [order.id, order.user_id, order.shipment_status, order.fulfillment_status]).catch(() => undefined);
  await pool.query(`delete from public.contact_messages where email like 'e2e-%'`).catch(() => undefined);
  await pool.query(`delete from public.role_permissions where role_code = 'analyst' and permission_code = 'orders.read'`).catch(() => undefined);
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

async function shopper(browser: Browser) {
  const user = await createTestUser(null);
  created.push(user.id);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/account/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  return { user, page };
}

test("returns, messages, wishlists, reports and roles", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const { user, page: shop } = await shopper(browser);
  await pool.query(`update public.orders set user_id = $1, shipment_status = 'delivered', fulfillment_status = 'fulfilled' where id = $2`, [user.id, order.id]);
  await pool.query(`insert into public.order_status_events (order_id, field, to_value, actor_kind) values ($1, 'shipment_status', 'delivered', 'courier')`, [order.id]);

  // Shopper: size exchange from the order page.
  await shop.goto(`/account/orders/${order.order_number}`);
  const form = shop.getByRole("form", { name: "Return or exchange" });
  await form.getByRole("checkbox").first().check();
  const sizeSelect = form.getByRole("combobox", { name: /^New size for/ }).first();
  const sizes = await sizeSelect.locator("option").allTextContents();
  await sizeSelect.selectOption({ label: sizes.find((s) => s !== "Choose")! });
  await form.getByRole("combobox", { name: "Reason" }).selectOption("too_small");
  await form.getByLabel(/Anything else/).fill("Tight across the shoulders.");
  await shot(shop, "returns-shopper-form", true);
  await form.getByRole("button", { name: "Send request" }).click();
  const returns = shop.getByTestId("order-returns");
  await expect(returns.getByRole("status")).toContainText("We have your request");
  await expect(returns).toContainText(/RR-\d{6} · Size exchange/);
  await expect(returns).toContainText("Requested");
  await shot(shop, "returns-shopper-sent");

  // Shopper: heart a product (saved to the account) and write to the shop.
  await shop.goto("/shop");
  await shop.getByTestId("wishlist-toggle").first().click();
  await expect(shop.getByTestId("wishlist-count")).toHaveText("1");
  await shop.goto("/contact");
  const contact = shop.getByRole("form", { name: "Contact us" });
  await contact.getByLabel("Your name").fill("E2E Rina");
  await contact.getByLabel("Email").fill(`e2e-${user.id.slice(0, 8)}@example.com`);
  await contact.getByLabel("Order number (optional)").fill(order.order_number);
  await contact.getByLabel("Subject").fill("E2E size question");
  await contact.getByLabel("Message").fill("Does the linen shirt run large?");
  await contact.getByRole("button", { name: "Send message" }).click();
  await expect(shop.getByRole("status")).toContainText("Thanks, your message is with our team");

  // Owner: returns, messages, wishlists, reports, roles.
  const owner = await createTestUser("super_admin");
  created.push(owner.id);
  await signInWithMfa(page, owner.email, owner.password);

  await page.goto("/admin/returns");
  const list = page.getByTestId("returns-list");
  await list.locator("summary", { hasText: order.order_number }).click();
  await expect(list).toContainText("Too small");
  await shot(page, "returns-admin", true);
  const upd = list.getByRole("form", { name: /^Update RR-/ });
  await upd.getByRole("combobox", { name: "Next step" }).selectOption("approved");
  await upd.getByLabel("Note for the team").fill("Pickup booked");
  await upd.getByRole("button", { name: "Update request" }).click();
  await expect(upd.getByRole("status")).toHaveText("Return updated.");

  await page.goto("/admin/messages");
  const msgs = page.getByTestId("messages-list");
  await msgs.locator("summary", { hasText: "E2E size question" }).click();
  await expect(msgs).toContainText("Does the linen shirt run large?");
  await shot(page, "messages-admin", true);
  const mform = msgs.getByRole("form", { name: "Message from E2E Rina" });
  await mform.getByRole("combobox", { name: "Status" }).selectOption("closed");
  await mform.getByRole("button", { name: "Save" }).click();
  await expect(msgs.locator("summary", { hasText: "E2E size question" })).toHaveCount(0);
  await page.goto("/admin/messages?show=closed");
  await expect(page.getByTestId("messages-list").locator("summary", { hasText: "E2E size question" })).toContainText("Done");

  await page.goto("/admin/wishlists");
  await expect(page.getByTestId("wishlist-stats")).toBeVisible();
  await shot(page, "wishlists-admin");

  await page.goto("/admin/reports");
  await expect(page.getByTestId("report-summary")).toContainText("Revenue");
  const csv = await page.request.get(await page.getByTestId("report-downloads").getByRole("link", { name: "Sales by day" }).getAttribute("href") as string);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect((await csv.text()).split("\r\n")[0]).toBe('"date","orders","revenue_bdt"');
  await shot(page, "reports-admin", true);

  await page.goto("/admin/staff/roles");
  await shot(page, "roles-grid");
  await expect(page.getByTestId("role-grid").locator("tr", { hasText: "orders.read" }).getByRole("checkbox").first()).toBeDisabled();
  const analystBox = page.getByTestId("role-grid").locator("tr", { hasText: "orders.read" }).getByRole("checkbox", { name: /^Analyst:/ });
  await expect(analystBox).not.toBeChecked();
  await analystBox.check();
  await expect(page.getByRole("status")).toContainText("Allowed: orders.read for analyst");
  await analystBox.uncheck();
  await expect(page.getByRole("status")).toContainText("Removed: orders.read for analyst");
});
