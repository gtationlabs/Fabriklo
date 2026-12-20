import { describe, expect, it } from "vitest";
import { buildHeroSlides, DEFAULT_CTA, DEFAULT_HERO_BANNERS, HERO_SLIDER_TUNING } from "@/lib/cms/hero-slides";
import type { HomeSlide } from "@/lib/cms/slides";

const banner: HomeSlide = { id: "b1", title: "Hoodie", subtitle: "", eyebrow: "Winter Special", image: "https://x.supabase.co/storage/v1/object/public/site-media/slides/a.webp", alt: "Model in a cream hoodie", href: "/men", cta: "Click here", theme: "dark" };

describe("buildHeroSlides", () => {
  it("uses the banners from Admin → Slider, with their text and button", () => {
    expect(buildHeroSlides([banner])).toEqual([
      { id: "b1", src: banner.image, alt: "Model in a cream hoodie", eyebrow: "Winter Special", title: "Hoodie", subtitle: "", cta: "Click here", href: "/men", theme: "dark" },
    ]);
  });

  it("falls back to the title for alt text and to “Shop now” for the button", () => {
    const [s] = buildHeroSlides([{ ...banner, alt: "", cta: "" }]);
    expect(s.alt).toBe("Hoodie");
    expect(s.cta).toBe(DEFAULT_CTA);
  });

  it("shows the five bundled banners, not the store renders, when none are switched on", () => {
    const slides = buildHeroSlides([]);
    expect(slides).toBe(DEFAULT_HERO_BANNERS);
    expect(slides).toHaveLength(5);
    for (const s of slides) {
      expect(s.src).toMatch(/^\/assets\/hero\/banner-0\d\.webp$/);
      expect(s.srcSet).toContain("-768.webp 768w");
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.href).toMatch(/^\//);
      expect(s.alt.length).toBeGreaterThan(10);
    }
    expect(slides.map((s) => s.src).join()).not.toContain("/assets/store/");
  });

  it("keeps the tuning sane", () => {
    expect(HERO_SLIDER_TUNING.transitionMs).toBeLessThan(HERO_SLIDER_TUNING.intervalMs);
    expect(HERO_SLIDER_TUNING.kenBurnsScale).toBeGreaterThanOrEqual(1);
  });
});
