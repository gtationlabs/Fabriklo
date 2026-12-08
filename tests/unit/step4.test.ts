import { describe, expect, it } from "vitest";
import { flattenMenu, visibleMenu } from "@/lib/admin/nav";
import { dhakaToday, parseRange, reportCsv, type SalesReport } from "@/lib/admin/reports";
import { contactSchema } from "@/lib/messages/contact";
import { nextReturnStatuses, returnErrorMessage, withinReturnWindow } from "@/lib/returns/returns";

const NOW = Date.parse("2026-12-08T20:00:00Z"); // 02:00 on 9 Dec in Dhaka

describe("report range", () => {
  it("uses Dhaka days and defaults to the last 30 days", () => {
    expect(dhakaToday(NOW)).toBe("2026-12-09");
    expect(parseRange({}, NOW)).toEqual({ from: "2026-11-10", to: "2026-12-09" });
  });
  it("clamps the future, swaps nothing silently, and caps at a year", () => {
    expect(parseRange({ from: "2026-12-01", to: "2027-01-01" }, NOW).to).toBe("2026-12-09");
    expect(parseRange({ from: "2026-12-05", to: "2026-12-01" }, NOW)).toEqual({ from: "2026-12-01", to: "2026-12-01" });
    expect(parseRange({ from: "2020-01-01", to: "2026-12-01" }, NOW).from).toBe("2025-11-30");
    expect(parseRange({ from: "nope", to: "2026-13-45" }, NOW).to).toBe("2026-12-09");
  });
});

describe("report CSV", () => {
  const r: SalesReport = {
    from: "2026-12-01", to: "2026-12-02",
    summary: { orders: 2, revenue_minor: 300000, discount_minor: 0, shipping_minor: 14000, units: 3, demo_orders: 0, returns: 0, refunded_minor: 0 },
    by_day: [{ day: "2026-12-01", orders: 2, revenue_minor: 300000 }],
    best_sellers: [{ title: '=HYPERLINK("x") "Linen" shirt', units: 3, revenue_minor: 300000 }],
    by_payment: [{ method: "cod", orders: 2, revenue_minor: 300000 }],
    by_district: [{ district: null, orders: 2, revenue_minor: 300000 }],
  };
  it("writes taka with two decimals and neutralises formulas", () => {
    expect(reportCsv("daily", r)).toBe('"date","orders","revenue_bdt"\r\n"2026-12-01","2","3000.00"\r\n');
    const products = reportCsv("products", r);
    expect(products).toContain(`"'=HYPERLINK(""x"") ""Linen"" shirt"`);
    expect(reportCsv("districts", r)).toContain('"Unknown"');
  });
});

describe("returns", () => {
  it("offers the next steps the database allows", () => {
    expect(nextReturnStatuses("requested", "return")).toEqual(["approved", "rejected"]);
    expect(nextReturnStatuses("received", "return")).toEqual(["refunded"]);
    expect(nextReturnStatuses("received", "exchange")).toEqual(["exchanged"]);
    expect(nextReturnStatuses("closed", "return")).toEqual([]);
  });
  it("checks the 7-day window", () => {
    expect(withinReturnWindow("2026-12-02T10:00:00Z", NOW)).toBe(true);
    expect(withinReturnWindow("2026-11-30T10:00:00Z", NOW)).toBe(false);
    expect(withinReturnWindow(null, NOW)).toBe(false);
  });
  it("turns database errors into plain words", () => {
    expect(returnErrorMessage({ code: "23505" })).toMatch(/already has an open return/);
    expect(returnErrorMessage({ code: "22023", message: "the 7-day return window has passed" })).toMatch(/window/);
    expect(returnErrorMessage({ code: "XX000", message: "boom" })).toBe("Something went wrong. Please try again.");
  });
});

describe("contact form", () => {
  const ok = { name: "Rina", email: "rina@example.com", phone: "", subject: "Sizes", body: "Is the linen shirt loose?", order_number: "fbk-100001" };
  it("accepts a message and upper-cases the order number", () => {
    expect(contactSchema.parse(ok).order_number).toBe("FBK-100001");
  });
  it("rejects bad emails, phones, order numbers and one-word messages", () => {
    expect(contactSchema.safeParse({ ...ok, email: "x" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...ok, phone: "call me" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...ok, order_number: "12345" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...ok, body: "hi" }).success).toBe(false);
  });
});

describe("step 4 menu", () => {
  it("shows each page only with its permission", () => {
    const hrefs = (p: string[]) => flattenMenu(visibleMenu(p)).map((l) => l.href);
    expect(hrefs(["orders.read"])).toContain("/admin/returns");
    expect(hrefs(["customers.read"])).toContain("/admin/messages");
    expect(hrefs(["analytics.read"])).toEqual(expect.arrayContaining(["/admin/reports"]));
    expect(hrefs(["staff.manage"])).toContain("/admin/staff/roles");
    expect(hrefs(["orders.read"])).not.toContain("/admin/reports");
  });
});
