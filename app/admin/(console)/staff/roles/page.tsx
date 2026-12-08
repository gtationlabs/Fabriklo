import type { Metadata } from "next";
import Link from "next/link";
import { RoleGrid } from "@/components/admin/role-grid";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setRolePermission } from "./actions";

export const metadata: Metadata = { title: "Roles and permissions" };

const AREAS: Record<string, string> = {
  orders: "Orders", risk: "Orders", products: "Catalogue", inventory: "Inventory", reviews: "Catalogue", tryon: "Catalogue",
  customers: "Customers", marketing: "Marketing", automation: "Marketing", analytics: "Reports", cms: "Website", theme: "Website",
  staff: "Team and security", audit: "Team and security", settings: "Settings", integrations: "Settings",
};

export default async function RolesPage() {
  const staff = await requireStaff("staff.manage");
  const supabase = await createSupabaseServerClient();
  const [{ data: roles }, { data: perms }, { data: grants }] = await Promise.all([
    supabase.from("staff_roles").select("code, name, rank").order("rank", { ascending: false }),
    supabase.from("permissions").select("code, description").order("code"),
    supabase.from("role_permissions").select("role_code, permission_code"),
  ]);
  const groups = new Map<string, { code: string; description: string }[]>();
  for (const p of (perms ?? []) as { code: string; description: string }[]) {
    const area = AREAS[p.code.split(".")[0]!] ?? "Other";
    groups.set(area, [...(groups.get(area) ?? []), p]);
  }
  const editable = staff.role === "super_admin";
  return (
    <div>
      <PageHeader
        title="Roles and permissions"
        description={
          <>
            What each role can see and do. {editable ? "Ticks save at once and are written to the audit log." : "Only owners can change this; ask an owner."} The Owner (super admin) role always has everything. Assign roles to people under{" "}
            <Link href="/admin/staff" className="text-bronze-strong underline">Team members</Link>.
          </>
        }
      />
      <RoleGrid
        roles={((roles ?? []) as { code: string; name: string }[]).map((r) => ({ code: r.code, name: r.name }))}
        groups={[...groups.entries()].map(([area, list]) => ({ area, perms: list }))}
        granted={((grants ?? []) as { role_code: string; permission_code: string }[]).map((g) => `${g.role_code}:${g.permission_code}`)}
        editable={editable}
        save={setRolePermission}
      />
    </div>
  );
}
