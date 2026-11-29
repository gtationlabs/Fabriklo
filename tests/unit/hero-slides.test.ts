import { describe, expect, it } from "vitest";
import { buildHeroSlides, HERO_SLIDER_TUNING } from "@/lib/cms/hero-slides";
import { FALLBACK_SCENES } from "@/lib/cms/hero-fallback";
import type { HomeSlide } from "@/lib/cms/slides";

const banner: HomeSlide = { id: "b1", title: "Eid edit", subtitle: "", eyebrow: "", image: "https://x.supabase.co/storage/v1/object/public/site-media/slides/a.webp", alt: "Model in a linen kurta", href: "/shop", cta: "Shop", theme: "dark" };

describe("buildHeroSlides", () => {
  it("prefers banners from Admin → Slider", () => {
    expect(buildHeroSlides([banner], FALLBACK_SCENES)).toEqual([{ id: "b1", src: banner.image, alt: "Model in a linen kurta", href: "/shop" }]);
  });

  it("falls back to the title when a banner has no alt text", () => {
    expect(buildHeroSlides([{ ...banner, alt: "" }], [])[0].alt).toBe("Eid edit");
  });

  it("uses the store pictures, with responsive sources, when no banners are on", () => {
    const slides = buildHeroSlides([], FALLBACK_SCENES);
    expect(slides).toHaveLength(5);
    expect(slides[0]).toMatchObject({ src: "/assets/store/store-01.webp", href: "/shop" });
    expect(slides[0].srcSet).toContain("store-01-768.webp 768w");
  });

  it("keeps the tuning sane", () => {
    expect(HERO_SLIDER_TUNING.transitionMs).toBeLessThan(HERO_SLIDER_TUNING.intervalMs);
    expect(["cube", "flip"]).toContain(HERO_SLIDER_TUNING.effect);
  });
});
