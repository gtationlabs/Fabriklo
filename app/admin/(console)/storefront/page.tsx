import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Frontend Editor" };

const PARTS = [
  { href: "/admin/storefront/header", title: "Header", text: "Menu links, the solid header button and search." },
  { href: "/admin/storefront/home", title: "Home page", text: "Order and show or hide the home page sections." },
  { href: "/admin/storefront/product-cards", title: "Product cards", text: "Style code, sale badge, % OFF, colours and picture shape." },
  { href: "/admin/storefront/footer", title: "Footer", text: "About text, the bottom line, newsletter and contact blocks." },
  { href: "/admin/slider", title: "Home slider", text: "The full-screen banners at the top of the home page." },
  { href: "/admin/content/theme", title: "Theme colours and fonts", text: "Brand colours, fonts and corners for the whole shop." },
] as const;

const PAGES = [
  ["about", "About"], ["contact", "Contact page text"], ["privacy", "Privacy policy"], ["returns", "Refund and exchange policy"],
  ["shipping", "Delivery policy"], ["terms", "Terms of service"], ["size-guide", "Size guide"], ["faq", "FAQ"],
] as const;

const card = "group flex h-full flex-col rounded-xl border border-line bg-white p-4 hover:border-bronze-strong/50";

export default async function FrontendEditorPage() {
  await requireStaff("cms.edit");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("cms_pages").select("id, slug").in("slug", PAGES.map(([s]) => s));
  const ids = new Map(((data ?? []) as { id: string; slug: string }[]).map((p) => [p.slug, p.id]));
  return (
    <div className="space-y-8">
      <PageHeader title="Frontend Editor" description="Everything shoppers see: the header, home page, product cards, footer and the information pages." actions={<Link href="/" className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-espresso hover:bg-mist">View the shop</Link>} />
      <section aria-label="Shop layout">
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Shop layout</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {PARTS.map((p) => (
            <Link key={p.href} href={p.href} className={card}>
              <span className="flex items-center justify-between text-sm font-semibold text-espresso">{p.title}<ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
              <span className="mt-1 text-xs text-muted">{p.text}</span>
            </Link>
          ))}
        </div>
      </section>
      <section aria-label="Information pages">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Information pages</h2>
          <Link href="/admin/content" className="text-sm font-medium text-bronze-strong hover:underline">All pages</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="info-pages">
          {PAGES.map(([slug, title]) => {
            const id = ids.get(slug);
            return (
              <Link key={slug} href={id ? `/admin/content/pages/${id}` : "/admin/content"} className={card}>
                <span className="text-sm font-semibold text-espresso">{title}</span>
                <span className="mt-1 text-xs text-muted">/{slug} · {id ? "Edit page" : "Using the built-in text. Create it under All pages to edit."}</span>
              </Link>
            );
          })}
          <Link href="/admin/settings/store" className={card}>
            <span className="text-sm font-semibold text-espresso">Contact details</span>
            <span className="mt-1 text-xs text-muted">Phone, email, address and hours, from Store details.</span>
          </Link>
          <Link href="/admin/settings/social" className={card}>
            <span className="text-sm font-semibold text-espresso">Social links</span>
            <span className="mt-1 text-xs text-muted">Footer and hero icons, from Social profiles.</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
