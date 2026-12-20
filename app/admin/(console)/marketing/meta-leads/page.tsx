import type { Metadata } from "next";
import { SourceNote } from "@/components/admin/source-note";
import { EmptyState, PageHeader, Table, tdCls, thCls } from "@/components/admin/ui";
import { getMetaLeads } from "@/lib/admin/meta/meta";
import { requireStaff } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "Meta Leads" };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function MetaLeadsPage() {
  const staff = await requireStaff("marketing.read");
  if (!staff.permissions.includes("customers.read")) {
    return <EmptyState>Leads hold people&apos;s names and phone numbers, so this page also needs permission to view customers. Ask an owner.</EmptyState>;
  }
  const result = await getMetaLeads();
  const leads = result.data;
  return (
    <div className="space-y-5">
      <PageHeader title="Meta Leads" description="People who filled in a lead form on your Facebook or Instagram ads, newest first. Call or message them, then follow up from Checkout leads or Messages." />
      <SourceNote result={result} what="leads" />
      {leads.length === 0 ? <EmptyState>No leads yet.</EmptyState> : (
        <Table testId="meta-leads">
          <thead><tr>{["When", "Form", "Name", "Phone", "Email", "Answers"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td className={`${tdCls} whitespace-nowrap`}>{when(l.createdAt)}</td>
                <td className={tdCls}>{l.form}</td>
                <td className={tdCls}>{l.name ?? "–"}</td>
                <td className={tdCls}>{l.phone ? <a href={`tel:${l.phone}`} className="text-bronze-strong underline">{l.phone}</a> : "–"}</td>
                <td className={tdCls}>{l.email ? <a href={`mailto:${l.email}`} className="text-bronze-strong underline">{l.email}</a> : "–"}</td>
                <td className={`${tdCls} text-xs`}>{Object.entries(l.answers).map(([k, v]) => <span key={k} className="block"><span className="text-muted">{k}:</span> {v}</span>)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <p className="text-xs text-muted">Leads are read straight from Meta each time this page opens and are not stored by the shop.</p>
    </div>
  );
}
