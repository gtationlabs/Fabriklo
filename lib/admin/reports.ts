/** Reports page: date range parsing, report shape and CSV files (pure, unit-tested). */
export type SalesReport = {
  from: string;
  to: string;
  summary: { orders: number; revenue_minor: number; discount_minor: number; shipping_minor: number; units: number; demo_orders: number; returns: number; refunded_minor: number };
  by_day: { day: string; orders: number; revenue_minor: number }[];
  best_sellers: { title: string; units: number; revenue_minor: number }[];
  by_payment: { method: string; orders: number; revenue_minor: number }[];
  by_district: { district: string | null; orders: number; revenue_minor: number }[];
};

export const REPORT_FILES = {
  daily: "Sales by day",
  products: "Best sellers",
  payments: "Payment methods",
  districts: "Districts",
} as const;
export type ReportFile = keyof typeof REPORT_FILES;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 24 * 60 * 60 * 1000;

/** Today's date in Dhaka as YYYY-MM-DD. */
export function dhakaToday(nowMs: number): string {
  return new Date(nowMs + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** from/to from the query string; default last 30 days; at most one year; never in the future. */
export function parseRange(sp: Record<string, string | string[] | undefined>, nowMs: number): { from: string; to: string } {
  const today = dhakaToday(nowMs);
  const pick = (k: string) => (typeof sp[k] === "string" && ISO.test(sp[k] as string) && !Number.isNaN(Date.parse(sp[k] as string)) ? (sp[k] as string) : null);
  let to = pick("to") ?? today;
  if (to > today) to = today;
  let from = pick("from") ?? new Date(Date.parse(to) - 29 * DAY).toISOString().slice(0, 10);
  if (from > to) from = to;
  if (Date.parse(to) - Date.parse(from) > 366 * DAY) from = new Date(Date.parse(to) - 366 * DAY).toISOString().slice(0, 10);
  return { from, to };
}

const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""').replace(/^[=+\-@\t\r]/, "'$&")}"`;
const taka = (minor: number) => (Number(minor) / 100).toFixed(2);

/** CSV for one table of the report. Amounts in taka with two decimals. */
export function reportCsv(file: ReportFile, r: SalesReport): string {
  const table: (string | number | null)[][] =
    file === "daily"
      ? [["date", "orders", "revenue_bdt"], ...r.by_day.map((d) => [d.day, d.orders, taka(d.revenue_minor)])]
      : file === "products"
        ? [["product", "units", "revenue_bdt"], ...r.best_sellers.map((p) => [p.title, p.units, taka(p.revenue_minor)])]
        : file === "payments"
          ? [["payment_method", "orders", "revenue_bdt"], ...r.by_payment.map((p) => [p.method, p.orders, taka(p.revenue_minor)])]
          : [["district", "orders", "revenue_bdt"], ...r.by_district.map((d) => [d.district ?? "Unknown", d.orders, taka(d.revenue_minor)])];
  return table.map((row) => row.map(esc).join(",")).join("\r\n") + "\r\n";
}
