"use server";

import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import { flag, str, type ActionState } from "@/lib/admin/action-state";
import { sizeGuideSchema } from "@/lib/catalog/fabrics";
import { friendlyDbError } from "@/lib/db-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/;

/** The grid editor posts the table as JSON in a hidden "table" field. */
export async function saveSizeGuide(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (id && !UUID.test(id)) return { ok: false, message: "Unknown size guide." };
  let table: { columns?: unknown; rows?: unknown } = {};
  try {
    const raw = str(fd, "table");
    if (raw.length > 8000) return { ok: false, message: "The table is too large." };
    table = JSON.parse(raw || "{}") as typeof table;
  } catch {
    return { ok: false, message: "The table could not be read. Reload the page and try again." };
  }
  const parsed = sizeGuideSchema.safeParse({
    name: str(fd, "name"),
    category_id: str(fd, "category_id"),
    unit: str(fd, "unit") || "in",
    columns: table.columns,
    rows: table.rows,
    note: str(fd, "note"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields." };
  const d = parsed.data;
  if (new Set(d.rows.map((r) => r.size.toLowerCase())).size !== d.rows.length) return { ok: false, message: "Each size can appear only once." };
  const row = { name: d.name, category_id: d.category_id || null, unit: d.unit, columns: d.columns, rows: d.rows, note: d.note, is_active: flag(fd, "is_active") };
  const supabase = await createSupabaseServerClient();
  const { error } = id ? await supabase.from("size_guides").update(row).eq("id", id) : await supabase.from("size_guides").insert(row);
  if (error) return { ok: false, message: error.code === "23505" ? "That category already has a size guide. Edit that one instead." : friendlyDbError(error) };
  revalidatePath("/admin/size-guides");
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Size guide saved." : "Size guide created." };
}

export async function deleteSizeGuide(id: string): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(id)) return { ok: false, message: "Unknown size guide." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("size_guides").delete().eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/admin/size-guides");
  revalidatePath("/", "layout");
  return { ok: true, message: "Deleted." };
}
