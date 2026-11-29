import { describe, expect, it } from "vitest";
import { buildCsp } from "@/lib/security/csp";
import { ARC_XS_DESKTOP, VIRTUALFIT_CARD_COUNT, VIRTUALFIT_IMAGE_HOST, VIRTUALFIT_ITEMS, cardPose, mod, targetForCard, xAt } from "@/lib/tryon/virtualfit";

const W = 1000;
const H = 800;
const xs = ARC_XS_DESKTOP.map((v) => v * W);
const pose = (i: number, pos: number) => cardPose({ i, pos, count: VIRTUALFIT_CARD_COUNT, xs, H, ie: 1, wave: 0, sx: 0 });

describe("VirtualFit arc maths", () => {
  it("has five items shown twice", () => {
    expect(VIRTUALFIT_ITEMS.map((i) => i.n)).toEqual(["Basic T-shirt", "Basic Sweater", "Linen Shirt", "Grey Hoodie", "Ringer Tee"]);
    expect(VIRTUALFIT_CARD_COUNT).toBe(10);
  });

  it("interpolates the arc table and clamps past the last stop", () => {
    expect(xAt(xs, 0)).toBe(0);
    expect(xAt(xs, 1)).toBeCloseTo(215);
    expect(xAt(xs, 1.5)).toBeCloseTo(280);
    expect(xAt(xs, 9)).toBeCloseTo(520);
  });

  it("hides the centred card behind the model", () => {
    const p = pose(0, 0);
    expect(p).toMatchObject({ x: 0, s: 0.55, z: -260, opacity: 0, zIndex: 1 });
  });

  it("places neighbours on either side, tilted toward the centre", () => {
    const right = pose(1, 0);
    const left = pose(9, 0);
    expect(right.x).toBeCloseTo(215);
    expect(left.x).toBeCloseTo(-215);
    expect(right.ry).toBeCloseTo(-16);
    expect(left.ry).toBeCloseTo(16);
    expect(right.s).toBe(1);
    expect(right.zIndex).toBe(90);
    expect(right.blur).toBe(0);
  });

  it("shrinks, blurs and fades cards toward the edge", () => {
    const p = pose(4, 0);
    expect(p.s).toBeCloseTo(1 / (1 + 0.3 * Math.pow(3, 1.15)));
    expect(p.z).toBe(-330);
    expect(p.ry).toBeCloseTo(-34);
    expect(p.blur).toBeCloseTo(2.4 * 2.4);
    expect(p.opacity).toBeCloseTo(0.25);
    expect(pose(5, 0).opacity).toBe(0);
  });

  it("brings a clicked card to the centre by the shortest way round", () => {
    expect(targetForCard(2, 0, 10)).toBe(2);
    expect(targetForCard(8, 0, 10)).toBe(-2);
    expect(targetForCard(1, 13.2, 10)).toBe(11);
    expect(mod(-1, 5)).toBe(4);
  });

  it("allows the demo image host in the CSP", () => {
    const csp = buildCsp({ nonce: "n", isDev: false, supabaseOrigin: "", ga4: false, pixel: false, turnstile: false, sentryOrigin: null });
    expect(csp.split(";").find((d) => d.trim().startsWith("img-src"))).toContain(VIRTUALFIT_IMAGE_HOST);
  });
});
