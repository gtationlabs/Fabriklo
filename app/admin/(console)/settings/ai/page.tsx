import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { ChannelCard } from "@/components/admin/channel-card";
import { SettingsPanel, SettingsRow } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { nowMs } from "@/lib/time";
import { tryonOffer } from "@/lib/tryon";

export const metadata: Metadata = { title: "AI features" };

const STATUS_LABEL: Record<string, string> = { queued: "Waiting", processing: "Working", succeeded: "Finished", failed: "Failed", expired: "Expired", cancelled: "Cancelled" };

export default async function AiSettingsPage() {
  await requireStaff("tryon.manage");
  const offer = tryonOffer();
  const supabase = await createSupabaseServerClient();
  const since = new Date(nowMs() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: jobs }, { data: ledger }, { count: garments }] = await Promise.all([
    supabase.from("tryon_jobs").select("status").gte("created_at", since).limit(10000),
    supabase.from("tryon_usage_ledger").select("credits").gte("occurred_at", since).limit(10000),
    supabase.from("product_media").select("id", { count: "exact", head: true }).eq("is_tryon_garment", true),
  ]);
  const byStatus = new Map<string, number>();
  for (const j of (jobs ?? []) as { status: string }[]) byStatus.set(j.status, (byStatus.get(j.status) ?? 0) + 1);
  const credits = ((ledger ?? []) as { credits: number }[]).reduce((n, r) => n + Number(r.credits), 0);

  return (
    <SettingsPanel title="AI features" description="What AI does in the shop, which service runs it and how much it was used." icon={<Sparkles className="size-5" aria-hidden />}>
      <SettingsRow title="AI try-on" description="Shoppers upload a photo and see a garment on themselves. Photos are deleted automatically after the retention time set on the try-on page.">
        <div className="grid gap-4 sm:grid-cols-2" data-testid="ai-tryon">
          <ChannelCard title={offer?.label ?? "FASHN"} state={!offer ? "off" : offer.isMock ? "test" : "on"} detail={!offer ? "Add FASHN_API_KEY to the server environment to switch it on." : offer.isMock ? "Demo mode: shoppers see a sample result, no photo is sent anywhere." : "Live: photos are sent to FASHN to make the result."} href="/admin/tryon" cta="Try-on settings" />
          <ChannelCard title="Products ready for try-on" state={(garments ?? 0) > 0 ? "on" : "off"} detail={`${garments ?? 0} product${garments === 1 ? "" : "s"} have a garment picture. Add one on each product's page.`} href="/admin/products" cta="Products" />
        </div>
      </SettingsRow>
      <SettingsRow title="Last 30 days" description="Try-on requests and the provider credits they used.">
        <p className="text-sm" data-testid="ai-usage">
          {(jobs ?? []).length} requests{[...byStatus.entries()].map(([k, n]) => ` · ${n} ${(STATUS_LABEL[k] ?? k).toLowerCase()}`).join("")} · {credits} credits
        </p>
      </SettingsRow>
      <SettingsRow title="Not used" description="So you can tell shoppers plainly.">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li>No AI writes product descriptions, prices or replies to customers.</li>
          <li>Shopper photos are never used to train models by the shop; check FASHN&apos;s terms for their side.</li>
        </ul>
      </SettingsRow>
    </SettingsPanel>
  );
}
