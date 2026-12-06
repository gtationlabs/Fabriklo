import { garmentKind, type GarmentKind } from "@/components/shop/garment-art";
import type { ProductCard } from "./queries";
import { compareSizes } from "./sizes";

/**
 * Data for the home page "Colour drop" section: one garment shown in several
 * colourways. Each colourway is a real colour of a real product in the
 * catalogue (so every swatch can be bought), picked outerwear-first and
 * product-by-product so neighbouring swatches usually share a silhouette.
 */

export type ColourWayVariant = { id: string; size: string; available: number };

export type ColourWay = {
  key: string;
  slug: string;
  title: string;
  subtitle: string;
  colour: string;
  /** The garment's own colour. */
  hex: string;
  /** Background the colour floods the stage with: a theme-warmed tone of the garment colour. */
  stage: string;
  /** Text colour that reads on `stage`. */
  ink: string;
  kind: GarmentKind;
  quilted: boolean;
  priceMinor: number;
  compareMinor: number | null;
  sizes: string[];
  /** Sellable variants of this colour, when the database has them (empty for the demo fallback). */
  variants: ColourWayVariant[];
};

export type ColourDropCopy = {
  eyebrow: string;
  heading: string;
  detailsEyebrow: string;
  detailsHeading: string;
  detailsBody: string;
  indexEyebrow: string;
  indexHeading: string;
};

/** Section wording. Edit here; nothing in it is a product claim. */
export const COLOUR_DROP_COPY: ColourDropCopy = {
  eyebrow: "The colour drop",
  heading: "Pick a colour. It floods the stage.",
  detailsEyebrow: "The details",
  detailsHeading: "Made to be looked at.",
  detailsBody: "Four things we check on every piece before it leaves the workroom. Scroll and the garment shows you each one.",
  indexEyebrow: "The whole range",
  indexHeading: "Every colour, one list.",
};

export type GarmentDetail = { title: string; body: string; x: number; y: number; scale: number };

/**
 * The four close-ups of the "Every detail" scroll, per silhouette. x / y are the
 * spot to zoom to inside the 200 × 244 garment drawing; the wording describes
 * what the drawing shows, so keep it general unless a product needs its own.
 */
export const GARMENT_DETAILS: Record<GarmentKind, GarmentDetail[]> = {
  jacket: [
    { title: "Stand collar", body: "Cut high at the neck so it sits close when zipped all the way up.", x: 100, y: 34, scale: 1.7 },
    { title: "Full-length zip", body: "One clean line from hem to collar, easy to open with one hand.", x: 100, y: 120, scale: 1.5 },
    { title: "Angled pockets", body: "Set where your hands fall naturally, deep enough for a phone.", x: 68, y: 158, scale: 1.7 },
    { title: "Finished hem", body: "A banded hem keeps the shape and stops the jacket riding up.", x: 100, y: 204, scale: 1.6 },
  ],
  coat: [
    { title: "Notched lapel", body: "A sharp lapel that frames a shirt or a knit.", x: 100, y: 40, scale: 1.7 },
    { title: "Button front", body: "Spaced buttons that close neatly over layers.", x: 112, y: 100, scale: 1.6 },
    { title: "Tie belt", body: "Cinch it at the waist or leave it loose.", x: 100, y: 128, scale: 1.5 },
    { title: "Long line", body: "Falls below the knee for a clean, tailored drop.", x: 100, y: 214, scale: 1.4 },
  ],
  hoodie: [
    { title: "Lined hood", body: "Roomy enough to pull up over a cap.", x: 100, y: 40, scale: 1.65 },
    { title: "Drawcords", body: "Flat cords that stay put and do not tangle.", x: 100, y: 76, scale: 1.8 },
    { title: "Kangaroo pocket", body: "One deep pocket across the front.", x: 100, y: 170, scale: 1.5 },
    { title: "Ribbed hem", body: "Holds its shape wash after wash.", x: 100, y: 208, scale: 1.6 },
  ],
  shirt: [
    { title: "Pointed collar", body: "Holds its shape with or without a tie.", x: 100, y: 32, scale: 1.7 },
    { title: "Button placket", body: "Evenly spaced buttons down a straight placket.", x: 104, y: 110, scale: 1.6 },
    { title: "Chest pocket", body: "A neat patch pocket on the left chest.", x: 77, y: 82, scale: 1.8 },
    { title: "Long sleeves", body: "Cut to roll up or wear down.", x: 176, y: 150, scale: 1.5 },
  ],
  polo: [
    { title: "Polo collar", body: "Soft collar that lies flat.", x: 100, y: 30, scale: 1.7 },
    { title: "Two-button placket", body: "Open or closed, it keeps its line.", x: 100, y: 48, scale: 1.8 },
    { title: "Short sleeves", body: "Sits at mid-arm.", x: 176, y: 62, scale: 1.6 },
    { title: "Straight hem", body: "Wear it tucked or out.", x: 100, y: 212, scale: 1.5 },
  ],
  tee: [
    { title: "Crew neck", body: "A close round neck that holds its shape.", x: 100, y: 30, scale: 1.7 },
    { title: "Shoulder seam", body: "Set to sit right on the shoulder.", x: 52, y: 30, scale: 1.7 },
    { title: "Short sleeves", body: "Sits at mid-arm.", x: 176, y: 62, scale: 1.6 },
    { title: "Straight hem", body: "Wear it tucked or out.", x: 100, y: 212, scale: 1.5 },
  ],
  trouser: [
    { title: "Waistband", body: "A flat waistband with belt loops.", x: 100, y: 34, scale: 1.7 },
    { title: "Fly front", body: "A neat, flat fly.", x: 100, y: 62, scale: 1.8 },
    { title: "Side pockets", body: "Slanted to sit flat on the hip.", x: 68, y: 50, scale: 1.7 },
    { title: "Long leg", body: "Hemmed to break just above the shoe.", x: 70, y: 210, scale: 1.5 },
  ],
};

