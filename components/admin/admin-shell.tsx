import { cookies } from "next/headers";
import { visibleMenu } from "@/lib/admin/nav";
import { visibleSettingsNav } from "@/lib/admin/settings-nav";
import { ADMIN_PREFS_COOKIE, parseAdminPrefs } from "@/lib/admin/prefs";
import type { StaffContext } from "@/lib/auth/staff";
import { siteMediaUrl } from "@/lib/media/url";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import { AdminSidebar } from "./admin-sidebar";
import { AdminToaster } from "./admin-toaster";
import { AdminTopbar } from "./admin-topbar";

export async function AdminShell({ staff, children }: { staff: StaffContext; children: React.ReactNode }) {
  const menu = visibleMenu(staff.permissions);
  const settingsPages = visibleSettingsNav(staff.permissions).map((i) => ({
    href: i.href,
    label: i.label,
    trail: ["Settings", i.group].filter(Boolean).join(" › "),
    keywords: i.keywords,
  }));
  const prefs = parseAdminPrefs((await cookies()).get(ADMIN_PREFS_COOKIE)?.value);
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase.from("staff_profiles").select("avatar_path").eq("user_id", staff.userId).maybeSingle();
  const avatar = profile?.avatar_path ? siteMediaUrl(profile.avatar_path as string) : null;
  return (
    <div className="min-h-screen bg-paper md:flex print:bg-white" data-admin-text={prefs.text}>
      <AdminSidebar
        menu={menu}
        iconsOnly={prefs.sidebar === "icons"}
        user={{ name: staff.displayName, email: staff.email ?? "", role: staff.role.replace(/_/g, " "), avatar }}
      />
      <div className="admin-main min-w-0 flex-1 p-4 sm:p-8 print:p-0">
        <Suspense fallback={null}>
          <AdminTopbar menu={menu} extra={settingsPages} />
        </Suspense>
        {children}
      </div>
      <AdminToaster />
    </div>
  );
}
