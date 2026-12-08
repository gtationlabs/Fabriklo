import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, EmptyState, PageHeader, SelectField, TextArea } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { MESSAGE_STATUS_LABELS, type MessageStatus } from "@/lib/messages/contact";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateMessage } from "./actions";

export const metadata: Metadata = { title: "Messages" };

type Msg = { id: string; name: string; email: string; phone: string | null; subject: string; body: string; order_number: string | null; status: MessageStatus; staff_note: string; created_at: string };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const TABS: { id: string; label: string }[] = [
  { id: "open", label: "To answer" }, { id: "new", label: "New" }, { id: "open_only", label: "In progress" }, { id: "closed", label: "Done" }, { id: "all", label: "All" },
];

export default async function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  const staff = await requireStaff("customers.read");
  const { show } = await searchParams;
  const filter = ["new", "open_only", "closed", "all"].includes(String(show)) ? String(show) : "open";
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("contact_messages").select("id, name, email, phone, subject, body, order_number, status, staff_note, created_at").order("created_at", { ascending: false }).limit(200);
  if (filter === "open") q = q.in("status", ["new", "open"]);
  else if (filter === "open_only") q = q.eq("status", "open");
  else if (filter !== "all") q = q.eq("status", filter);
  const [{ data, error }, { count: unread }] = await Promise.all([q, supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new")]);
  const rows = (data ?? []) as Msg[];
  const canManage = staff.permissions.includes("customers.manage");

  return (
    <div>
      <PageHeader title="Messages" description={`What shoppers send from the Contact us page. Reply by email or phone, then mark the message done.${unread ? ` ${unread} new.` : ""}`} />
      <nav aria-label="Message status" className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link key={t.id} href={t.id === "open" ? "/admin/messages" : `/admin/messages?show=${t.id}`} aria-current={filter === t.id ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-xs ${filter === t.id ? "border-bronze-strong bg-bronze-strong text-white" : "border-line bg-white text-charcoal hover:bg-paper"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {error ? <p role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">Messages need the latest database update. Run <code>npx supabase db push --linked</code> once.</p> : null}
      {!error && rows.length === 0 ? <EmptyState>No messages here.</EmptyState> : null}
      <ul className="space-y-3" data-testid="messages-list">
        {rows.map((m) => (
          <li key={m.id} className="rounded-xl border border-line bg-white">
            <details>
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <Badge tone={m.status === "new" ? "warn" : m.status === "open" ? "info" : "neutral"}>{MESSAGE_STATUS_LABELS[m.status]}</Badge>
                <span className="font-medium text-espresso">{m.subject}</span>
                <span className="text-muted">{m.name}</span>
                <span className="ml-auto text-xs text-muted">{when(m.created_at)}</span>
              </summary>
              <div className="grid gap-5 border-t border-line p-5 lg:grid-cols-2">
                <div className="space-y-3 text-sm">
                  <p className="whitespace-pre-line rounded-lg bg-paper p-3">{m.body}</p>
                  <p className="flex flex-wrap gap-x-4 gap-y-1">
                    <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="text-bronze-strong underline">{m.email}</a>
                    {m.phone ? <a href={`tel:${m.phone.replace(/\s/g, "")}`} className="text-bronze-strong underline">{m.phone}</a> : null}
                    {m.order_number ? <Link href={`/admin/orders?q=${encodeURIComponent(m.order_number)}`} className="text-bronze-strong underline">Order {m.order_number}</Link> : null}
                  </p>
                </div>
                {canManage ? (
                  <ActionForm action={updateMessage.bind(null, m.id)} label={`Message from ${m.name}`} submitLabel="Save">
                    <SelectField label="Status" name="status" defaultValue={m.status === "new" ? "open" : m.status} options={Object.entries(MESSAGE_STATUS_LABELS).map(([value, label]) => ({ value, label }))} />
                    <TextArea label="Team note" name="staff_note" defaultValue={m.staff_note} maxLength={1000} rows={3} hint="Only staff see this." />
                  </ActionForm>
                ) : (
                  <p className="text-sm text-muted">{m.staff_note || "No team note."}</p>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
