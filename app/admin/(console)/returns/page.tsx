import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, EmptyState, PageHeader, SelectField, TextArea, TextField } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { RETURN_REASONS, RETURN_STATUS_LABELS, RETURN_STATUSES, nextReturnStatuses, type ReturnReason, type ReturnStatus } from "@/lib/returns/returns";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateReturn } from "./actions";

export const metadata: Metadata = { title: "Returns and exchanges" };

type Row = {
  id: string; number: string; kind: "return" | "exchange"; reason: ReturnReason; customer_note: string; status: ReturnStatus; staff_note: string; refund_minor: number | null; created_at: string;
  order: { id: string; order_number: string; customer_name: string; customer_phone: string; total_minor: number } | null;
  items: { quantity: number; exchange_size: string | null; item: { product_title: string; size: string; color: string; sku: string } | null }[];
};

const OPEN: ReturnStatus[] = ["requested", "approved", "received"];
const tone = (s: ReturnStatus) => (s === "requested" ? "warn" : s === "rejected" ? "bad" : s === "closed" ? "neutral" : s === "refunded" || s === "exchanged" ? "good" : "info");
const taka = (minor: number) => `৳${(minor / 100).toLocaleString("en-BD")}`;
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function ReturnsPage({ searchParams }: PageProps<"/admin/returns">) {
  const staff = await requireStaff("orders.read");
  const { show } = await searchParams;
  const filter = show === "all" ? "all" : (RETURN_STATUSES as readonly string[]).includes(String(show)) ? (show as ReturnStatus) : "open";
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("return_requests")
    .select("id, number, kind, reason, customer_note, status, staff_note, refund_minor, created_at, order:orders(id, order_number, customer_name, customer_phone, total_minor), items:return_request_items(quantity, exchange_size, item:order_items(product_title, size, color, sku))")
    .order("created_at", { ascending: false })
    .limit(200);
  if (filter === "open") q = q.in("status", OPEN);
  else if (filter !== "all") q = q.eq("status", filter);
  const { data, error } = await q;
  const rows = (data ?? []) as unknown as Row[];
  const canAct = staff.permissions.includes("orders.fulfill");
  const canRefund = staff.permissions.includes("orders.refund");
  const tabs = [{ id: "open", label: "Open" }, ...RETURN_STATUSES.map((s) => ({ id: s, label: RETURN_STATUS_LABELS[s] })), { id: "all", label: "All" }];

  return (
    <div>
      <PageHeader
        title="Returns and exchanges"
        description="Requests shoppers send from their order page within 7 days of delivery. Approve, mark the parcel received, then record the refund or the size swap. Refunds to bKash, Nagad or cards are still paid by hand in the gateway panel."
      />
      <nav aria-label="Return status" className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.id} href={t.id === "open" ? "/admin/returns" : `/admin/returns?show=${t.id}`} aria-current={filter === t.id ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-xs ${filter === t.id ? "border-bronze-strong bg-bronze-strong text-white" : "border-line bg-white text-charcoal hover:bg-paper"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {error ? <p role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">Returns need the latest database update. Run <code>npx supabase db push --linked</code> once.</p> : null}
      {!error && rows.length === 0 ? <EmptyState>No return requests here.</EmptyState> : null}
      <ul className="space-y-3" data-testid="returns-list">
        {rows.map((r) => {
          const next = nextReturnStatuses(r.status, r.kind).filter((s) => s !== "refunded" || canRefund);
          return (
            <li key={r.id} className="rounded-xl border border-line bg-white">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="font-medium text-espresso">{r.number}</span>
                  <Badge tone={r.kind === "exchange" ? "info" : "neutral"}>{r.kind === "exchange" ? "Size exchange" : "Return"}</Badge>
                  <Badge tone={tone(r.status)}>{RETURN_STATUS_LABELS[r.status]}</Badge>
                  <span className="text-muted">{r.order?.customer_name} · {r.order?.order_number}</span>
                  <span className="ml-auto text-xs text-muted">{when(r.created_at)}</span>
                </summary>
                <div className="grid gap-5 border-t border-line p-5 lg:grid-cols-2">
                  <div className="space-y-2 text-sm">
                    <p><span className="text-muted">Reason:</span> {RETURN_REASONS[r.reason] ?? r.reason}</p>
                    {r.customer_note ? <p className="whitespace-pre-line rounded-lg bg-paper p-3">{r.customer_note}</p> : null}
                    <ul className="list-disc pl-5">
                      {r.items.map((i, n) => (
                        <li key={n}>{i.quantity} × {i.item?.product_title} ({i.item?.color}, {i.item?.size}){i.exchange_size ? <strong> → size {i.exchange_size}</strong> : null} <span className="font-mono text-xs text-muted">{i.item?.sku}</span></li>
                      ))}
                    </ul>
                    {r.order ? (
                      <p>
                        <Link href={`/admin/orders/${r.order.id}`} className="text-bronze-strong underline">Open order {r.order.order_number}</Link>
                        <span className="text-muted"> · total {taka(r.order.total_minor)} · {r.order.customer_phone}</span>
                      </p>
                    ) : null}
                    {r.refund_minor !== null ? <p><span className="text-muted">Refund recorded:</span> {taka(r.refund_minor)}</p> : null}
                  </div>
                  {canAct && next.length ? (
                    <ActionForm action={updateReturn.bind(null, r.id)} label={`Update ${r.number}`} submitLabel="Update request">
                      <SelectField label="Next step" name="status" defaultValue={next[0]} options={next.map((s) => ({ value: s, label: RETURN_STATUS_LABELS[s] }))} />
                      {next.includes("refunded") ? <TextField label="Refund (৳)" name="refund_taka" type="number" min={0} step="0.01" defaultValue={r.order ? r.order.total_minor / 100 : ""} hint="What you are paying back. Pay it in the gateway or by bKash/Nagad, then record it here." /> : null}
                      <TextArea label="Note for the team" name="staff_note" defaultValue={r.staff_note} maxLength={500} rows={2} />
                    </ActionForm>
                  ) : (
                    <p className="text-sm text-muted">{r.staff_note || (next.length ? "You can view this request but not change it." : "Nothing left to do.")}</p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
