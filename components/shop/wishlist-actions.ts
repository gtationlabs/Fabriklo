"use server";

import { getCustomer } from "@/lib/account/session";
import { getProductBySlug, type ProductCard } from "@/lib/catalog/queries";
import { detailToCard } from "@/lib/catalog/product-page";
import { WISHLIST_MAX } from "@/lib/catalog/wishlist";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/;
const ids = (list: unknown) => (Array.isArray(list) ? list.filter((v): v is string => typeof v === "string" && UUID.test(v)).slice(0, WISHLIST_MAX) : []);

/**
 * Signed-in shoppers: saves this browser's hearts to the account and returns
 * the cards saved from other devices. Guests get null (browser-only list).
 */
export async function syncWishlist(localIds: string[]): Promise<ProductCard[] | null> {
  const customer = await getCustomer();
  if (!customer) return null;
  const supabase = await createSupabaseServerClient();
  const local = ids(localIds);
  if (local.length) {
    await supabase.from("wishlist_items").upsert(local.map((product_id) => ({ user_id: customer.id, product_id })), { onConflict: "user_id,product_id", ignoreDuplicates: true });
  }
  const { data } = await supabase.from("wishlist_items").select("product:products(slug)").eq("user_id", customer.id).order("created_at", { ascending: false }).limit(WISHLIST_MAX);
  const slugs = ((data ?? []) as unknown as { product: { slug: string } | { slug: string }[] | null }[])
    .map((r) => (Array.isArray(r.product) ? r.product[0] : r.product)?.slug)
    .filter((s): s is string => !!s);
  const details = await Promise.all(slugs.map((s) => getProductBySlug(s).catch(() => null)));
  return details.filter((d) => d !== null && !local.includes(d.id)).map((d) => detailToCard(d!));
}

/** Mirrors a heart toggle to the account (no-op for guests). */
export async function saveWishlistChange(added: string[], removed: string[]): Promise<void> {
  const customer = await getCustomer();
  if (!customer) return;
  const supabase = await createSupabaseServerClient();
  const add = ids(added);
  const drop = ids(removed);
  if (add.length) await supabase.from("wishlist_items").upsert(add.map((product_id) => ({ user_id: customer.id, product_id })), { onConflict: "user_id,product_id", ignoreDuplicates: true });
  if (drop.length) await supabase.from("wishlist_items").delete().eq("user_id", customer.id).in("product_id", drop);
}
