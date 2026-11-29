import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HeroSlider } from "@/components/hero/hero-slider";
import { buildHeroSlides } from "@/lib/cms/hero-slides";
import { requireStaff } from "@/lib/auth/staff";
import { getDraftHero } from "@/lib/cms/hero-admin";
import { getDraftTheme } from "@/lib/theme/service";
import { themeStyle } from "@/lib/theme/tokens";

export const metadata: Metadata = { title: "Hero preview (draft)", robots: { index: false, follow: false } };

export default async function HeroPreviewPage({ searchParams }: PageProps<"/admin/content/preview">) {
  await requireStaff("cms.edit");
  const { theme: themeParam } = await searchParams;
  const [hero, theme] = await Promise.all([getDraftHero("home"), themeParam === "draft" ? getDraftTheme() : Promise.resolve(null)]);
  if (!hero) notFound();
  const scenes = hero.scenes.filter((s) => s.is_published);
  return (
    <div className="-m-4 bg-paper sm:-m-8" style={theme ? themeStyle(theme.draft) : undefined} data-testid="hero-preview" data-theme={theme ? "draft" : "live"}>
      <p role="status" className="sticky top-0 z-[60] bg-bronze-strong px-4 py-2 text-center text-sm text-cream">
        Draft preview: not live. Publish from the editor to update the home page.{theme ? " Showing the DRAFT theme colours and fonts." : ""}
      </p>
      {scenes.length ? (
        <HeroSlider slides={buildHeroSlides([], scenes)} heading="Hero preview" />
      ) : (
        <p className="p-10 text-center">No visible scenes in the draft.</p>
      )}
      <div id="preview-end" tabIndex={-1} className="h-[60vh] p-10 text-center text-muted">End of hero preview. On the live home page, banners switched on in Admin → Slider take the place of these pictures.</div>
    </div>
  );
}
