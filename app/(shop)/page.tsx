import { Fragment } from "react";
import Link from "next/link";
import { ProductCard } from "@/components/shop/product-card";
import { parseFilters } from "@/lib/catalog/filters";
import { getFacets, getProductBySlug, searchProducts } from "@/lib/catalog/queries";
import { HeroSlider, type HeroSocialLink } from "@/components/hero/hero-slider";
import { buildHeroSlides } from "@/lib/cms/hero-slides";
import { GarmentRail } from "@/components/shop/garment-rail";
import { railGarments } from "@/lib/catalog/rail";
import { getStoreIdentity, getStoreSocial } from "@/lib/settings/public";
import { DepartmentRows } from "@/components/home/department-rows";
import { buildDepartments } from "@/lib/catalog/departments";
import { CustomerReviews } from "@/components/home/customer-reviews";
import { pickHomeTestimonials } from "@/lib/reviews/testimonials";
import { getFeaturedReviews } from "@/lib/reviews/queries";
import { getLiveSlides } from "@/lib/cms/slides";
import { VirtualFitArc } from "@/components/tryon/virtualfit-arc";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";
import type { HomeSectionId } from "@/lib/cms/storefront-config";
import { ColourDrop } from "@/components/home/colour-drop/colour-drop";
import { COLOUR_DROP_COPY, pickColourWays } from "@/lib/catalog/colour-drop";
import { demoProductCards } from "@/lib/catalog/demo-catalog";

export default async function HomePage() {
  const [featured, newest, facets, rail, identity, slides, featuredReviews, social, { home }] = await Promise.all([
    searchProducts(parseFilters({ sort: "featured" }), 8),
    searchProducts(parseFilters({}), 4),
    getFacets(),
    searchProducts(parseFilters({ sort: "featured" }), 40),
    getStoreIdentity(),
    getLiveSlides(),
    getFeaturedReviews(),
    getStoreSocial(),
    getStorefrontConfig(),
  ]);
  // The rail query is the 40 featured-first pieces; the department rows group the same cards.
  const departments = buildDepartments(rail.products, facets.categories);
  const testimonials = pickHomeTestimonials(featuredReviews);
  const colourWays = await loadColourWays(rail.products);
  // "Follow us" icons on the hero, from Admin → Settings → Social profiles (empty ones are hidden).
  const follow: HeroSocialLink[] = [
    { network: "facebook" as const, label: "Facebook", href: social.facebook },
    { network: "instagram" as const, label: "Instagram", href: social.instagram },
    { network: "youtube" as const, label: "YouTube", href: social.youtube },
    { network: "tiktok" as const, label: "TikTok", href: social.tiktok },
  ].filter((l) => l.href);

  // Order and visibility from Admin → Frontend Editor → Home page; the hero always comes first.
  const sections: Record<HomeSectionId, React.ReactNode> = {
    // VirtualFit spatial try-on arc (full screen).
    virtualfit: <VirtualFitArc />,
    rail: (
      <GarmentRail
        garments={railGarments(rail.products)}
        brand={identity.name}
        tagline={identity.tagline || `${identity.name}, on the rail`}
        marquee={[identity.tagline || identity.name, "Cash on delivery across Bangladesh", `${identity.name} Dhaka`]}
      />
    ),
    departments: <DepartmentRows departments={departments} brand={identity.name} />,
    // The colour drop: flooding colour stage, detail scroll, colour split and colour index.
    colour_drop: <ColourDrop ways={colourWays} brand={identity.name} copy={COLOUR_DROP_COPY} />,
    featured: (
      <section id="featured" tabIndex={-1} aria-labelledby="featured-heading" className="scroll-mt-20 outline-none mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 id="featured-heading" className="brand-title font-display text-3xl font-semibold">{home.featured_title}</h2>
          <Link href="/shop?sort=featured" className="text-sm text-bronze-strong underline">View all</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {featured.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    ),
    new_arrivals: (
      <section aria-labelledby="new-heading" className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 id="new-heading" className="brand-title font-display text-3xl font-semibold">{home.new_title}</h2>
          <Link href="/collections/new-arrivals" className="text-sm text-bronze-strong underline">View all</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {newest.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    ),
    reviews: <CustomerReviews reviews={testimonials.reviews} sample={testimonials.sample} />,
  };

  return (
    <>
      {/* Hero: full-screen banner slider. Admin → Slider banners, else the bundled default banners. */}
      <HeroSlider slides={buildHeroSlides(slides)} heading={identity.tagline ? `${identity.name}: ${identity.tagline}` : identity.name} social={follow} />

      {home.sections.filter((s) => s.visible).map((s) => (
        <Fragment key={s.id}>{sections[s.id]}</Fragment>
      ))}
    </>
  );
}

/**
 * Colourways for the colour drop, with each colour's sellable sizes so the
 * split view can add straight to the bag. Falls back to the demo catalogue
 * (link to the product page instead of Add to bag) when nothing is published.
 */
async function loadColourWays(products: Awaited<ReturnType<typeof searchProducts>>["products"]) {
  if (!products.length) return pickColourWays(demoProductCards());
  const slugs = [...new Set(pickColourWays(products).map((w) => w.slug))];
  const details = await Promise.all(slugs.map((s) => getProductBySlug(s).catch(() => null)));
  const variants = new Map(details.filter((d) => d !== null).map((d) => [d.slug, d.variants]));
  return pickColourWays(products, variants);
}
