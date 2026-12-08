"use server";

import { revalidatePath } from "next/cache";
import { checkStaff } from "@/lib/auth/staff";
import type { ActionState } from "@/lib/admin/action-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Owners tick or untick one permission for one role. The database re-checks the caller. */
export async function setRolePermission(role: string, permission: string, granted: boolean): Promise<ActionState> {
  const auth = await checkStaff("staff.manage");
  if (!auth.ok) return { ok: false, message: auth.message };
  if (auth.staff.role !== "super_admin") return { ok: false, message: "Only owners can change role permissions." };
  if (!/^[a-z_]{2,40}$/.test(role) || !/^[a-z_.]{2,60}$/.test(permission)) return { ok: false, message: "Unknown role or permission." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_role_permission", { p_role: role, p_permission: permission, p_granted: granted });
  if (error) return { ok: false, message: error.code === "42501" ? "Only owners can change role permissions." : error.code === "22023" ? "The owner role always has every permission." : "The change couldn't be saved." };
  revalidatePath("/admin/staff/roles");
  return { ok: true, message: `${granted ? "Allowed" : "Removed"}: ${permission} for ${role.replace(/_/g, " ")}.` };
}
