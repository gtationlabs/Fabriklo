import { describe, expect, it } from "vitest";
import { colourHref, luma, mixHex, pickColourWays, stageTone, GARMENT_DETAILS } from "@/lib/catalog/colour-drop";
import { demoProductCards } from "@/lib/catalog/demo-catalog";

describe("colour drop", () => {
  it("picks five distinct colours, outerwear first, no accessories", () => {
    const ways = pickColourWays(demoProductCards());
    expect(ways).toHaveLength(5);
    expect(new Set(ways.map((w) => w.colour.toLowerCase())).size).toBe(5);
    expect(ways[0]!.slug).toBe("quilted-bomber-jacket");
    expect(ways[0]!.quilted).toBe(true);
    expect(ways.every((w) => !["canvas-baseball-cap", "leather-belt", "everyday-tote-bag", "cotton-crew-socks-3-pack"].includes(w.slug))).toBe(true);
  });

  it("skips sold-out products and attaches sorted variants of the matching colour", () => {
    const cards = demoProductCards().map((c) => (c.slug === "belted-trench-coat" ? { ...c, available: 0 } : c));
    const variants = new Map([
      [
        "quilted-bomber-jacket",
        [
          { id: "v-xl", size: "XL", color: "Black", available: 2 },
          { id: "v-m", size: "M", color: "Black", available: 1 },
          { id: "v-o", size: "M", color: "Olive", available: 0 },
        ],
      ],
    ]);
    const ways = pickColourWays(cards, variants);
    expect(ways.some((w) => w.slug === "belted-trench-coat")).toBe(false);
    const black = ways.find((w) => w.colour === "Black")!;
    expect(black.variants.map((v) => v.id)).toEqual(["v-m", "v-xl"]);
    expect(black.sizes).toEqual(["M", "XL"]);
    expect(ways.find((w) => w.colour === "Olive")!.variants).toHaveLength(1);
  });

  it("gives every stage a readable ink", () => {
    for (const hex of ["#111111", "#ffffff", "#f3ebdd", "#556b2f", "#808080", "#c3b091"]) {
      const { stage, ink } = stageTone(hex);
      expect(stage).toMatch(/^#[0-9a-f]{6}$/);
      expect(Math.abs(luma(stage) - luma(ink))).toBeGreaterThan(70);
      expect(Math.abs(luma(stage) - luma(hex))).toBeGreaterThan(15);
    }
  });

  it("mixes colours and builds colour links", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(colourHref({ slug: "zip-hoodie", colour: "Heather Grey" })).toBe("/product/zip-hoodie?color=Heather%20Grey");
  });

  it("has four close-ups inside the drawing for every silhouette", () => {
    for (const list of Object.values(GARMENT_DETAILS)) {
      expect(list).toHaveLength(4);
      for (const d of list) {
        expect(d.x).toBeGreaterThanOrEqual(0);
        expect(d.x).toBeLessThanOrEqual(200);
        expect(d.y).toBeGreaterThanOrEqual(0);
        expect(d.y).toBeLessThanOrEqual(244);
      }
    }
  });
});
