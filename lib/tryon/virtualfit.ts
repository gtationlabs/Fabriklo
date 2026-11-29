/**
 * Data for the VirtualFit spatial try-on arc on /try-on.
 *
 * The three image sheets are the reference demo's hosted images (a living
 * room, one model shown in five outfits, and a ghost-mannequin garment
 * sheet). Swap them for Fabriklo's own photography by replacing the URLs and
 * the crop numbers below; nothing else in the component needs to change.
 */

/** Host the sheets are served from. lib/security/csp.ts allows it in img-src. */
export const VIRTUALFIT_IMAGE_HOST = "https://images.higgs.ai";

export const VIRTUALFIT_IMAGES = {
  room: `${VIRTUALFIT_IMAGE_HOST}/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261104_080623_c94c85a3-23d5-4a0c-afff-41be1b5b8191.png&w=2400&q=85`,
  model: `${VIRTUALFIT_IMAGE_HOST}/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261104_080717_e02cb856-b812-4c9b-9b86-8a741c7f65eb.png&w=2688&q=85`,
  garments: `${VIRTUALFIT_IMAGE_HOST}/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261104_080719_f5a4cca2-cf42-4957-ab3b-ddec34d2b71a.png&w=2048&q=85`,
} as const;

export type VirtualFitColour = readonly [name: string, hex: string];

export type VirtualFitItem = {
  /** Name shown on the card and the buy card. */
  n: string;
  /** Price in whole dollars, shown as `$NN`. */
  p: number;
  /** Garment sheet background-position (x %, y %). */
  g: readonly [number, number];
  /** Model sheet background-position-x (%). */
  m: number;
  /** Colour options: [label, swatch hex]. */
  c: readonly VirtualFitColour[];
};

export const VIRTUALFIT_ITEMS: readonly VirtualFitItem[] = [
  {
    n: "Basic T-shirt",
    p: 45,
    g: [1.14, 3.06],
    m: 0.37,
    c: [
      ["White", "#f4f2ee"],
      ["Ash", "#c9c7c2"],
      ["Charcoal", "#3b3c3f"],
      ["Navy", "#27324d"],
    ],
  },
  {
    n: "Basic Sweater",
    p: 105,
    g: [49.7, 1.39],
    m: 25.0,
    c: [
      ["White", "#f6f4ef"],
      ["Oat", "#ddd3c2"],
      ["Sage", "#b9c2ae"],
      ["Black", "#1f1f21"],
    ],
  },
  {
    n: "Linen Shirt",
    p: 95,
    g: [98.2, 3.33],
    m: 49.86,
    c: [
      ["White", "#f7f6f1"],
      ["Sand", "#d9ccb4"],
      ["Sky", "#bcd0e2"],
      ["Olive", "#717556"],
    ],
  },
  {
    n: "Grey Hoodie",
    p: 110,
    g: [1.14, 93.3],
    m: 74.77,
    c: [
      ["Heather", "#a9a9a8"],
      ["Bone", "#e6e1d6"],
      ["Forest", "#33463a"],
      ["Black", "#1f1f21"],
    ],
  },
  {
    n: "Ringer Tee",
    p: 55,
    g: [49.7, 95.3],
    m: 99.35,
    c: [
      ["White / Black", "#f4f2ee"],
      ["Cream / Navy", "#efe6d3"],
      ["Grey / Red", "#c9c7c2"],
      ["White / Green", "#e9efe8"],
    ],
  },
];

export const VIRTUALFIT_TABS = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Shoes",
  "Accessories",
] as const;
export const VIRTUALFIT_SIZES = ["S", "M", "L", "XL"] as const;

/** Two copies of the items, so the arc loops seamlessly. */
export const VIRTUALFIT_CARD_COUNT = VIRTUALFIT_ITEMS.length * 2;

/** Horizontal arc stops as fractions of the stage width (index = cards from centre). */
export const ARC_XS_DESKTOP = [0, 0.215, 0.345, 0.432, 0.49, 0.52] as const;
export const ARC_XS_PHONE = [0, 0.36, 0.5, 0.56, 0.6, 0.62] as const;

export const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Linear interpolation through the arc table; `xs` already scaled to px. */
export function xAt(xs: readonly number[], a: number): number {
  const last = xs.length - 1;
  if (a >= last) return xs[last];
  const i = Math.floor(a);
  return xs[i] + (xs[i + 1] - xs[i]) * (a - i);
}

export type CardPose = {
  x: number;
  y: number;
  z: number;
  ry: number;
  s: number;
  opacity: number;
  blur: number;
  zIndex: number;
};

/**
 * Pose of card `i` for arc position `pos` (spec section 5). `ie` is the intro
 * ease, `wave` the raw bob (sin(t·1.1 + seed)·H·.006, 0 for reduced motion), `sx` the smoothed pointer offset.
 */
export function cardPose(o: {
  i: number;
  pos: number;
  count: number;
  xs: readonly number[];
  H: number;
  ie: number;
  wave: number;
  sx: number;
}): CardPose {
  const half = o.count / 2;
  const u = mod(o.i - o.pos + half, o.count) - half;
  const a = Math.abs(u);
  const sg = Math.sign(u);
  let s: number;
  let z: number;
  let opacity: number;
  let ry: number;
  let blur = 0;
  if (a < 1) {
    s = 0.55 + 0.45 * a;
    z = -260 * (1 - a);
    opacity = a;
    ry = -sg * 16 * a;
  } else {
    s = 1 / (1 + 0.3 * Math.pow(a - 1, 1.15));
    z = -110 * (a - 1);
    opacity = 1;
    ry = -sg * (16 + 9 * Math.min(2, a - 1));
    blur = Math.max(0, a - 1.6) * 2.4;
  }
  if (a > 3.4) opacity = Math.max(0, 1 - (a - 3.4) / 0.8);
  ry += o.sx * 10;
  return {
    x: sg * xAt(o.xs, a) * o.ie,
    y: o.wave * Math.min(1, a) - (1 - s) * o.H * 0.04,
    z,
    ry,
    s,
    opacity: opacity * o.ie,
    blur,
    zIndex: a < 1 ? 1 : Math.round(100 - 10 * a),
  };
}

/** Arc target that brings card `i` to the centre from position `pos`. */
export function targetForCard(i: number, pos: number, count: number): number {
  const half = count / 2;
  return Math.round(pos + (mod(i - pos + half, count) - half));
}
