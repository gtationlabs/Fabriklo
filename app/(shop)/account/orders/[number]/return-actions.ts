"use server";

import { revalidatePath } from "next/cache";
import { getCustomer } from "@/lib/account/session";
import { RETURN_REASONS, returnErrorMessage } from "@/lib/returns/returns";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ReturnFormState = { ok: boolean; message: string | null };
const UUID = /^[0-9a-f-]{36}$/;

/** Shopper asks to return or exchange pieces of a delivered order. The database re-checks everything. */
export async function requestReturn(orderId: string, orderNumber: string, _prev: ReturnFormState, fd: FormData): Promise<ReturnFormState> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, message: "Please sign in again." };
  if (!UUID.test(orderId)) return { ok: false, message: "Unknown order." };
  if (!(await enforceRateLimit(`return:${customer.id}`, 10, 60 * 60_000)).ok) return { ok: false, message: "Too many requests. Please try again later." };
  const kind = fd.get("kind") === "exchange" ? "exchange" : "return";
  const reason = String(fd.get("reason") ?? "");
  if (!(reason in RETURN_REASONS)) return { ok: false, message: "Choose a reason." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  const items = fd
    .getAll("item")
    .filter((v): v is string => typeof v === "string" && UUID.test(v))
    .map((id) => ({
      order_item_id: id,
      quantity: Number(fd.get(`qty:${id}`) ?? 1) || 1,
      exchange_size: kind === "exchange" ? String(fd.get(`size:${id}`) ?? "").trim().slice(0, 12) : null,
    }));
  if (items.length === 0) return { ok: false, message: "Tick at least one piece." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("request_return", { p_order_id: orderId, p_kind: kind, p_reason: reason, p_note: note, p_items: items });
  if (error) return { ok: false, message: returnErrorMessage(error) };
  revalidatePath(`/account/orders/${orderNumber}`);
  const number = (data as { number?: string } | null)?.number ?? "";
  return { ok: true, message: `Request ${number} sent. We'll contact you within one working day.` };
}
