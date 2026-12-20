import "server-only";
import { cache } from "react";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { readSizeGuide, type SizeGuideTable } from "./fabrics";

export type ProductFabric = {
  name: string;
  parent: string | null;
  gsm: number | null;
  care: string;
  swatch_path: string | null;
  options: { kind: string; name: string; hex: string | null; price_delta_minor: number }[];
};

/** Active fabrics linked to a product, for the product page. Empty when none or before the migration. */
export const getProductFabrics = cache(async (productId: string): Promise<ProductFabric[]> => {
  try {
    const { data, error } = await createSupabasePublicClient()
      .from("product_fabrics")
      .select("fabric:fabrics(name, gsm, care, swatch_path, parent:parent_id(name), options:fabric_options(kind, name, hex, price_delta_minor, position))")
      .eq("product_id", productId);
    if (error || !data) return [];
    type Row = { fabric: (Omit<ProductFabric, "parent" | "options"> & { parent: { name: string } | { name: string }[] | null; options: (ProductFabric["options"][number] & { position: number })[] }) | null };
    return (data as unknown as Row[])
      .map((r) => r.fabric)
      .filter((f): f is NonNullable<Row["fabric"]> => f !== null)
      .map((f) => ({
        name: f.name,
        parent: (Array.isArray(f.parent) ? f.parent[0]?.name : f.parent?.name) ?? null,
        gsm: f.gsm,
        care: f.care,
        swatch_path: f.swatch_path,
        options: [...(f.options ?? [])].sort((a, b) => a.position - b.position).map(({ kind, name, hex, price_delta_minor }) => ({ kind, name, hex, price_delta_minor })),
      }));
  } catch {
    return [];
  }
});

/** The size guide for a category, falling back to its parent category. */
export const getSizeGuideForCategory = cache(async (categorySlug: string | null): Promise<SizeGuideTable | null> => {
  if (!categorySlug) return null;
  try {
    const supabase = createSupabasePublicClient();
    const { data: cat } = await supabase.from("categories").select("id, parent_id").eq("slug", categorySlug).maybeSingle();
    if (!cat) return null;
    const ids = [cat.id as string, ...(cat.parent_id ? [cat.parent_id as string] : [])];
    const { data, error } = await supabase.from("size_guides").select("name, unit, columns, rows, note, category_id").in("category_id", ids);
    if (error || !data?.length) return null;
    const own = data.find((g) => g.category_id === cat.id) ?? data[0]!;
    return readSizeGuide(own as { name: string; unit: string; columns: unknown; rows: unknown; note: string });
  } catch {
    return null;
  }
});
