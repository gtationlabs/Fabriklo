import { z } from "zod";

/**
 * Frontend Editor settings (Admin → Frontend Editor): header menu, home page
 * section order, product card options and footer text. Stored as public
 * site_settings rows `storefront.*`, written only through the audited
 * `admin_update_storefront_setting` RPC (cms.edit). Pure, so the admin forms,
 * the storefront and the tests share one definition and one set of defaults.
 */

const noAngle = (s: string) => !/[<>]/.test(s);
const text = (max: number, min = 0) => z.string().trim().min(min).max(max).refine(noAngle, "No angle brackets");
/** Same-site paths only (no protocol, no //host). */
const sitePath = z.string().trim().max(200).regex(/^\/(?!\/)[^\s<>]*$/, "Use a page on this site, starting with /");

export const navLinkSchema = z.object({ label: text(30, 1), href: sitePath });

export const headerConfigSchema = z.object({
  links: z.array(navLinkSchema).min(1, "Keep at least one menu link").max(8, "At most 8 menu links"),
  outlets: z.object({ show: z.boolean(), label: text(20, 1), href: sitePath }),
  show_search: z.boolean(),
});
export type HeaderConfig = z.infer<typeof headerConfigSchema>;

export const HOME_SECTION_IDS = ["virtualfit", "rail", "departments", "colour_drop", "featured", "new_arrivals", "reviews"] as const;
export type HomeSectionId = (typeof HOME_SECTION_IDS)[number];

export const HOME_SECTION_LABELS: Record<HomeSectionId, { label: string; hint: string }> = {
  virtualfit: { label: "VirtualFit try-on", hint: "The full-screen try-on arc under the hero." },
  rail: { label: "On the rail", hint: "Hanging clothes that turn on hover." },
  departments: { label: "Menswear, Womenswear, Accessories", hint: "Category rows with product cards." },
  colour_drop: { label: "Colour drop", hint: "One piece in every colour: colour stage, details, colour split and colour index." },
  featured: { label: "Featured", hint: "Eight featured products." },
  new_arrivals: { label: "New arrivals", hint: "The four newest products." },
  reviews: { label: "What customers say", hint: "Customer reviews (samples until three real reviews are featured)." },
};

export const homeConfigSchema = z.object({
  sections: z
    .array(z.object({ id: z.enum(HOME_SECTION_IDS), visible: z.boolean() }))
    .length(HOME_SECTION_IDS.length)
    .refine((s) => new Set(s.map((x) => x.id)).size === HOME_SECTION_IDS.length, "Each section once"),
  featured_title: text(40, 1),
  new_title: text(40, 1),
});
export type HomeConfig = z.infer<typeof homeConfigSchema>;

export const CARD_RATIOS = ["4/5", "3/4", "1/1"] as const;
export const cardConfigSchema = z.object({
  style_code: z.boolean(),
  sale_badge: z.boolean(),
  discount: z.boolean(),
  colours: z.boolean(),
  quick_add: z.boolean(),
  wishlist: z.boolean(),
  ratio: z.enum(CARD_RATIOS),
});
export type CardConfig = z.infer<typeof cardConfigSchema>;

export const footerConfigSchema = z.object({
  about: text(300),
  bottom_note: text(160),
  show_newsletter: z.boolean(),
  show_contact: z.boolean(),
});
export type FooterConfig = z.infer<typeof footerConfigSchema>;

export const DEFAULT_HEADER: HeaderConfig = {
  links: [
    { href: "/collections/new-arrivals", label: "New Arrivals" },
    { href: "/men", label: "Men" },
    { href: "/women", label: "Women" },
    { href: "/category/accessories", label: "Accessories" },
    { href: "/shop", label: "Shop all" },
  ],
  outlets: { show: true, label: "Outlets", href: "/stores" },
  show_search: true,
};

export const DEFAULT_HOME: HomeConfig = {
  sections: HOME_SECTION_IDS.map((id) => ({ id, visible: true })),
  featured_title: "Featured",
  new_title: "New arrivals",
};

export const DEFAULT_CARDS: CardConfig = { style_code: true, sale_badge: true, discount: true, colours: true, quick_add: true, wishlist: true, ratio: "4/5" };

export const DEFAULT_FOOTER: FooterConfig = {
  about: "",
  bottom_note: "",
  show_newsletter: true,
  show_contact: true,
};

export const STOREFRONT_KEYS = {
  header: "storefront.header",
  home: "storefront.home",
  cards: "storefront.cards",
  footer: "storefront.footer",
} as const;

/**
 * A home config saved before a section existed: drop unknown ids and add each
 * missing section (shown) after the one it follows by default, so saved
 * titles and order survive new sections.
 */
export function upgradeHomeConfig(value: unknown): unknown {
  if (!value || typeof value !== "object" || !Array.isArray((value as { sections?: unknown }).sections)) return value;
  const known = new Set<string>(HOME_SECTION_IDS);
  const sections = ((value as { sections: unknown[] }).sections).filter(
    (s): s is { id: HomeSectionId; visible: boolean } =>
      !!s && typeof s === "object" && known.has(String((s as { id?: unknown }).id)),
  );
  for (const [i, id] of HOME_SECTION_IDS.entries()) {
    if (sections.some((s) => s.id === id)) continue;
    const prev = HOME_SECTION_IDS[i - 1];
    const at = prev ? sections.findIndex((s) => s.id === prev) + 1 : 0;
    sections.splice(at, 0, { id, visible: true });
  }
  return { ...(value as object), sections };
}

/** A stored value, or the defaults when it is missing or no longer valid. */
export function readConfig<T>(schema: z.ZodType<T>, value: unknown, fallback: T): T {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

/** CSS switches the cards read (see globals.css), so one setting reaches server- and client-rendered cards alike. */
export function cardDataAttributes(c: CardConfig): Record<string, string> {
  return {
    "data-card-code": c.style_code ? "on" : "off",
    "data-card-sale": c.sale_badge ? "on" : "off",
    "data-card-discount": c.discount ? "on" : "off",
    "data-card-colours": c.colours ? "on" : "off",
    "data-card-quick": c.quick_add ? "on" : "off",
    "data-card-wish": c.wishlist ? "on" : "off",
    "data-card-ratio": c.ratio.replace("/", "-"),
  };
}
