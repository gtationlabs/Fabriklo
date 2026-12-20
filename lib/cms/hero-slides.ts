import type { HomeSlide } from "./slides";

/**
 * One banner in the home hero: a full-screen photo with a small eyebrow line,
 * a large title and an outlined button, all edited in Admin → Slider.
 */
export type HeroSlide = {
  id: string;
  src: string;
  /** Responsive sources, when the image ships in several widths (the bundled banners do). */
  srcSet?: string;
  alt: string;
  /** Small line above the title, e.g. "Winter Special". */
  eyebrow: string;
  /** Large title, e.g. "Hoodie". */
  title: string;
  /** Optional short line under the title. */
  subtitle: string;
  /** Button label; shown only when the slide has a link. */
  cta: string;
  href: string | null;
  /** "dark" = white text over a darker photo (default); "light" = dark text over a pale photo. */
  theme: "dark" | "light";
  /** CSS object-position for the photo on wide screens, so faces stay in frame. */
  focus?: string;
  /** object-position on phones (portrait crop), when it differs. */
  focusMobile?: string;
};

/** Knobs for the hero banner slider, in one place so the feel is easy to tune. */
export const HERO_SLIDER_TUNING = {
  /** How long each banner stays before the next one fades in. */
  intervalMs: 6000,
  /** Length of the cross-fade between banners. */
  transitionMs: 1100,
  /** Slow zoom on the photo while it is showing (1 = off). */
  kenBurnsScale: 1.06,
} as const;

/** Button text when a banner has a link but no label of its own. */
export const DEFAULT_CTA = "Shop now";

const bundledSrcSet = (path: string) => {
  const base = path.replace(/\.webp$/, "");
  return `${base}-768.webp 768w, ${base}-1280.webp 1280w, ${path} 2400w`;
};

/**
 * Banners shown until the owner switches on their own in Admin → Slider.
 * Free-licence stock photos (Pexels licence: commercial use, no attribution needed),
 * placeholders for Fabriklo's own campaign shoot.
 */
export const DEFAULT_HERO_BANNERS: HeroSlide[] = (
  [
  { id: "default-1", src: "/assets/hero/banner-01.webp", alt: "Two men in cream hooded sweatshirts", eyebrow: "Winter Special", title: "Hoodie", subtitle: "", cta: "Shop now", href: "/men", theme: "dark", focus: "55% 8%", focusMobile: "88% 10%" },
  { id: "default-2", src: "/assets/hero/banner-02.webp", alt: "Man in a black leather biker jacket, arms folded", eyebrow: "Winter Special", title: "Leather Jacket", subtitle: "", cta: "Click here", href: "/shop?q=jacket", theme: "dark", focus: "60% 20%", focusMobile: "58% 20%" },
  { id: "default-3", src: "/assets/hero/banner-03.webp", alt: "Man in a padded jacket in front of snowy mountains", eyebrow: "Fabriklo Special", title: "Winter Collection 26/27", subtitle: "", cta: "Shop now", href: "/collections/new-arrivals", theme: "light", focus: "55% 25%", focusMobile: "57% 30%" },
  { id: "default-4", src: "/assets/hero/banner-04.webp", alt: "Man in a black and cream striped sweater", eyebrow: "Winter Special", title: "Sweater", subtitle: "", cta: "Shop now", href: "/men", theme: "dark", focus: "62% 20%", focusMobile: "52% 20%" },
  { id: "default-5", src: "/assets/hero/banner-05.webp", alt: "Woman in a camel trench coat walking along a city pavement", eyebrow: "New Season", title: "Long Coat", subtitle: "", cta: "Click here", href: "/women", theme: "dark", focus: "68% 35%", focusMobile: "66% 40%" },
  ] satisfies Omit<HeroSlide, "srcSet">[]
).map((s) => ({ ...s, srcSet: bundledSrcSet(s.src) }));

/**
 * Banners for the hero: the ones switched on in Admin → Slider, else the bundled defaults.
 * (The old store-render pictures are no longer used on the home page.)
 */
export function buildHeroSlides(adminSlides: HomeSlide[]): HeroSlide[] {
  if (!adminSlides.length) return DEFAULT_HERO_BANNERS;
  return adminSlides.map((s) => ({
    id: s.id,
    src: s.image,
    alt: s.alt || s.title,
    eyebrow: s.eyebrow,
    title: s.title,
    subtitle: s.subtitle,
    cta: s.cta || DEFAULT_CTA,
    href: s.href,
    theme: s.theme,
  }));
}
