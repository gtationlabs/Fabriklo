"use server";

import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import { str, type ActionState } from "@/lib/admin/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { teamAlertSchema } from "@/lib/notify/team-alerts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/;

export async function addTeamAlert(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await checkStaff("settings.manage");
  if (!auth.ok) return { ok: false, message: auth.message };
  const parsed = teamAlertSchema.safeParse({ event: str(fd, "event"), channel: str(fd, "channel"), recipient: str(fd, "recipient") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("team_alerts").insert(parsed.data);
  if (error) return { ok: false, message: error.code === "23505" ? "That person already gets this alert." : error.code === "42P01" || error.code === "PGRST205" ? "Run `npx supabase db push --linked` once to turn on team alerts." : friendlyDbError(error) };
  revalidatePath("/admin/settings/notifications");
  return { ok: true, message: "Alert added." };
}

export async function setTeamAlertActive(id: string, active: boolean): Promise<ActionState> {
  const auth = await checkStaff("settings.manage");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(id)) return { ok: false, message: "Unknown alert." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("team_alerts").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/admin/settings/notifications");
  return { ok: true, message: active ? "Alert on." : "Alert paused." };
}

export async function deleteTeamAlert(id: string): Promise<ActionState> {
  const auth = await checkStaff("settings.manage");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!UUID.test(id)) return { ok: false, message: "Unknown alert." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("team_alerts").delete().eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error) };
  revalidatePath("/admin/settings/notifications");
  return { ok: true, message: "Removed." };
}
