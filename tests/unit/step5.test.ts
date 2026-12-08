import { afterEach, describe, expect, it, vi } from "vitest";
import { checkConnections, describeConnections } from "@/lib/admin/connections";
import { campaignFromInsight, getMetaAdsCampaigns, getMetaLeads, leadFromMeta } from "@/lib/admin/meta/meta";
import { teamAlertSchema } from "@/lib/notify/team-alerts";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Meta adapters", () => {
  it("map an insights row, preferring purchases as the result", () => {
    const c = campaignFromInsight({ campaign_id: "1", campaign_name: "Eid", objective: "OUTCOME_SALES", spend: "1500.50", impressions: "1000", clicks: "40", actions: [{ action_type: "link_click", value: "40" }, { action_type: "offsite_conversion.fb_pixel_purchase", value: "3" }] });
    expect(c).toMatchObject({ name: "Eid", objective: "Sales", spend: 1500.5, results: 3, resultLabel: "Purchases" });
  });
  it("split lead answers from contact fields", () => {
    const l = leadFromMeta({ id: "9", created_time: "2026-12-01T10:00:00+0000", field_data: [{ name: "full_name", values: ["Rina"] }, { name: "phone_number", values: ["+8801711111111"] }, { name: "size_you_wear", values: ["M"] }] }, "Size help");
    expect(l).toMatchObject({ name: "Rina", phone: "+8801711111111", email: null, answers: { "size you wear": "M" } });
  });
  it("show the labelled sample without keys, and never call Meta", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("META_ADS_ACCESS_TOKEN", "");
    vi.stubEnv("META_PAGE_ACCESS_TOKEN", "");
    const ads = await getMetaAdsCampaigns(30);
    expect(ads.source).toBe("sample");
    expect(ads.source === "sample" && ads.missing).toContain("META_ADS_ACCESS_TOKEN");
    expect((await getMetaLeads()).source).toBe("sample");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("read live insights with the token in a header, not the URL", async () => {
    vi.stubEnv("META_ADS_ACCESS_TOKEN", "tok-secret");
    vi.stubEnv("META_AD_ACCOUNT_ID", "act_123456");
    const fetchSpy = vi.fn(async (url: URL) => new Response(JSON.stringify(url.pathname.endsWith("/insights") ? { data: [{ campaign_id: "1", campaign_name: "A", spend: "10" }] } : { currency: "BDT" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);
    const r = await getMetaAdsCampaigns(7);
    expect(r.source).toBe("live");
    const [url, init] = fetchSpy.mock.calls[1] as unknown as [URL, RequestInit];
    expect(String(url)).not.toContain("tok-secret");
    expect(String(url)).toContain("date_preset=last_7d");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-secret");
  });
  it("report Meta errors without leaking the token", async () => {
    vi.stubEnv("META_ADS_ACCESS_TOKEN", "tok-secret");
    vi.stubEnv("META_AD_ACCOUNT_ID", "123456");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "Invalid OAuth access token" } }), { status: 400 })));
    const r = await getMetaAdsCampaigns(30);
    expect(r).toMatchObject({ source: "error", message: "Invalid OAuth access token" });
  });
});

describe("connections", () => {
  it("list Meta Ads and Leads with the keys still needed, and check their shape", () => {
    const list = describeConnections({ META_ADS_ACCESS_TOKEN: "x", META_AD_ACCOUNT_ID: "act_12345", META_PAGE_ACCESS_TOKEN: "y", META_LEAD_FORM_IDS: "123456, abc" }, { metaPixelCount: 0, activeApiKeys: 0 });
    expect(list.find((c) => c.id === "meta_ads")?.state).toBe("connected");
    const checks = checkConnections({ META_AD_ACCOUNT_ID: "act_12345", META_LEAD_FORM_IDS: "123456, abc" }, list);
    expect(checks.find((c) => c.id === "meta_ads")?.ok).toBe(true);
    expect(checks.find((c) => c.id === "meta_leads")?.ok).toBe(false);
    const none = describeConnections({}, { metaPixelCount: 0, activeApiKeys: 0 }).find((c) => c.id === "meta_leads");
    expect(none?.missing).toEqual(["META_PAGE_ACCESS_TOKEN", "META_LEAD_FORM_IDS"]);
  });
});

describe("team alerts", () => {
  it("normalise Bangladeshi numbers and emails", () => {
    expect(teamAlertSchema.parse({ event: "new_order", channel: "whatsapp", recipient: "01712 345678" }).recipient).toBe("+8801712345678");
    expect(teamAlertSchema.parse({ event: "return_request", channel: "email", recipient: "Ops@Shop.com" }).recipient).toBe("ops@shop.com");
  });
  it("reject foreign numbers, bad emails and unknown events", () => {
    expect(teamAlertSchema.safeParse({ event: "new_order", channel: "whatsapp", recipient: "+14155550100" }).success).toBe(false);
    expect(teamAlertSchema.safeParse({ event: "new_order", channel: "email", recipient: "nope" }).success).toBe(false);
    expect(teamAlertSchema.safeParse({ event: "lunch", channel: "email", recipient: "a@b.co" }).success).toBe(false);
  });
});
