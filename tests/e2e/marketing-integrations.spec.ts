import { expect, test, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { Pool } from "pg";
import { createTestUser, deleteTestUser } from "./helpers";

/**
 * Step 5: team alerts, Meta Ads / Leads (sample until keys are set), WhatsApp,
 * Google Analytics, Social overview, AI features and a second authenticator.
 * Set SHOT_DIR to save review screenshots.
 */
const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SHOT_DIR = process.env.SHOT_DIR;
const created: string[] = [];
let pool: Pool;
const shot = async (page: Page, name: string, fullPage = false) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
};
const totp = (secret: string) => new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret), digits: 6, period: 30 }).generate();

test.beforeAll(() => {
  if (/supabase\.co/.test(DB_URL)) throw new Error("E2E fixtures only run against local Supabase");
  pool = new Pool({ connectionString: DB_URL, max: 2 });
});
test.afterAll(async () => {
  await pool.query(`delete from public.team_alerts where recipient = '+8801712345678'`).catch(() => undefined);
  for (const id of created) await deleteTestUser(id).catch(() => undefined);
  await pool.end();
});

test("marketing and integration pages, team alerts and a second authenticator", async ({ page }) => {
  test.setTimeout(180_000);
  const owner = await createTestUser("super_admin");
  created.push(owner.id);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password").fill(owner.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/mfa$/);
  await page.getByText("Can't scan? Enter the key manually").click();
  await page.getByLabel("Authentication code").fill(totp((await page.getByTestId("totp-secret").textContent())!.trim()));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  // Team alerts.
  await page.goto("/admin/settings/notifications");
  const add = page.getByRole("form", { name: "Add a team alert" });
  await add.getByRole("combobox", { name: "When" }).selectOption("new_order");
  await add.getByRole("combobox", { name: "By" }).selectOption("whatsapp");
  await add.getByLabel("Send to").fill("01712 345678");
  await add.getByRole("button", { name: "Add alert" }).click();
  await expect(add.getByRole("status")).toHaveText("Alert added.");
  await expect(page.getByTestId("team-alerts")).toContainText("+8801712345678");
  await add.getByLabel("Send to").fill("+1 415 555 0100");
  await add.getByRole("button", { name: "Add alert" }).click();
  await expect(add.getByRole("alert")).toContainText("Bangladeshi mobile number");
  await shot(page, "team-alerts", true);

  // Meta Ads and Leads show the labelled sample without keys.
  await page.goto("/admin/marketing/meta-ads");
  await expect(page.getByTestId("sample-note")).toContainText("META_ADS_ACCESS_TOKEN");
  await expect(page.getByTestId("meta-ads-campaigns")).toContainText("Eid edit · Panjabi");
  await shot(page, "meta-ads", true);
  await page.goto("/admin/marketing/meta-leads");
  await expect(page.getByTestId("sample-note")).toContainText("META_LEAD_FORM_IDS");
  await expect(page.getByTestId("meta-leads")).toContainText("Sample Lead 1");
  await shot(page, "meta-leads", true);

  await page.goto("/admin/marketing/whatsapp");
  await expect(page.getByTestId("whatsapp-channels")).toContainText("1 WhatsApp alert set up.");
  await shot(page, "whatsapp", true);
  await page.goto("/admin/marketing/google-analytics");
  await expect(page.getByRole("heading", { name: "Google Analytics", level: 1 })).toBeVisible();
  await page.goto("/admin/marketing/social");
  await expect(page.getByTestId("social-tools")).toContainText("Meta Ads");
  await shot(page, "social-overview", true);
  await page.goto("/admin/settings/ai");
  await expect(page.getByTestId("ai-usage")).toContainText("requests");

  // A second authenticator, then remove it again.
  await page.goto("/admin/settings/security");
  const start = page.getByRole("form", { name: "Add another authenticator" });
  await start.getByLabel("Name it").fill("Backup phone");
  await start.getByRole("button", { name: "Add another authenticator" }).click();
  const confirm = page.getByRole("form", { name: "Confirm new authenticator" });
  await confirm.getByText("Can't scan? Enter the key manually").click();
  await confirm.getByLabel("Code from the new app").fill(totp((await page.getByTestId("new-totp-secret").textContent())!.trim()));
  await confirm.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByTestId("second-authenticator").getByRole("status")).toContainText("Authenticator added");
  await expect(page.getByText("Backup phone").first()).toBeVisible();
  await shot(page, "second-authenticator", true);
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Remove Backup phone" }).click();
  await expect(page.getByTestId("second-authenticator").getByRole("status")).toContainText("Removed");
});
