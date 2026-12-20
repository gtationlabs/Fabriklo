import { describe, expect, it } from "vitest";
import {
  DEFAULT_CARDS, DEFAULT_FOOTER, DEFAULT_HEADER, DEFAULT_HOME, HOME_SECTION_IDS, upgradeHomeConfig,
  cardConfigSchema, cardDataAttributes, footerConfigSchema, headerConfigSchema, homeConfigSchema, readConfig,
} from "@/lib/cms/storefront-config";

describe("frontend editor settings", () => {
  it("defaults are valid", () => {
    expect(headerConfigSchema.parse(DEFAULT_HEADER)).toEqual(DEFAULT_HEADER);
    expect(homeConfigSchema.parse(DEFAULT_HOME)).toEqual(DEFAULT_HOME);
    expect(cardConfigSchema.parse(DEFAULT_CARDS)).toEqual(DEFAULT_CARDS);
    expect(footerConfigSchema.parse(DEFAULT_FOOTER)).toEqual(DEFAULT_FOOTER);
  });
  it("only allows menu links to pages on this site", () => {
    for (const href of ["https://evil.example", "//evil.example", "javascript:alert(1)", "men", "/a b"]) {
      expect(headerConfigSchema.safeParse({ ...DEFAULT_HEADER, links: [{ label: "X", href }] }).success, href).toBe(false);
    }
    expect(headerConfigSchema.safeParse({ ...DEFAULT_HEADER, links: [{ label: "Panjabi", href: "/category/panjabi?sort=new" }] }).success).toBe(true);
  });
  it("refuses markup, empty menus and more than 8 links", () => {
    expect(headerConfigSchema.safeParse({ ...DEFAULT_HEADER, links: [{ label: "<b>Hi</b>", href: "/" }] }).success).toBe(false);
    expect(headerConfigSchema.safeParse({ ...DEFAULT_HEADER, links: [] }).success).toBe(false);
    expect(headerConfigSchema.safeParse({ ...DEFAULT_HEADER, links: Array.from({ length: 9 }, () => ({ label: "A", href: "/a" })) }).success).toBe(false);
    expect(footerConfigSchema.safeParse({ ...DEFAULT_FOOTER, about: "<script>" }).success).toBe(false);
  });
  it("needs every home section exactly once", () => {
    const reversed = { ...DEFAULT_HOME, sections: [...DEFAULT_HOME.sections].reverse() };
    expect(homeConfigSchema.safeParse(reversed).success).toBe(true);
    const dup = { ...DEFAULT_HOME, sections: HOME_SECTION_IDS.map(() => ({ id: "rail", visible: true })) };
    expect(homeConfigSchema.safeParse(dup).success).toBe(false);
    expect(homeConfigSchema.safeParse({ ...DEFAULT_HOME, sections: DEFAULT_HOME.sections.slice(1) }).success).toBe(false);
  });
  it("adds sections that are newer than a saved home config, keeping its order and titles", () => {
    const saved = {
      ...DEFAULT_HOME,
      featured_title: "Our picks",
      sections: DEFAULT_HOME.sections.filter((s) => s.id !== "colour_drop").reverse().map((s) => ({ ...s, visible: s.id !== "rail" })),
    };
    const upgraded = readConfig(homeConfigSchema, upgradeHomeConfig(saved), DEFAULT_HOME);
    expect(upgraded.featured_title).toBe("Our picks");
    expect(upgraded.sections.map((s) => s.id)).toEqual(["reviews", "new_arrivals", "featured", "departments", "colour_drop", "rail", "virtualfit"]);
    expect(upgraded.sections.find((s) => s.id === "rail")?.visible).toBe(false);
    expect(upgradeHomeConfig(null)).toBeNull();
  });
  it("falls back to defaults for stored junk", () => {
    expect(readConfig(cardConfigSchema, { ratio: "16/9" }, DEFAULT_CARDS)).toEqual(DEFAULT_CARDS);
    expect(readConfig(cardConfigSchema, null, DEFAULT_CARDS)).toEqual(DEFAULT_CARDS);
  });
  it("turns card options into CSS switches", () => {
    expect(cardDataAttributes({ ...DEFAULT_CARDS, style_code: false, ratio: "1/1" })).toMatchObject({ "data-card-code": "off", "data-card-sale": "on", "data-card-ratio": "1-1" });
  });
});
