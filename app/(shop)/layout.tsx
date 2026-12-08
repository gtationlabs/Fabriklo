import { AnalyticsTags } from "@/components/shop/analytics-tags";
import { ConsentBanner } from "@/components/shop/consent-banner";
import { MarketingBanner } from "@/components/shop/marketing-banner";
import { SiteFooter } from "@/components/shop/site-footer";
import { SiteHeader } from "@/components/shop/site-header";
import { WishlistSync } from "@/components/shop/wishlist";
import { headers } from "next/headers";
import { getMetaPixelIds } from "@/lib/settings/public";
import { cardDataAttributes } from "@/lib/cms/storefront-config";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";

const GA4 = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || null;
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID || null;

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  // CSP nonce minted in proxy.ts; third-party tags must carry it.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const [pixelIds, storefront] = await Promise.all([getMetaPixelIds(), getStorefrontConfig()]);
  const pixels = [...new Set([...(PIXEL ? [PIXEL] : []), ...pixelIds])].slice(0, 5);
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <MarketingBanner />
      <SiteHeader />
      {/* Product card options from Admin → Frontend Editor → Product cards (CSS switches in globals.css). */}
      <main id="main" className="flex-1" {...cardDataAttributes(storefront.cards)}>
        {children}
      </main>
      <SiteFooter />
      <WishlistSync />
      <ConsentBanner hasTags={Boolean(GA4 || pixels.length)} />
      <AnalyticsTags ga4={GA4} pixels={pixels} nonce={nonce} />
    </>
  );
}
