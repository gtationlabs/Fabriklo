import type { Metadata } from "next";
import Link from "next/link";
import { SourceNote } from "@/components/admin/source-note";
import { Badge, PageHeader, Table, tdCls, thCls } from "@/components/admin/ui";
import { getMetaAdsCampaigns } from "@/lib/admin/meta/meta";
import { requireStaff } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "Meta Ads" };

const n = (v: number) => Math.round(v).toLocaleString("en-BD");

export default async function MetaAdsPage({ searchParams }: PageProps<"/admin/marketing/meta-ads">) {
  await requireStaff("marketing.read");
  const { days: raw } = await searchParams;
  const days = raw === "7" ? 7 : raw === "90" ? 90 : 30;
  const result = await getMetaAdsCampaigns(days);
  const rows = result.data;
  const money = (v: number) => `${result.currency === "BDT" ? "৳" : `${result.currency} `}${n(v)}`;
  const total = rows.reduce((a, c) => ({ spend: a.spend + c.spend, impressions: a.impressions + c.impressions, clicks: a.clicks + c.clicks }), { spend: 0, impressions: 0, clicks: 0 });
  const purchases = rows.filter((c) => c.resultLabel === "Purchases").reduce((a, c) => a + c.results, 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Meta Ads" description="Facebook and Instagram campaigns: what you spent and what came back. Read-only; create and edit ads in Meta Ads Manager." actions={<a href="https://adsmanager.facebook.com/" target="_blank" rel="noreferrer" className="rounded-lg border border-line bg-white px-3 py-2 text-sm hover:bg-paper">Open Ads Manager</a>} />
      <SourceNote result={result} what="campaigns" />
      <nav aria-label="Period" className="flex gap-2 text-xs">
        {[7, 30, 90].map((d) => (
          <Link key={d} href={`/admin/marketing/meta-ads?days=${d}`} aria-current={days === d ? "page" : undefined} className={`rounded-full border px-3 py-1 ${days === d ? "border-bronze-strong bg-bronze-strong text-white" : "border-line bg-white hover:bg-paper"}`}>Last {d} days</Link>
        ))}
      </nav>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="meta-ads-summary">
        {[
          ["Spent", money(total.spend)],
          ["Reach (impressions)", n(total.impressions)],
          ["Clicks", `${n(total.clicks)}${total.impressions ? ` · ${((total.clicks / total.impressions) * 100).toFixed(1)}% CTR` : ""}`],
          ["Purchases from ads", purchases ? `${n(purchases)} · ${money(total.spend / purchases)} each` : "–"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{k}</p>
            <p className="mt-1 text-xl font-semibold text-espresso tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <Table testId="meta-ads-campaigns">
        <thead><tr>{["Campaign", "Goal", "Spent", "Impressions", "Clicks", "Results", "Cost per result"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 ? <tr><td className={tdCls} colSpan={7}>No campaigns ran in this period.</td></tr> : rows.map((c) => (
            <tr key={c.id}>
              <td className={tdCls}><span className="font-medium text-espresso">{c.name}</span> {c.status !== "ACTIVE" ? <Badge>{c.status.toLowerCase()}</Badge> : null}</td>
              <td className={tdCls}>{c.objective}</td>
              <td className={`${tdCls} tabular-nums`}>{money(c.spend)}</td>
              <td className={`${tdCls} tabular-nums`}>{n(c.impressions)}</td>
              <td className={`${tdCls} tabular-nums`}>{n(c.clicks)}</td>
              <td className={`${tdCls} tabular-nums`}>{n(c.results)} <span className="text-xs text-muted">{c.resultLabel.toLowerCase()}</span></td>
              <td className={`${tdCls} tabular-nums`}>{c.results ? money(c.spend / c.results) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="text-xs text-muted">Purchases are counted by your Meta Pixel and Dataset (Settings → Meta Pixels &amp; Datasets). Meta&apos;s numbers can differ from Reports, which counts real orders.</p>
    </div>
  );
}
