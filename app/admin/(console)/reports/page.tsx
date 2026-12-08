import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader, Table, tdCls, thCls } from "@/components/admin/ui";
import { REPORT_FILES, dhakaToday, parseRange, type SalesReport } from "@/lib/admin/reports";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { nowMs } from "@/lib/time";

export const metadata: Metadata = { title: "Reports" };

const taka = (minor: number) => `৳${Math.round(Number(minor) / 100).toLocaleString("en-BD")}`;
const PAYMENT: Record<string, string> = { cod: "Cash on delivery", sslcommerz: "Online (SSLCOMMERZ)" };
const DAY = 24 * 60 * 60 * 1000;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-espresso tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const staff = await requireStaff("analytics.read");
  const sp = await searchParams;
  const now = nowMs();
  const { from, to } = parseRange(sp, now);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_sales_report", { p_from: from, p_to: to });
  const r = data as SalesReport | null;
  const canExport = staff.permissions.includes("analytics.export");
  const today = dhakaToday(now);
  const quick = [7, 30, 90, 365].map((n) => ({ n, from: new Date(Date.parse(today) - (n - 1) * DAY).toISOString().slice(0, 10) }));
  const max = Math.max(1, ...(r?.by_day ?? []).map((d) => Number(d.revenue_minor)));
  const qs = `from=${from}&to=${to}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Sales for any period up to a year, in Dhaka time. Cancelled orders are left out. Downloads are totals only, without customer details." />
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-4" aria-label="Report period">
        <label className="text-sm"><span className="block text-[11px] font-semibold uppercase tracking-wider text-charcoal/80">From</span><input type="date" name="from" defaultValue={from} max={today} className="mt-1 rounded-lg border border-line px-3 py-2" /></label>
        <label className="text-sm"><span className="block text-[11px] font-semibold uppercase tracking-wider text-charcoal/80">To</span><input type="date" name="to" defaultValue={to} max={today} className="mt-1 rounded-lg border border-line px-3 py-2" /></label>
        <button type="submit" className="rounded-lg bg-bronze-strong px-4 py-2 text-sm font-medium text-cream hover:bg-bronze-deep">Show</button>
        <span className="ml-auto flex flex-wrap gap-2 text-xs">
          {quick.map((q) => (
            <Link key={q.n} href={`/admin/reports?from=${q.from}&to=${today}`} className={`rounded-full border px-3 py-1 ${from === q.from && to === today ? "border-bronze-strong bg-bronze-strong text-white" : "border-line hover:bg-paper"}`}>
              Last {q.n === 365 ? "year" : `${q.n} days`}
            </Link>
          ))}
        </span>
      </form>

      {error || !r ? (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">Reports need the latest database update. Run <code>npx supabase db push --linked</code> once.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="report-summary">
            <Stat label="Revenue" value={taka(r.summary.revenue_minor)} hint={`incl. ${taka(r.summary.shipping_minor)} delivery`} />
            <Stat label="Orders" value={String(r.summary.orders)} hint={r.summary.demo_orders ? `${r.summary.demo_orders} demo orders included` : undefined} />
            <Stat label="Average order" value={r.summary.orders ? taka(r.summary.revenue_minor / r.summary.orders) : "–"} hint={`${r.summary.units} pieces sold`} />
            <Stat label="Returns" value={String(r.summary.returns)} hint={`${taka(r.summary.refunded_minor)} refunded · ${taka(r.summary.discount_minor)} discounts`} />
          </div>

          <Card title="Sales by day">
            <div className="flex h-40 items-end gap-px" role="img" aria-label={`Daily revenue from ${from} to ${to}`}>
              {r.by_day.map((d) => (
                <div key={d.day} title={`${d.day}: ${taka(d.revenue_minor)}, ${d.orders} orders`} className="min-w-[2px] flex-1 rounded-t bg-bronze-strong/80 hover:bg-bronze" style={{ height: `${Math.max(2, (Number(d.revenue_minor) / max) * 100)}%` }} />
              ))}
            </div>
            <p className="mt-2 flex justify-between text-xs text-muted"><span>{from}</span><span>{to}</span></p>
          </Card>

          {canExport ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="report-downloads">
              <span className="text-sm text-muted">Download CSV:</span>
              {(Object.keys(REPORT_FILES) as (keyof typeof REPORT_FILES)[]).map((f) => (
                <a key={f} href={`/admin/reports/export?file=${f}&${qs}`} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm hover:bg-paper">{REPORT_FILES[f]}</a>
              ))}
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="best-h">
              <h2 id="best-h" className="mb-2 text-sm font-semibold text-espresso">Best sellers</h2>
              <Table testId="report-best-sellers">
                <thead><tr><th className={thCls}>Product</th><th className={thCls}>Pieces</th><th className={thCls}>Revenue</th></tr></thead>
                <tbody>
                  {r.best_sellers.length === 0 ? <tr><td className={tdCls} colSpan={3}>No sales in this period.</td></tr> : r.best_sellers.slice(0, 15).map((p) => (
                    <tr key={p.title}><td className={tdCls}>{p.title}</td><td className={`${tdCls} tabular-nums`}>{p.units}</td><td className={`${tdCls} tabular-nums`}>{taka(p.revenue_minor)}</td></tr>
                  ))}
                </tbody>
              </Table>
            </section>
            <div className="space-y-6">
              <section aria-labelledby="pay-h">
                <h2 id="pay-h" className="mb-2 text-sm font-semibold text-espresso">Payment methods</h2>
                <Table>
                  <thead><tr><th className={thCls}>Method</th><th className={thCls}>Orders</th><th className={thCls}>Revenue</th></tr></thead>
                  <tbody>
                    {r.by_payment.map((p) => (
                      <tr key={p.method}><td className={tdCls}>{PAYMENT[p.method] ?? p.method}</td><td className={`${tdCls} tabular-nums`}>{p.orders}</td><td className={`${tdCls} tabular-nums`}>{taka(p.revenue_minor)}</td></tr>
                    ))}
                  </tbody>
                </Table>
              </section>
              <section aria-labelledby="dist-h">
                <h2 id="dist-h" className="mb-2 text-sm font-semibold text-espresso">Top districts</h2>
                <Table>
                  <thead><tr><th className={thCls}>District</th><th className={thCls}>Orders</th><th className={thCls}>Revenue</th></tr></thead>
                  <tbody>
                    {r.by_district.slice(0, 10).map((d) => (
                      <tr key={d.district ?? "?"}><td className={tdCls}>{d.district ?? "Unknown"}</td><td className={`${tdCls} tabular-nums`}>{d.orders}</td><td className={`${tdCls} tabular-nums`}>{taka(d.revenue_minor)}</td></tr>
                    ))}
                  </tbody>
                </Table>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