const HEX = /^#[0-9a-f]{6}$/i;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
}

/** Mixes `b` into `a` by `t` (0 = all a, 1 = all b). */
export function mixHex(a: string, b: string, t: number) {
  const x = rgb(a);
  const y = rgb(b);
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

export function luma(hex: string) {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Theme colours (app/globals.css) the stage tones are warmed with.
const CREAM = "#f6f0e6";
const BRONZE = "#9c6b30";
const ESPRESSO = "#2b1d14";

/**
 * The stage colour for a garment colour: light garments sit on a bronze-warmed
 * tone, dark ones on a cream-lifted tone of themselves, so the garment always
 * stands out from the flood while keeping the store's warm palette.
 */
export function stageTone(hex: string): { stage: string; ink: string } {
  const h = HEX.test(hex) ? hex : "#c9b79c";
  const l = luma(h);
  let stage: string;
  if (l > 170) stage = mixHex(h, BRONZE, 0.62);
  else if (l < 45) stage = mixHex(mixHex(h, ESPRESSO, 0.4), CREAM, 0.3);
  else stage = mixHex(h, CREAM, 0.28);
  return { stage, ink: luma(stage) > 165 ? ESPRESSO : "#ffffff" };
}

const PRIORITY: Record<string, number> = { outerwear: 0, shirts: 1, polos: 2, "t-shirts": 3, pants: 4 };

/**
 * Picks up to `max` colourways from the catalogue. Products are ordered
 * outerwear-first, featured-first and most-colours-first; each product
 * contributes all of its colours before the next, and a colour name is only
 * used once.
 */
export function pickColourWays(
  products: ProductCard[],
  variantsBySlug: Map<string, { id: string; size: string; color: string; available: number }[]> = new Map(),
  max = 5,
): ColourWay[] {
  const ranked = products
    .filter((p) => p.category_slug !== "accessories" && p.available > 0 && p.colors.length > 0)
    .sort(
      (a, b) =>
        (PRIORITY[a.category_slug ?? ""] ?? 9) - (PRIORITY[b.category_slug ?? ""] ?? 9) ||
        Number(b.featured) - Number(a.featured) ||
        b.colors.length - a.colors.length,
    );
  const seen = new Set<string>();
  const out: ColourWay[] = [];
  for (const p of ranked) {
    for (const c of p.colors) {
      if (out.length >= max) return out;
      const name = c.name.trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const hex = c.hex && HEX.test(c.hex) ? c.hex.toLowerCase() : "#c9b79c";
      const variants = (variantsBySlug.get(p.slug) ?? [])
        .filter((v) => v.color === c.name)
        .sort((x, y) => compareSizes(x.size, y.size))
        .map((v) => ({ id: v.id, size: v.size, available: v.available }));
      out.push({
        key: `${p.slug}:${name.toLowerCase()}`,
        slug: p.slug,
        title: p.title,
        subtitle: p.subtitle,
        colour: name,
        hex,
        ...stageTone(hex),
        kind: garmentKind(p.category_slug, p.title),
        quilted: /quilt|puffer|padded/i.test(`${p.title} ${p.subtitle}`),
        priceMinor: p.min_price_minor,
        compareMinor: p.max_compare_at_minor,
        sizes: variants.length ? variants.map((v) => v.size) : p.sizes,
        variants,
      });
    }
  }
  return out;
}

/** Product page link that opens on the chosen colour. */
export function colourHref(way: Pick<ColourWay, "slug" | "colour">) {
  return `/product/${way.slug}?color=${encodeURIComponent(way.colour)}`;
}
