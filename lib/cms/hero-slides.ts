import type { HomeSlide } from "./slides";
import type { HeroScene } from "./hero";
import { heroSrcSet } from "./hero-media";

/** One picture in the home hero slider. Image only: no overlaid title or text. */
export type HeroSlide = {
  id: string;
  src: string;
  /** Responsive sources, when the image ships in several widths (the store renders do). */
  srcSet?: string;
  alt: string;
  /** Where a click on the picture goes, if anywhere. */
  href: string | null;
};

/** Transition between slides. "cube" turns the slider like a box; "flip" swings each picture over like a card. */
export type HeroSliderEffect = "cube" | "flip";

/** Knobs for the hero slider, in one place so the look is easy to tune. */
export const HERO_SLIDER_TUNING = {
  effect: "cube" as HeroSliderEffect,
  /** How long each picture stays before the next one turns in. */
  intervalMs: 5500,
  /** Length of the 3D turn. */
  transitionMs: 1100,
  /** Slow zoom on the picture while it is showing (1 = off). */
  kenBurnsScale: 1.08,
  /** Tilt toward the pointer on desktop, in degrees (0 = off). */
  pointerTiltDeg: 3,
} as const;

/**
 * Slides for the hero, in order of preference:
 * 1. Banners switched on in Admin → Slider (the owner's own pictures).
 * 2. The published pictures from Admin → Content & hero (the store renders until replaced).
 */
export function buildHeroSlides(adminSlides: HomeSlide[], scenes: HeroScene[]): HeroSlide[] {
  if (adminSlides.length) {
    return adminSlides.map((s) => ({ id: s.id, src: s.image, alt: s.alt || s.title, href: s.href }));
  }
  return scenes.map((s) => ({
    id: `scene-${s.position}`,
    src: s.image_path,
    srcSet: heroSrcSet(s.image_path),
    alt: s.image_alt,
    href: s.cta_href,
  }));
}
