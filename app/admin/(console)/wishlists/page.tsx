import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, PageHeader, Table, tdCls, thCls } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Wishlists" };

type Row = { product_id: string; title: string; slug: string; status: string; saves: number; last_saved: string };
const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" });

export default async function WishlistsPage() {
  await requireStaff("products.read");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_wishlist_stats");
  const rows = (data ?? []) as Row[];
  const total = rows.reduce((n, r) => n + Number(r.saves), 0);
  return (
    <div>
      <PageHeader
        title="Wishlists"
        description="The pieces signed-in shoppers saved with the heart, most-wished first. Use it to plan restocks, sizes and offers. Guests' hearts stay in their own browser and aren't counted; who saved what is never shown."
      />
      {error ? <p role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">Wishlists need the latest database update. Run <code>npx supabase db push --linked</code> once.</p> : null}
      {!error && rows.length === 0 ? <EmptyState>No saved pieces yet.</EmptyState> : null}
      {rows.length ? (
        <>
          <p className="mb-3 text-sm text-muted">{total} saves across {rows.length} products.</p>
          <Table testId="wishlist-stats">
            <thead>
              <tr><th className={thCls}>Product</th><th className={thCls}>Saves</th><th className={thCls}>Last saved</th><th className={thCls}>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.product_id}>
                  <td className={tdCls}><Link href={`/admin/products/${r.product_id}`} className="font-medium text-bronze-strong hover:underline">{r.title}</Link></td>
                  <td className={`${tdCls} tabular-nums`}>{r.saves}</td>
                  <td className={tdCls}>{when(r.last_saved)}</td>
                  <td className={tdCls}><Badge tone={r.status === "active" ? "good" : "neutral"}>{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      ) : null}
    </div>
  );
}
