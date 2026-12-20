"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import { flag, str, type ActionState } from "@/lib/admin/action-state";
import { fabricOptionSchema, fabricSchema, slugify } from "@/lib/catalog/fabrics";
import { friendlyDbError } from "@/lib/db-errors";
import { PRODUCT_PHOTO_MESSAGES, prepareSwatch } from "@/lib/media/images";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
const UUID = /^[0-9a-f-]{36}$/;

/** Re-encodes an uploaded picture and stores it under site-media/fabrics/. */
async function uploadPicture(supabase: Supabase, file: FormDataEntryValue | null): Promise<{ path: string | null; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return { path: null };
  const prepared = await prepareSwatch(new Uint8Array(await file.arrayBuffer()));
  if (!prepared.ok) return { path: null, error: PRODUCT_PHOTO_MESSAGES[prepared.code] };
  const path = `fabrics/${randomUUID()}.webp`;
  const { error } = await supabase.storage.from("site-media").upload(path, Buffer.from(prepared.bytes), { contentType: "image/webp", cacheControl: "31536000" });
  if (error) return { path: null, error: "The picture could not be stored. Please try again." };
  return { path };
}

function refresh() {
  revalidatePath("/admin/fabrics");
  revalidatePath("/admin/media");
  revalidatePath("/", "layout");
}

export async function saveFabric(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  const parsed = fabricSchema.safeParse({
    name: str(fd, "name"),
    slug: str(fd, "slug") || slugify(str(fd, "name")),
    parent_id: str(fd, "parent_id"),
    description: str(fd, "description"),
    care: str(fd, "care"),
    gsm: str(fd, "gsm"),
    position: str(fd, "position") || "0",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields." };
  if (id && parsed.data.parent_id === id) return { ok: false, message: "A fabric cannot be its own parent." };
  const d = parsed.data;
  const row: Record<string, unknown> = {
    name: d.name, slug: d.slug, parent_id: d.parent_id || null, description: d.description, care: d.care,
    gsm: d.gsm === "" ? null : d.gsm, position: d.position, is_active: flag(fd, "is_active"),
  };
  const supabase = await createSupabaseServerClient();
  const upload = await uploadPicture(supabase, fd.get("swatch"));
  if (upload.error) return { ok: false, message: upload.error };
  if (upload.path) row.swatch_path = upload.path;
  const removeOld = flag(fd, "remove_swatch") && !upload.path;
  if (removeOld) row.swatch_path = null;
  const { data: before } = id ? await supabase.from("fabrics").select("swatch_path").eq("id", id).maybeSingle() : { data: null };
  const { error } = id ? await supabase.from("fabrics").update(row).eq("id", id) : await supabase.from("fabrics").insert(row);
  if (error) {
    if (upload.path) await supabase.storage.from("site-media").remove([upload.path]);
    return { ok: false, message: friendlyDbError(error) };
  }
  if ((upload.path || removeOld) && before?.swatch_path) await supabase.storage.from("site-media").remove([before.swatch_path as string]);
  refresh();
  return { ok: true, message: id ? "Fabric saved." : "Fabric added." };
}

export async function deleteFabric(id: string): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(id)) return { ok: false, message: "Unknown fabric." };
  const supabase = await createSupabaseServerClient();
  const [{ count: products }, { count: children }] = await Promise.all([
    supabase.from("product_fabrics").select("product_id", { count: "exact", head: true }).eq("fabric_id", id),
    supabase.from("fabrics").select("id", { count: "exact", head: true }).eq("parent_id", id),
  ]);
  if ((products ?? 0) > 0) return { ok: false, message: `${products} product(s) use this fabric. Unlink them or hide the fabric instead.` };
  if ((children ?? 0) > 0) return { ok: false, message: "Delete or move its sub-fabrics first." };
  const { data: options } = await supabase.from("fabric_options").select("image_path").eq("fabric_id", id);
  const { data, error } = await supabase.from("fabrics").delete().eq("id", id).select("swatch_path").maybeSingle();
  if (error) return { ok: false, message: friendlyDbError(error) };
  const files = [data?.swatch_path, ...(options ?? []).map((o) => o.image_path)].filter((p): p is string => typeof p === "string");
  if (files.length) await supabase.storage.from("site-media").remove(files);
  refresh();
  return { ok: true, message: "Deleted." };
}

