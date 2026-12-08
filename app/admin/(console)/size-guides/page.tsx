import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { EMPTY_GUIDE, SizeGuideEditor, type SizeGuideDraft } from "@/components/admin/size-guide-editor";
import { Badge, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { readSizeGuide } from "@/lib/catalog/fabrics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteSizeGuide, saveSizeGuide } from "./actions";

export const metadata: Metadata = { title: "Size guides" };

type Guide = { id: string; name: string; category_id: string | null; unit: string; columns: unknown; rows: unknown; note: string; is_active: boolean };

function draftOf(g: Guide): SizeGuideDraft {
  const t = readSizeGuide(g);
  return {
    name: g.name,
    category_id: g.category_id ?? "",
    unit: g.unit === "cm" ? "cm" : "in",
    columns: t?.columns ?? EMPTY_GUIDE.columns,
    rows: t?.rows ?? EMPTY_GUIDE.rows,
    note: g.note,
    is_active: g.is_active,
  };
}

export default async function SizeGuidesPage() {
  const staff = await requireStaff("products.read");
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, { data: cats }] = await Promise.all([
    supabase.from("size_guides").select("id, name, category_id, unit, columns, rows, note, is_active").order("name"),
    supabase.from("categories").select("id, name, parent_id").order("position").order("name"),
  ]);
  const canWrite = staff.permissions.includes("products.write");
  const missing = error && (error.code === "42P01" || error.code === "PGRST205");
  const guides = (data ?? []) as Guide[];
  const categories = (cats ?? []) as { id: string; name: string; parent_id: string | null }[];
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const options = categories.map((c) => ({ id: c.id, name: c.parent_id ? `${catName.get(c.parent_id) ?? ""} › ${c.name}` : c.name }));

  return (
    <div>
      <PageHeader
        title="Size guides"
        description="One measurement table per category. Product pages show the guide of the product's category, or of its parent category when it has none of its own."
      />
      {missing ? (
        <p role="alert" className="mb-6 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">
          The size guide table is not in the database yet. Run <code>npx supabase db push --linked</code> once, then reload.
        </p>
      ) : null}
      {canWrite && !missing ? (
        <Card title="New size guide" className="mb-6">
          <SizeGuideEditor action={saveSizeGuide.bind(null, null)} initial={EMPTY_GUIDE} categories={options} label="New size guide" submitLabel="Create size guide" />
        </Card>
      ) : null}
      {!missing && guides.length === 0 ? <EmptyState>No size guides yet. Until you add one, product pages show the general size chart.</EmptyState> : null}
      <ul className="space-y-3" data-testid="size-guides-list">
        {guides.map((g) => {
          const d = draftOf(g);
          return (
            <li key={g.id} className="rounded-xl border border-line bg-white">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3">
                  <span className="font-medium text-espresso">{g.name}</span>
                  <span className="text-xs text-muted">{g.category_id ? catName.get(g.category_id) ?? "Unknown category" : "No category"}</span>
                  <Badge tone={g.is_active ? "good" : "neutral"}>{g.is_active ? "Shown" : "Hidden"}</Badge>
                  <span className="ml-auto text-xs text-muted">{d.rows.length} sizes · {d.columns.length} measurements · {d.unit}</span>
                </summary>
                <div className="space-y-3 border-t border-line p-5">
                  {canWrite ? (
                    <>
                      <SizeGuideEditor action={saveSizeGuide.bind(null, g.id)} initial={d} categories={options} label={`Size guide: ${g.name}`} submitLabel="Save size guide" />
                      <ActionForm action={deleteSizeGuide.bind(null, g.id)} label={`Delete ${g.name}`} submitLabel="Delete guide" danger compact confirm={`Delete the size guide “${g.name}”?`} />
                    </>
                  ) : (
                    <p className="text-sm text-muted">{d.columns.join(", ")}</p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
