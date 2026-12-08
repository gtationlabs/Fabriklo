import type { Metadata } from "next";
import { BannerForm } from "@/components/admin/marketing-forms";
import { HeaderForm } from "@/components/admin/storefront-forms";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Header" };

export default async function HeaderEditorPage() {
  const staff = await requireStaff("cms.edit");
  const [{ header }, supabase] = await Promise.all([getStorefrontConfig(), createSupabaseServerClient()]);
  const { data: banner } = await supabase.from("site_settings").select("value").eq("key", "marketing.banner").maybeSingle();
  return (
    <div className="space-y-6">
      <PageHeader title="Header" description="The bar at the top of every shop page." />
      <section className="rounded-xl border border-line bg-white">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-semibold text-espresso">Announcement bar</h2>
          <p className="text-xs text-muted">A thin teal strip above the header, e.g. “Free delivery in Dhaka over ৳3,000”.</p>
        </div>
        <div className="p-5">
          {staff.permissions.includes("marketing.manage")
            ? <BannerForm banner={(banner?.value ?? {}) as Parameters<typeof BannerForm>[0]["banner"]} />
            : <p className="text-sm text-muted">Only staff who manage marketing can change the announcement bar.</p>}
        </div>
      </section>
      <HeaderForm config={header} />
    </div>
  );
}
