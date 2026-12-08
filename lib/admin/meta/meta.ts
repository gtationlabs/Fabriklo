import "server-only";
import { SAMPLE_CAMPAIGNS, SAMPLE_LEADS } from "@/lib/admin/mock/meta";
import type { MetaAdsCampaign, MetaLead, MetaSource } from "./types";

/**
 * Read-only Meta Marketing API adapters for Admin → Marketing. Without keys
 * they return the labelled sample from lib/admin/mock/meta.ts. Tokens stay on
 * the server; nothing here is ever sent to the browser.
 */
const GRAPH = () => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v26.0"}`;
const RESULT_ACTIONS: Record<string, string> = {
  "offsite_conversion.fb_pixel_purchase": "Purchases",
  purchase: "Purchases",
  lead: "Leads",
  link_click: "Link clicks",
};

async function graph<T>(path: string, params: Record<string, string>, token: string): Promise<T> {
  const url = new URL(`${GRAPH()}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok || body.error) throw new Error(body.error?.message?.slice(0, 160) || `Meta answered ${res.status}`);
  return body;
}

/** Turns one insights row into a campaign line; picks the most useful "result" action. */
export function campaignFromInsight(row: {
  campaign_id?: string; campaign_name?: string; objective?: string; spend?: string; impressions?: string; clicks?: string;
  actions?: { action_type: string; value: string }[];
}): MetaAdsCampaign {
  const actions = row.actions ?? [];
  const best = Object.keys(RESULT_ACTIONS).map((t) => actions.find((a) => a.action_type === t)).find(Boolean);
  return {
    id: row.campaign_id ?? "",
    name: row.campaign_name ?? "Campaign",
    status: "ACTIVE",
    objective: (row.objective ?? "").replace(/^OUTCOME_/, "").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()),
    spend: Number(row.spend ?? 0),
    impressions: Number(row.impressions ?? 0),
    clicks: Number(row.clicks ?? 0),
    results: best ? Number(best.value) : 0,
    resultLabel: best ? RESULT_ACTIONS[best.action_type]! : "Results",
  };
}

export async function getMetaAdsCampaigns(days: 7 | 30 | 90): Promise<MetaSource<MetaAdsCampaign[]>> {
  const token = process.env.META_ADS_ACCESS_TOKEN;
  const account = (process.env.META_AD_ACCOUNT_ID ?? "").replace(/^act_/, "");
  const missing = [!token && "META_ADS_ACCESS_TOKEN", !account && "META_AD_ACCOUNT_ID"].filter((m): m is string => !!m);
  if (missing.length || !/^\d{5,25}$/.test(account)) return { source: "sample", currency: "BDT", data: SAMPLE_CAMPAIGNS, missing: missing.length ? missing : ["META_AD_ACCOUNT_ID (digits only)"] };
  try {
    const [acct, insights] = await Promise.all([
      graph<{ currency?: string }>(`act_${account}`, { fields: "currency" }, token!),
      graph<{ data?: Parameters<typeof campaignFromInsight>[0][] }>(`act_${account}/insights`, {
        level: "campaign",
        date_preset: days === 7 ? "last_7d" : days === 30 ? "last_30d" : "last_90d",
        fields: "campaign_id,campaign_name,objective,spend,impressions,clicks,actions",
        limit: "50",
      }, token!),
    ]);
    return { source: "live", currency: acct.currency ?? "BDT", data: (insights.data ?? []).map(campaignFromInsight).sort((a, b) => b.spend - a.spend) };
  } catch (e) {
    return { source: "error", currency: "BDT", data: [], message: e instanceof Error ? e.message : "Meta could not be reached" };
  }
}

/** Lead-form answers into a lead row (name/phone/email pulled out, the rest kept as answers). */
export function leadFromMeta(row: { id: string; created_time: string; field_data?: { name: string; values: string[] }[] }, form: string): MetaLead {
  const answers: Record<string, string> = {};
  let name: string | null = null, phone: string | null = null, email: string | null = null;
  for (const f of row.field_data ?? []) {
    const v = (f.values ?? []).join(", ").slice(0, 200);
    const k = f.name.toLowerCase();
    if (k === "full_name" || k === "name") name = v;
    else if (k === "phone_number" || k === "phone") phone = v;
    else if (k === "email") email = v;
    else answers[f.name.replace(/_/g, " ").slice(0, 60)] = v;
  }
  return { id: row.id, createdAt: row.created_time, form, name, phone, email, answers };
}

export async function getMetaLeads(): Promise<MetaSource<MetaLead[]>> {
  const token = process.env.META_PAGE_ACCESS_TOKEN;
  const forms = (process.env.META_LEAD_FORM_IDS ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{5,25}$/.test(s)).slice(0, 10);
  const missing = [!token && "META_PAGE_ACCESS_TOKEN", !forms.length && "META_LEAD_FORM_IDS"].filter((m): m is string => !!m);
  if (missing.length) return { source: "sample", currency: "BDT", data: SAMPLE_LEADS, missing };
  try {
    const lists = await Promise.all(
      forms.map(async (id) => {
        const [form, leads] = await Promise.all([
          graph<{ name?: string }>(id, { fields: "name" }, token!),
          graph<{ data?: { id: string; created_time: string; field_data?: { name: string; values: string[] }[] }[] }>(`${id}/leads`, { fields: "created_time,field_data", limit: "50" }, token!),
        ]);
        return (leads.data ?? []).map((l) => leadFromMeta(l, form.name ?? id));
      }),
    );
    return { source: "live", currency: "BDT", data: lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200) };
  } catch (e) {
    return { source: "error", currency: "BDT", data: [], message: e instanceof Error ? e.message : "Meta could not be reached" };
  }
}
