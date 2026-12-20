import { describe, expect, it } from "vitest";
import { checkConnections, describeConnections, summarizeConnections } from "@/lib/admin/connections";
import { ADMIN_MENU, flattenMenu, groupContains, visibleMenu } from "@/lib/admin/nav";
import { DEFAULT_ADMIN_PREFS, parseAdminPrefs, serializeAdminPrefs } from "@/lib/admin/prefs";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { SETTINGS_NAV } from "@/lib/admin/settings-nav";

const none = { metaPixelCount: 0, activeApiKeys: 0 };

describe("admin menu tree", () => {
  it("has unique links and only known permissions", () => {
    const links = flattenMenu(ADMIN_MENU);
    expect(new Set(links.map((l) => l.href)).size).toBe(links.length);
    for (const l of links) if (l.permission) expect(PERMISSIONS).toContain(l.permission);
  });
  it("follows the reference order of top-level sections", () => {
    expect(visibleMenu([...PERMISSIONS]).map((m) => m.label)).toEqual([
      "Dashboard", "Frontend Editor", "Catalogue", "Sales and delivery", "Customers", "Reports", "Users and roles", "Settings",
    ]);
  });
  it("finds the group holding a link, including sub-groups", () => {
    const settings = ADMIN_MENU.find((m) => m.kind === "group" && m.id === "settings");
    expect(settings && settings.kind === "group" && groupContains(settings, "/admin/settings/api")).toBe(true);
    expect(settings && settings.kind === "group" && groupContains(settings, "/admin/orders")).toBe(false);
  });
  it("gives every settings menu entry a matching admin link", () => {
    const hrefs = new Set(flattenMenu(ADMIN_MENU).map((l) => l.href));
    const missing = SETTINGS_NAV.filter((s) => !["/admin/settings/profile", "/admin/settings/account", "/admin/settings/store", "/admin/settings/invoice", "/admin/tryon", "/admin/courier"].includes(s.href) && !hrefs.has(s.href));
    expect(missing.map((m) => m.href)).toEqual([]);
  });
});

describe("admin appearance prefs", () => {
  it("round-trips and rejects unknown values", () => {
    expect(parseAdminPrefs(serializeAdminPrefs({ sidebar: "icons", text: "large" }))).toEqual({ sidebar: "icons", text: "large" });
    expect(parseAdminPrefs(undefined)).toEqual(DEFAULT_ADMIN_PREFS);
    expect(parseAdminPrefs("not json")).toEqual(DEFAULT_ADMIN_PREFS);
    expect(parseAdminPrefs(encodeURIComponent(JSON.stringify({ sidebar: "huge", text: "<b>" })))).toEqual(DEFAULT_ADMIN_PREFS);
  });
});

describe("connections registry", () => {
  it("shows practice mode as connected TEST outside production, and not connected in production", () => {
    const dev = describeConnections({ NODE_ENV: "development" }, none);
    const ssl = dev.find((c) => c.id === "sslcommerz")!;
    expect(ssl).toMatchObject({ state: "connected", test: true });
    const prod = describeConnections({ NODE_ENV: "production" }, none);
    expect(prod.find((c) => c.id === "sslcommerz")).toMatchObject({ state: "not_connected", detail: "Keys still needed: 2" });
    expect(summarizeConnections(prod).live).toBe(0);
  });
  it("marks a live SSLCOMMERZ store as live and a sandbox as TEST", () => {
    const keys = { NODE_ENV: "production", SSLCOMMERZ_STORE_ID: "x", SSLCOMMERZ_STORE_PASSWORD: "y" };
    expect(describeConnections(keys, none).find((c) => c.id === "sslcommerz")).toMatchObject({ state: "connected", test: true });
    expect(describeConnections({ ...keys, SSLCOMMERZ_SANDBOX: "false" }, none).find((c) => c.id === "sslcommerz")).toMatchObject({ state: "connected", test: false, detail: "Live store" });
  });
  it("keeps bKash and Nagad not connected and counts missing keys", () => {
    const list = describeConnections({ NODE_ENV: "production", BKASH_APP_KEY: "k" }, none);
    expect(list.find((c) => c.id === "bkash")).toMatchObject({ state: "not_connected", detail: "Keys still needed: 3" });
    expect(list.find((c) => c.id === "nagad")).toMatchObject({ state: "not_connected", detail: "Keys still needed: 3" });
  });
  it("counts pixels and API keys from the database", () => {
    const list = describeConnections({ NODE_ENV: "production" }, { metaPixelCount: 2, activeApiKeys: 1 });
    expect(list.find((c) => c.id === "meta_pixel")).toMatchObject({ state: "connected", detail: "2 pixels on the shop" });
    expect(list.find((c) => c.id === "api")).toMatchObject({ state: "connected", detail: "1 active key" });
  });
  it("never puts secret values in the output", () => {
    const env = { NODE_ENV: "production", FASHN_API_KEY: "sk-secret-123", SMTP_URL: "smtp://u:hunter2@mail.example.com", WHATSAPP_ACCESS_TOKEN: "EAAG-secret", WHATSAPP_PHONE_NUMBER_ID: "1234567" };
    const text = JSON.stringify([describeConnections(env, none), checkConnections(env, describeConnections(env, none))]);
    expect(text).not.toContain("sk-secret-123");
    expect(text).not.toContain("hunter2");
    expect(text).not.toContain("EAAG-secret");
  });
  it("flags malformed keys in the read-only check", () => {
    const env = { NODE_ENV: "production", NEXT_PUBLIC_GA4_MEASUREMENT_ID: "UA-1234", SMTP_URL: "http://mail" };
    const results = checkConnections(env, describeConnections(env, none));
    expect(results.find((r) => r.id === "ga4")).toMatchObject({ ok: false });
    expect(results.find((r) => r.id === "email")).toMatchObject({ ok: false });
    const good = { NODE_ENV: "production", NEXT_PUBLIC_GA4_MEASUREMENT_ID: "G-ABC1234" };
    expect(checkConnections(good, describeConnections(good, none)).find((r) => r.id === "ga4")).toMatchObject({ ok: true });
  });
});
