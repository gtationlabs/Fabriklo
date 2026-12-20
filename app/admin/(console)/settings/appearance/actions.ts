"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/admin/action-state";
import { ADMIN_PREFS_COOKIE, parseAdminPrefs, serializeAdminPrefs } from "@/lib/admin/prefs";
import { getStaffState } from "@/lib/auth/staff";

/** Saves the dashboard look for this browser only (a cookie, never the database). */
export async function saveAppearance(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const s = await getStaffState();
  if (s.kind !== "ok") return { ok: false, message: "Your session has expired. Sign in again." };
  const prefs = parseAdminPrefs(serializeAdminPrefs({
    sidebar: fd.get("sidebar") === "icons" ? "icons" : "full",
    text: fd.get("text") === "large" ? "large" : "standard",
  }));
  (await cookies()).set(ADMIN_PREFS_COOKIE, serializeAdminPrefs(prefs), {
    path: "/admin", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Appearance saved for this browser." };
}
