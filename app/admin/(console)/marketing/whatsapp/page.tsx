import type { Metadata } from "next";
import Link from "next/link";
import { ChannelCard } from "@/components/admin/channel-card";
import { Card, PageHeader, Table, tdCls, thCls } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { notifyOffer } from "@/lib/notify/providers";
import { getStoreSocial } from "@/lib/settings/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { nowMs } from "@/lib/time";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function WhatsAppPage() {
  await requireStaff("marketing.read");
  const offer = notifyOffer().whatsapp;
  const supabase = await createSupabaseServerClient();
  const since = new Date(nowMs() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [social, { data: templates }, { data: sent }, { count: alerts }] = await Promise.all([
    getStoreSocial(),
    supabase.from("whatsapp_templates").select("key, name, provider_template_name, language_code, variables").order("name"),
    supabase.from("notification_outbox").select("status").eq("channel", "whatsapp").gte("created_at", since).limit(5000),
    supabase.from("team_alerts").select("id", { count: "exact", head: true }).eq("channel", "whatsapp"),
  ]);
  const counts = new Map<string, number>();
  for (const r of (sent ?? []) as { status: string }[]) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
  const chat = social.whatsapp;

  return (
    <div className="space-y-5">
      <PageHeader title="WhatsApp" description="WhatsApp is used three ways: a chat link on the shop, order updates to customers, and alerts to your team." />
      <div className="grid gap-4 md:grid-cols-3" data-testid="whatsapp-channels">
        <ChannelCard title="Chat with us link" state={chat ? "on" : "off"} detail={chat ? `Shoppers tap through to ${chat}.` : "Add the shop's WhatsApp number so shoppers can message you."} href="/admin/settings/social" cta="Edit the number" />
        <ChannelCard title="Order updates (Cloud API)" state={!offer ? "off" : offer === "mock" ? "test" : "on"} detail={!offer ? "Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID from Meta Business Manager." : offer === "mock" ? "Practice mode: messages are logged, nothing is delivered." : "Messages go out through the WhatsApp Cloud API."} href="/admin/marketing/integrations" cta="Integrations" />
        <ChannelCard title="Team alerts" state={(alerts ?? 0) > 0 ? "on" : "off"} detail={(alerts ?? 0) > 0 ? `${alerts} WhatsApp alert${alerts === 1 ? "" : "s"} set up.` : "Get a WhatsApp when an order, return or message comes in."} href="/admin/settings/notifications" cta="Set up team alerts" />
      </div>
      <Card title="Last 30 days" description="WhatsApp messages queued by the shop.">
        <p className="text-sm" data-testid="whatsapp-counts">{[...counts.entries()].map(([k, n]) => `${n} ${k}`).join(" · ") || "Nothing sent yet."} <Link href="/admin/marketing/outbox" className="ml-2 text-bronze-strong underline">Open the outbox</Link></p>
      </Card>
      <section aria-labelledby="wa-templates">
        <h2 id="wa-templates" className="mb-2 text-sm font-semibold text-espresso">Message templates</h2>
        <p className="mb-3 text-sm text-muted">WhatsApp only delivers business messages that use a template approved in Meta Business Manager. Create each one there with exactly this name and language.</p>
        <Table>
          <thead><tr>{["Used for", "Template name in Meta", "Language", "Fills in"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
          <tbody>
            {((templates ?? []) as { key: string; name: string; provider_template_name: string; language_code: string; variables: string[] }[]).map((t) => (
              <tr key={t.key}><td className={tdCls}>{t.name}</td><td className={`${tdCls} font-mono text-xs`}>{t.provider_template_name}</td><td className={tdCls}>{t.language_code}</td><td className={`${tdCls} text-xs`}>{t.variables.map((v, i) => `{{${i + 1}}} ${v.replace(/_/g, " ")}`).join(", ")}</td></tr>
            ))}
          </tbody>
        </Table>
      </section>
    </div>
  );
}
