import Link from "next/link";
import { ImageIcon, Plus, Search } from "lucide-react";
import { mediaUrl } from "@/lib/media/url";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const STATUSES = ["all", "active", "draft", "archived"] as const;

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const staff = await requireStaff("products.read");
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as (typeof STATUSES)[number]) ? (sp.status as string) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("products")
    .select("id, title, slug, status, is_demo, updated_at, category:categories(name), variants:product_variants(count), media:product_media(storage_path, position)")
    .order("position", { referencedTable: "product_media", ascending: true })
    .limit(1, { referencedTable: "product_media" })
    .order("updated_at", { ascending: false })
    .limit(100);
  if (status !== "all") query = query.eq("status", status);
  if (q) query = query.ilike("title", `%${q.replace(/[%_,()]/g, "")}%`);
  const { data, error } = await query;
  type Row = { id: string; title: string; slug: string; status: string; is_demo: boolean; updated_at: string; category: { name: string } | null; variants: { count: number }[]; media: { storage_path: string }[] };
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-espresso">Products</h1>
          <p className="text-sm text-muted">{rows.length} shown</p>
        </div>
        {staff.permissions.includes("products.write") ? (
          <Link href="/admin/products/new" className="inline-flex items-center gap-2 rounded-lg bg-bronze-strong px-4 py-2 text-sm font-medium text-cream shadow-sm hover:bg-bronze-deep">
            <Plus className="size-4" aria-hidden /> New product
          </Link>
        ) : null}
      </header>
      <form className="flex flex-wrap gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search products</label>
        <span className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="q" name="q" defaultValue={q} placeholder="Search by title" className="w-64 rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm" />
        </span>
        <label htmlFor="status" className="sr-only">Status</label>
        <select id="status" name="status" defaultValue={status} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s[0]!.toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
        <button className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-espresso hover:bg-mist">Filter</button>
      </form>
      {error ? <p role="alert" className="text-danger">Could not load products.</p> : null}
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Products</caption>
          <thead className="border-b border-line bg-cream/60 text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Title</th>
              <th scope="col" className="px-4 py-3">Category</th>
              <th scope="col" className="px-4 py-3">Variants</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">No products found.</td></tr>
            ) : rows.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2.5">
                  <span className="flex items-center gap-3">
                    <Thumb path={p.media[0]?.storage_path} />
                    <span className="min-w-0">
                      <Link href={`/admin/products/${p.id}`} className="font-medium text-espresso hover:text-bronze-strong hover:underline">{p.title}</Link>
                      {p.is_demo ? <span className="ml-2 rounded bg-bronze-strong/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-bronze-strong">demo</span> : null}
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3">{p.category?.name ?? "—"}</td>
                <td className="px-4 py-3 tabular-nums">{p.variants[0]?.count ?? 0}</td>
                <td className="px-4 py-3"><StatusPill status={p.status} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{dateFmt.format(new Date(p.updated_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

function Thumb({ path }: { path?: string }) {
  return path ? (
    // eslint-disable-next-line @next/next/no-img-element -- 40 px list thumbnail
    <img src={mediaUrl(path)} alt="" width={40} height={40} loading="lazy" className="size-10 shrink-0 rounded-lg border border-line bg-cream object-cover" />
  ) : (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg border border-dashed border-line bg-paper text-muted">
      <ImageIcon className="size-4" />
    </span>
  );
}

function StatusPill({ status }: { status: string }) {
  const cls = status === "active" ? "bg-success/10 text-success" : status === "draft" ? "bg-bronze/15 text-espresso" : "bg-charcoal/10 text-charcoal";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${cls}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
}
