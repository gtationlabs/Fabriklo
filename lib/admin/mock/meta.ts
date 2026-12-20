/**
 * SAMPLE data for the Meta Ads and Meta Leads pages, shown (and labelled as a
 * sample) until the Meta keys are set. Isolated here so it is easy to delete.
 */
import type { MetaAdsCampaign, MetaLead } from "@/lib/admin/meta/types";

export const SAMPLE_CAMPAIGNS: MetaAdsCampaign[] = [
  { id: "sample-1", name: "Eid edit · Panjabi", status: "ACTIVE", objective: "Sales", spend: 18450, impressions: 412300, clicks: 6120, results: 142, resultLabel: "Purchases" },
  { id: "sample-2", name: "Winter linen · Retargeting", status: "ACTIVE", objective: "Sales", spend: 7320, impressions: 98400, clicks: 2210, results: 61, resultLabel: "Purchases" },
  { id: "sample-3", name: "New arrivals · Reels", status: "ACTIVE", objective: "Traffic", spend: 5200, impressions: 265800, clicks: 8930, results: 8930, resultLabel: "Link clicks" },
  { id: "sample-4", name: "Size help · Lead form", status: "PAUSED", objective: "Leads", spend: 2650, impressions: 54100, clicks: 980, results: 74, resultLabel: "Leads" },
];

export const SAMPLE_LEADS: MetaLead[] = [
  { id: "sample-l1", createdAt: "2026-12-07T15:12:00+06:00", form: "Size help", name: "Sample Lead 1", phone: "+8801700000001", email: null, answers: { "Size you usually wear": "L", "Interested in": "Panjabi" } },
  { id: "sample-l2", createdAt: "2026-12-07T11:40:00+06:00", form: "Size help", name: "Sample Lead 2", phone: "+8801700000002", email: "lead2@example.com", answers: { "Size you usually wear": "M", "Interested in": "Linen shirt" } },
  { id: "sample-l3", createdAt: "2026-12-06T21:05:00+06:00", form: "Eid early access", name: "Sample Lead 3", phone: "+8801700000003", email: null, answers: { "District": "Chattogram" } },
];
