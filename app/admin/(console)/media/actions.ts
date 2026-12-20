"use server";

import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import type { ActionState } from "@/lib/admin/action-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED: Record<string, RegExp> = {
  "product-media": /^products\/[0-9a-f-]{36}\/[A-Za-z0-9_.-]{1,120}$/,
  "site-media": /^(slides|fabrics)\/[A-Za-z0-9_.-]{1,200}$/,
};

/**
 * Deletes a picture that nothing uses any more. Re-checks against the unused
 * list so a file a product, slide or fabric points to can never be removed here.
 */
export async function deleteUnusedMedia(bucket: string, path: string): Promise<ActionState> {
  const auth = await checkStaff("products.read");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!ALLOWED[bucket]?.test(path)) return { ok: false, message: "That file can't be deleted here." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_unused_media");
  if (error) return { ok: false, message: error.code === "42501" ? "You don't have permission to manage media." : "The media list could not be checked. Try again." };
  const unused = ((data ?? []) as { bucket: string; path: string }[]).some((r) => r.bucket === bucket && r.path === path);
  if (!unused) return { ok: false, message: "That file is in use (or already gone), so it was kept." };
  const { data: removed, error: removeError } = await supabase.storage.from(bucket).remove([path]);
  if (removeError || !removed?.length) return { ok: false, message: "You don't have permission to delete files in that folder." };
  revalidatePath("/admin/media");
  return { ok: true, message: "File deleted." };
}
