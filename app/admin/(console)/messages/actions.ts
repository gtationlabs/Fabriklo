"use server";

import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import { str, type ActionState } from "@/lib/admin/action-state";
import { MESSAGE_STATUS_LABELS } from "@/lib/messages/contact";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function updateMessage(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("customers.manage");
  if (!auth.ok) return { ok: false, message: auth.message };
  const status = str(fd, "status");
  if (!(status in MESSAGE_STATUS_LABELS)) return { ok: false, message: "Choose a status." };
  const note = str(fd, "staff_note");
  if (note.length > 1000) return { ok: false, message: "Keep the note under 1000 characters." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_update_message", { p_id: id, p_status: status, p_staff_note: note });
  if (error) return { ok: false, message: error.code === "42501" ? "You don't have permission to do that." : "The message couldn't be updated." };
  revalidatePath("/admin/messages");
  return { ok: true, message: "Saved." };
}
