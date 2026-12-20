import type { Metadata } from "next";
import { ChannelCard } from "@/components/admin/channel-card";
import { PageHeader } from "@/components/admin/ui";
import { loadConnections } from "@/lib/admin/connections-server";
import { requireStaff } from "@/lib/auth/staff";
import { getStoreSocial } from "@/lib/settings/public";

export const metadata: Metadata = { title: "Social overview" };

const PROFILES = [["facebook", "Facebook page"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"], ["whatsapp", "WhatsApp chat"]] as const;

export default async function SocialOverviewPage() {
  await requireStaff("marketing.read");
  const [social, connections] = await Promise.all([getStoreSocial(), loadConnections()]);
  const conn = (id: string) => connections.find((c) => c.id === id);
  const state = (id: string): "on" | "off" | "test" => { const c = conn(id); return !c || c.state === "not_connected" ? "off" : c.test ? "test" : "on"; };
  return (
    <div className="space-y-6">
      <PageHeader title="Social overview" description="Your social profiles, and the Meta, WhatsApp and Google tools connected to the shop, in one place." />
      <section aria-labelledby="profiles-h">
        <h2 id="profiles-h" className="mb-3 text-sm font-semibold text-espresso">Profiles in the shop footer</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" data-testid="social-profiles">
          {PROFILES.map(([k, label]) => (
            <ChannelCard key={k} title={label} state={social[k] ? "on" : "off"} detail={social[k] || "Not added"} href="/admin/settings/social" cta={social[k] ? "Edit" : "Add"} />
          ))}
        </div>
      </section>
      <section aria-labelledby="tools-h">
        <h2 id="tools-h" className="mb-3 text-sm font-semibold text-espresso">Advertising and messaging</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="social-tools">
          <ChannelCard title="Meta Pixel & Dataset" state={state("meta_pixel")} detail={conn("meta_pixel")?.detail ?? ""} href="/admin/settings/meta-pixels" cta="Manage pixels" />
          <ChannelCard title="Meta Ads" state={state("meta_ads")} detail={conn("meta_ads")?.detail ?? ""} href="/admin/marketing/meta-ads" cta="See campaigns" />
          <ChannelCard title="Meta Leads" state={state("meta_leads")} detail={conn("meta_leads")?.detail ?? ""} href="/admin/marketing/meta-leads" cta="See leads" />
          <ChannelCard title="WhatsApp" state={state("whatsapp")} detail={conn("whatsapp")?.detail ?? ""} href="/admin/marketing/whatsapp" cta="WhatsApp settings" />
          <ChannelCard title="Google Analytics" state={state("ga4")} detail={conn("ga4")?.detail ?? ""} href="/admin/marketing/google-analytics" cta="Analytics settings" />
          <ChannelCard title="Newsletter" state="on" detail="Double opt-in sign-ups from the shop footer." href="/admin/marketing/newsletter" cta="Subscribers" />
        </div>
      </section>
    </div>
  );
}
