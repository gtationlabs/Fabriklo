"use server";

import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import { str, type ActionState } from "@/lib/admin/action-state";
import { RETURN_STATUSES, returnErrorMessage } from "@/lib/returns/returns";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function updateReturn(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("orders.fulfill");
  if (!auth.ok) return { ok: false, message: auth.message };
  const status = str(fd, "status");
  if (!(RETURN_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Choose a status." };
  const note = str(fd, "staff_note");
  if (note.length > 500) return { ok: false, message: "Keep the note under 500 characters." };
  const refundRaw = str(fd, "refund_taka");
  const refund = refundRaw === "" ? null : Math.round(Number(refundRaw) * 100);
  if (status === "refunded" && (refund === null || !Number.isFinite(refund) || refund < 0)) return { ok: false, message: "Enter the refund amount in taka." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_update_return", { p_id: id, p_status: status, p_staff_note: note, p_refund_minor: status === "refunded" ? refund : null });
  if (error) return { ok: false, message: returnErrorMessage(error) };
  revalidatePath("/admin/returns");
  return { ok: true, message: "Return updated." };
}
