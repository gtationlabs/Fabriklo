import { Download } from "lucide-react";
import { SettingsNav } from "@/components/admin/settings-nav";
import { SettingsTitle } from "@/components/admin/settings-title";
import { visibleSettingsNav } from "@/lib/admin/settings-nav";
import { requireStaff } from "@/lib/auth/staff";

/** Settings pages share an inner side menu and a title taken from that menu. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const items = visibleSettingsNav(staff.permissions).map(({ href, label, icon, group, keywords, badge, description }) => ({ href, label, icon, group, keywords, badge, description }));
  const exportButton = staff.permissions.includes("settings.manage") ? (
    <a href="/admin/settings/export" download className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-espresso hover:bg-mist">
      <Download className="size-4" aria-hidden /> Export config
    </a>
  ) : null;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[260px_1fr]">
      <aside>
        <SettingsNav items={items} />
      </aside>
      <div className="min-w-0">
        <SettingsTitle items={items.map(({ href, label, description }) => ({ href, label, description }))} actions={exportButton} />
        {children}
      </div>
    </div>
  );
}
