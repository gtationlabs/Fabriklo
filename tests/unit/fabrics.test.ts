import { describe, expect, it } from "vitest";
import { ADMIN_MENU, flattenMenu, visibleMenu } from "@/lib/admin/nav";
import { fabricOptionSchema, fabricSchema, readSizeGuide, sizeGuideSchema, slugify } from "@/lib/catalog/fabrics";

describe("fabric forms", () => {
  const base = { name: "Egyptian cotton", slug: "egyptian-cotton", parent_id: "", description: "", care: "Cold wash", gsm: "140", position: "0" };

  it("accepts a fabric and turns GSM into a number", () => {
    const r = fabricSchema.parse(base);
    expect(r.gsm).toBe(140);
    expect(fabricSchema.parse({ ...base, gsm: "" }).gsm).toBe("");
  });

  it("rejects markup, bad slugs and out-of-range GSM", () => {
    expect(fabricSchema.safeParse({ ...base, name: "<b>x</b>" }).success).toBe(false);
    expect(fabricSchema.safeParse({ ...base, slug: "Bad Slug" }).success).toBe(false);
    expect(fabricSchema.safeParse({ ...base, gsm: "5" }).success).toBe(false);
    expect(fabricSchema.safeParse({ ...base, gsm: "140.5" }).success).toBe(false);
  });

  it("slugifies names", () => {
    expect(slugify("Egyptian Cotton (Giza)")).toBe("egyptian-cotton-giza");
  });

  it("options: lower-cases colour codes, refuses negative prices and junk colours", () => {
    const ok = fabricOptionSchema.parse({ kind: "colour", name: "Teal", hex: "#0A624A", price_delta_taka: "0", position: "1" });
    expect(ok.hex).toBe("#0a624a");
    expect(fabricOptionSchema.safeParse({ kind: "extra", name: "Embroidery", hex: "", price_delta_taka: "-1", position: "0" }).success).toBe(false);
    expect(fabricOptionSchema.safeParse({ kind: "colour", name: "Red", hex: "red", price_delta_taka: "0", position: "0" }).success).toBe(false);
    expect(fabricOptionSchema.safeParse({ kind: "pattern", name: "X", hex: "", price_delta_taka: "0", position: "0" }).success).toBe(false);
  });
});

describe("size guides", () => {
  const guide = { name: "Shirts", category_id: "", unit: "in", columns: ["Chest", "Length"], rows: [{ size: "M", values: ["40", "29"] }], note: "" };

  it("needs one value per measurement in every row", () => {
    expect(sizeGuideSchema.safeParse(guide).success).toBe(true);
    expect(sizeGuideSchema.safeParse({ ...guide, rows: [{ size: "M", values: ["40"] }] }).success).toBe(false);
    expect(sizeGuideSchema.safeParse({ ...guide, columns: [] }).success).toBe(false);
    expect(sizeGuideSchema.safeParse({ ...guide, columns: Array(9).fill("X") }).success).toBe(false);
  });

  it("reads stored tables defensively", () => {
    const t = readSizeGuide({ name: "Shirts", unit: "cm", columns: ["Chest", 3], rows: [{ size: "M", values: ["40"] }, { size: "L", values: ["1", "2"] }, "junk"], note: "" });
    expect(t).toEqual({ name: "Shirts", unit: "cm", columns: ["Chest"], rows: [{ size: "M", values: ["40"] }], note: "" });
    expect(readSizeGuide({ name: "X", unit: "in", columns: null, rows: [], note: "" })).toBeNull();
  });
});

describe("catalogue menu", () => {
  it("lists Fabrics, Size guides and Media library for catalogue readers only", () => {
    const hrefs = flattenMenu(visibleMenu(["products.read"])).map((l) => l.href);
    expect(hrefs).toEqual(expect.arrayContaining(["/admin/fabrics", "/admin/size-guides", "/admin/media"]));
    const none = flattenMenu(visibleMenu(["orders.read"])).map((l) => l.href);
    expect(none).not.toContain("/admin/fabrics");
    expect(flattenMenu(ADMIN_MENU).filter((l) => l.href === "/admin/media")).toHaveLength(1);
  });
});