export async function saveFabricOption(fabricId: string, optionId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(fabricId) || (optionId && !UUID.test(optionId))) return { ok: false, message: "Unknown fabric." };
  const parsed = fabricOptionSchema.safeParse({
    kind: str(fd, "kind"),
    name: str(fd, "name"),
    hex: str(fd, "hex"),
    price_delta_taka: str(fd, "price_delta_taka") || "0",
    position: str(fd, "position") || "0",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields." };
  const d = parsed.data;
  const row: Record<string, unknown> = {
    fabric_id: fabricId, kind: d.kind, name: d.name, hex: d.hex || null,
    price_delta_minor: Math.round(d.price_delta_taka * 100), position: d.position, is_active: flag(fd, "is_active"),
  };
  const supabase = await createSupabaseServerClient();
  const upload = await uploadPicture(supabase, fd.get("image"));
  if (upload.error) return { ok: false, message: upload.error };
  if (upload.path) row.image_path = upload.path;
  const { data: before } = optionId ? await supabase.from("fabric_options").select("image_path").eq("id", optionId).maybeSingle() : { data: null };
  const { error } = optionId ? await supabase.from("fabric_options").update(row).eq("id", optionId) : await supabase.from("fabric_options").insert(row);
  if (error) {
    if (upload.path) await supabase.storage.from("site-media").remove([upload.path]);
    return { ok: false, message: error.code === "23505" ? "This fabric already has an option with that name." : friendlyDbError(error) };
  }
  if (upload.path && before?.image_path) await supabase.storage.from("site-media").remove([before.image_path as string]);
  refresh();
  return { ok: true, message: optionId ? "Option saved." : "Option added." };
}

export async function deleteFabricOption(optionId: string): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(optionId)) return { ok: false, message: "Unknown option." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("fabric_options").delete().eq("id", optionId).select("image_path").maybeSingle();
  if (error) return { ok: false, message: friendlyDbError(error) };
  if (data?.image_path) await supabase.storage.from("site-media").remove([data.image_path as string]);
  refresh();
  return { ok: true, message: "Deleted." };
}

/** Replaces the fabrics linked to a product with the ticked ones. */
export async function setProductFabrics(productId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("products.write");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(productId)) return { ok: false, message: "Unknown product." };
  const wanted = [...new Set(fd.getAll("fabric_id").filter((v): v is string => typeof v === "string" && UUID.test(v)))];
  if (wanted.length > 6) return { ok: false, message: "Pick at most 6 fabrics." };
  const supabase = await createSupabaseServerClient();
  const { data: current, error: readError } = await supabase.from("product_fabrics").select("fabric_id").eq("product_id", productId);
  if (readError) return { ok: false, message: friendlyDbError(readError) };
  const have = new Set((current ?? []).map((r) => r.fabric_id as string));
  const drop = [...have].filter((f) => !wanted.includes(f));
  const add = wanted.filter((f) => !have.has(f));
  if (drop.length) {
    const { error } = await supabase.from("product_fabrics").delete().eq("product_id", productId).in("fabric_id", drop);
    if (error) return { ok: false, message: friendlyDbError(error) };
  }
  if (add.length) {
    const { error } = await supabase.from("product_fabrics").insert(add.map((fabric_id) => ({ product_id: productId, fabric_id })));
    if (error) return { ok: false, message: friendlyDbError(error) };
  }
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/fabrics");
  revalidatePath("/", "layout");
  return { ok: true, message: "Fabrics saved." };
}
