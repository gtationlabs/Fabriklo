import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { mediaUrl, siteMediaUrl } from "@/lib/media/url";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteUnusedMedia } from "./actions";

export const metadata: Metadata = { title: "Media library" };

type Kind = "products" | "slides" | "fabrics";
type Item = { key: string; kind: Kind; src: string; label: string; usedBy: string; href: string; note?: string };

const TABS: { id: "all" | Kind; label: string }[] = [
  { id: "all", label: "All pictures" },
  { id: "products", label: "Product photos" },
  { id: "slides", label: "Home slider" },
  { id: "fabrics", label: "Fabrics" },
];
const KIND_LABEL: Record<Kind, string> = { products: "Product photo", slides: "Slider banner", fabrics: "Fabric" };

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default async function MediaLibraryPage({ searchParams }: PageProps<"/admin/media">) {
  const staff = await requireStaff("products.read");
  const { show } = await searchParams;
  const tab = TABS.find((t) => t.id === show)?.id ?? "all";
  const supabase = await createSupabaseServerClient();
  const canClean = staff.permissions.includes("products.write") || staff.permissions.includes("cms.edit");

  const [{ data: photos }, { data: slides }, { data: fabrics }, { data: options }, unused] = await Promise.all([
    supabase.from("product_media").select("id, storage_path, alt, width, height, is_tryon_garment, product_id, product:products(title)").order("created_at", { ascending: false }).limit(300),
    supabase.from("home_slides").select("id, title, image_path, image_alt").not("image_path", "is", null),
    supabase.from("fabrics").select("id, name, swatch_path").not("swatch_path", "is", null),
    supabase.from("fabric_options").select("id, name, image_path, fabric:fabrics(name)").not("image_path", "is", null),
    canClean ? supabase.rpc("admin_unused_media") : Promise.resolve({ data: [], error: null }),
  ]);

  type P = { id: string; storage_path: string; alt: string; width: number | null; height: number | null; is_tryon_garment: boolean; product_id: string; product: { title: string } | { title: string }[] | null };
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  const items: Item[] = [
    ...((photos ?? []) as unknown as P[]).map((p) => ({
      key: `p-${p.id}`, kind: "products" as const, src: mediaUrl(p.storage_path), label: p.alt || "Product photo",
      usedBy: one(p.product)?.title ?? "Product", href: `/admin/products/${p.product_id}`,
      note: [p.is_tryon_garment ? "Try-on garment" : null, p.width && p.height ? `${p.width}×${p.height}` : null].filter(Boolean).join(" · "),
    })),
    ...((slides ?? []) as { id: string; title: string; image_path: string; image_alt: string }[]).map((s) => ({
      key: `s-${s.id}`, kind: "slides" as const, src: siteMediaUrl(s.image_path), label: s.image_alt || s.title, usedBy: `Slide: ${s.title}`, href: "/admin/slider",
    })),
    ...((fabrics ?? []) as { id: string; name: string; swatch_path: string }[]).map((f) => ({
      key: `f-${f.id}`, kind: "fabrics" as const, src: siteMediaUrl(f.swatch_path), label: `${f.name} swatch`, usedBy: f.name, href: "/admin/fabrics",
    })),
    ...((options ?? []) as unknown as { id: string; name: string; image_path: string; fabric: { name: string } | { name: string }[] | null }[]).map((o) => ({
      key: `o-${o.id}`, kind: "fabrics" as const, src: siteMediaUrl(o.image_path), label: o.name, usedBy: `${one(o.fabric)?.name ?? "Fabric"} › ${o.name}`, href: "/admin/fabrics",
    })),
  ];
  const counts = { all: items.length, products: 0, slides: 0, fabrics: 0 } as Record<"all" | Kind, number>;
  for (const i of items) counts[i.kind] += 1;
  const shown = tab === "all" ? items : items.filter((i) => i.kind === tab);
  const orphans = ((unused.data ?? []) as { bucket: string; path: string; bytes: number; created_at: string }[]);

  return (
    <div>
      <PageHeader
        title="Media library"
        description="Every picture the shop uses, and where it is used. To change a picture, open the page it belongs to. Upload new pictures from the product, slider or fabric pages so they are resized and cleaned the same way."
      />
      <nav aria-label="Media type" className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "all" ? "/admin/media" : `/admin/media?show=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm ${tab === t.id ? "border-bronze-strong bg-bronze-strong text-white" : "border-line bg-white text-charcoal hover:bg-paper"}`}
          >
            {t.label} <span className="opacity-80">({counts[t.id]})</span>
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? <EmptyState>No pictures here yet.</EmptyState> : null}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" data-testid="media-grid">
        {shown.map((i) => (
          <li key={i.key} className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="aspect-square bg-paper">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
              <img src={i.src} alt={i.label} loading="lazy" className="h-full w-full object-cover" />
            </div>
            <div className="space-y-1 p-3 text-xs">
              <Badge tone="info">{KIND_LABEL[i.kind]}</Badge>
              <p className="truncate text-muted" title={i.label}>{i.label}</p>
              <p>
                Used by <Link href={i.href} className="font-medium text-bronze-strong underline-offset-2 hover:underline">{i.usedBy}</Link>
              </p>
              {i.note ? <p className="text-muted">{i.note}</p> : null}
            </div>
          </li>
        ))}
      </ul>

      {canClean ? (
        <Card title="Unused files" description="Pictures still stored but no longer used by any product, slide or fabric (for example after a failed save). Deleting frees space; it cannot be undone." className="mt-8">
          {unused.error ? (
            <p className="text-sm text-muted">The unused-file check needs the latest database update. Run <code>npx supabase db push --linked</code> once.</p>
          ) : orphans.length === 0 ? (
            <p className="text-sm text-muted" data-testid="no-unused-media">Nothing to clean up.</p>
          ) : (
            <ul className="divide-y divide-line" data-testid="unused-media">
              {orphans.map((o) => (
                <li key={`${o.bucket}/${o.path}`} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                  <img src={o.bucket === "site-media" ? siteMediaUrl(o.path) : mediaUrl(o.path)} alt="" className="h-10 w-10 rounded border border-line object-cover" />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{o.path}</span>
                  <span className="text-xs text-muted">{kb(o.bytes)}</span>
                  <ActionForm action={deleteUnusedMedia.bind(null, o.bucket, o.path)} label={`Delete ${o.path}`} submitLabel="Delete" danger compact confirm="Delete this unused file?" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
