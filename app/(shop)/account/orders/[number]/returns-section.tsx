import { ReturnRequestForm } from "@/components/account/return-request-form";
import { sortSizes } from "@/lib/catalog/sizes";
import { RETURN_STATUS_LABELS, RETURN_WINDOW_DAYS, withinReturnWindow, type ReturnStatus } from "@/lib/returns/returns";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { nowMs } from "@/lib/time";
import { requestReturn } from "./return-actions";

type Item = { id: string; product_title: string; size: string; color: string; quantity: number; variant: { product_id: string } | { product_id: string }[] | null };
type Req = { id: string; number: string; kind: "return" | "exchange"; status: ReturnStatus; created_at: string; items: { order_item_id: string; quantity: number; exchange_size: string | null }[] };

/** Return / exchange requests for one of the shopper's orders. */
export async function ReturnsSection({ orderId, orderNumber }: { orderId: string; orderNumber: string }) {
  const supabase = await createSupabaseServerClient();
  const [{ data: order }, { data: items }, { data: delivered }, { data: reqs, error }] = await Promise.all([
    supabase.from("orders").select("shipment_status, updated_at").eq("id", orderId).maybeSingle(),
    supabase.from("order_items").select("id, product_title, size, color, quantity, variant:product_variants(product_id)").eq("order_id", orderId),
    supabase.from("order_status_events").select("occurred_at").eq("order_id", orderId).eq("field", "shipment_status").eq("to_value", "delivered").order("occurred_at", { ascending: false }).limit(1),
    supabase.from("return_requests").select("id, number, kind, status, created_at, items:return_request_items(order_item_id, quantity, exchange_size)").eq("order_id", orderId).order("created_at", { ascending: false }),
  ]);
  if (error || !order || order.shipment_status !== "delivered") return null;
  const requests = (reqs ?? []) as Req[];
  const lines = (items ?? []) as unknown as Item[];
  const deliveredAt = (delivered?.[0]?.occurred_at as string | undefined) ?? (order.updated_at as string);
  const open = requests.some((r) => ["requested", "approved", "received"].includes(r.status));
  const canRequest = !open && withinReturnWindow(deliveredAt, nowMs());

  const productIds = [...new Set(lines.map((l) => (Array.isArray(l.variant) ? l.variant[0] : l.variant)?.product_id).filter((x): x is string => !!x))];
  const { data: variants } = productIds.length
    ? await supabase.from("product_variants").select("product_id, size, color").in("product_id", productIds).eq("is_active", true)
    : { data: [] };
  const taken = new Map<string, number>();
  for (const r of requests) if (r.status !== "rejected") for (const i of r.items) taken.set(i.order_item_id, (taken.get(i.order_item_id) ?? 0) + i.quantity);
  const title = new Map(lines.map((l) => [l.id, l.product_title]));

  return (
    <section aria-labelledby="returns-h" className="mt-10" data-testid="order-returns">
      <h2 id="returns-h" className="text-[13px] font-semibold uppercase tracking-[0.14em]">Returns and size exchanges</h2>
      {requests.length ? (
        <ul className="mt-4 space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="rounded-[4px] border border-neutral-200 bg-white p-4 text-[14px]">
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{r.number} · {r.kind === "exchange" ? "Size exchange" : "Return"}</span>
                <span className="rounded-full bg-mist px-3 py-0.5 text-[12px]">{RETURN_STATUS_LABELS[r.status]}</span>
              </p>
              <ul className="mt-2 text-[13px] text-neutral-700">
                {r.items.map((i) => (
                  <li key={i.order_item_id}>{i.quantity} × {title.get(i.order_item_id) ?? "Item"}{i.exchange_size ? ` → size ${i.exchange_size}` : ""}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4">
        {canRequest ? (
          <ReturnRequestForm
            action={requestReturn.bind(null, orderId, orderNumber)}
            lines={lines.map((l) => {
              const pid = (Array.isArray(l.variant) ? l.variant[0] : l.variant)?.product_id;
              const sizes = sortSizes([...new Set(((variants ?? []) as { product_id: string; size: string; color: string }[]).filter((v) => v.product_id === pid && v.color === l.color).map((v) => v.size))]);
              return { id: l.id, title: l.product_title, size: l.size, color: l.color, quantity: l.quantity, returnable: l.quantity - (taken.get(l.id) ?? 0), sizes };
            })}
          />
        ) : open ? (
          <p role="status" className="text-[13px] text-neutral-700">We have your request and will contact you within one working day. Keep the pieces unworn, with tags on.</p>
        ) : (
          <p className="text-[13px] text-neutral-700">The {RETURN_WINDOW_DAYS}-day return window for this order has passed. Contact us if something is wrong with your order.</p>
        )}
      </div>
    </section>
  );
}
