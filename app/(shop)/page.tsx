import Link from "next/link";
import { ProductCard } from "@/components/shop/product-card";
import { parseFilters } from "@/lib/catalog/filters";
import { getFacets, searchProducts } from "@/lib/catalog/queries";
import { HeroSlider } from "@/components/hero/hero-slider";
import { buildHeroSlides } from "@/lib/cms/hero-slides";
import { getPublishedHero } from "@/lib/cms/hero";
import { GarmentRail } from "@/components/shop/garment-rail";
import { railGarments } from "@/lib/catalog/rail";
import { getStoreIdentity } from "@/lib/settings/public";
import { DepartmentRows } from "@/components/home/department-rows";
import { buildDepartments } from "@/lib/catalog/departments";
import { CustomerReviews } from "@/components/home/customer-reviews";
import { pickHomeTestimonials } from "@/lib/reviews/testimonials";
import { getFeaturedReviews } from "@/lib/reviews/queries";
import { getLiveSlides } from "@/lib/cms/slides";
import { VirtualFitArc } from "@/components/tryon/virtualfit-arc";

export default async function HomePage() {
  const [tour, featured, newest, facets, rail, identity, slides, featuredReviews] = await Promise.all([
    getPublishedHero(),
    searchProducts(parseFilters({ sort: "featured" }), 8),
    searchProducts(parseFilters({}), 4),
    getFacets(),
    searchProducts(parseFilters({ sort: "featured" }), 40),
    getStoreIdentity(),
    getLiveSlides(),
    getFeaturedReviews(),
  ]);
  // The rail query is the 40 featured-first pieces; the department rows group the same cards.
  const departments = buildDepartments(rail.products, facets.categories);
  const testimonials = pickHomeTestimonials(featuredReviews);

  return (
    <>
      {/* Hero: image-only 3D slider. Admin → Slider banners, else the Content & hero pictures. */}
      <HeroSlider slides={buildHeroSlides(slides, tour.scenes)} heading={identity.tagline ? `${identity.name}: ${identity.tagline}` : identity.name} />

      {/* VirtualFit spatial try-on arc (full screen), straight under the hero. */}
      <VirtualFitArc />

      <GarmentRail
        garments={railGarments(rail.products)}
        brand={identity.name}
        tagline={identity.tagline || `${identity.name}, on the rail`}
        marquee={[identity.tagline || identity.name, "Cash on delivery across Bangladesh", `${identity.name} Dhaka`]}
      />

      <DepartmentRows departments={departments} brand={identity.name} />

      <section id="featured" tabIndex={-1} aria-labelledby="featured-heading" className="scroll-mt-20 outline-none mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 id="featured-heading" className="font-display text-3xl font-semibold text-espresso">Featured</h2>
          <Link href="/shop?sort=featured" className="text-sm text-bronze-strong underline">View all</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {featured.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <section aria-labelledby="new-heading" className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 id="new-heading" className="font-display text-3xl font-semibold text-espresso">New arrivals</h2>
          <Link href="/collections/new-arrivals" className="text-sm text-bronze-strong underline">View all</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {newest.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <CustomerReviews reviews={testimonials.reviews} sample={testimonials.sample} />
    </>
  );
}
