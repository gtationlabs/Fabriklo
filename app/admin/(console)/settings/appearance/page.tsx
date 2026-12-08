import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppearanceForm } from "@/components/admin/appearance-form";
import { ADMIN_PREFS_COOKIE, parseAdminPrefs } from "@/lib/admin/prefs";
import { requireStaff } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "Appearance" };

export default async function AppearancePage() {
  await requireStaff();
  const prefs = parseAdminPrefs((await cookies()).get(ADMIN_PREFS_COOKIE)?.value);
  return <AppearanceForm prefs={prefs} />;
}
