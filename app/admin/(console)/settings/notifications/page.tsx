import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, SelectField, SettingsPanel, SettingsRow, TextField } from "@/components/admin/ui";
import { TEAM_ALERT_EVENTS, type TeamAlertEvent } from "@/lib/notify/team-alerts";
import { addTeamAlert, deleteTeamAlert, setTeamAlertActive } from "./actions";
import { requireStaff } from "@/lib/auth/staff";
import { notifyOffer } from "@/lib/notify/providers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationSettings() {
  const staff = await requireStaff("marketing.read");
  const offer = notifyOffer();
  const supabase = await createSupabaseServerClient();
  const canAlerts = staff.permissions.includes("settings.manage");
  const { data: alertRows, error: alertError } = canAlerts
    ? await supabase.from("team_alerts").select("id, event, channel, recipient, is_active").order("event").order("created_at")
    : { data: null, error: null };
  type Alert = { id: string; event: TeamAlertEvent; channel: "whatsapp" | "email"; recipient: string; is_active: boolean };
  const alerts = (alertRows ?? []) as Alert[];
  const { data } = await supabase.from("notification_outbox").select("status").limit(2000);
  const counts = new Map<string, number>();
  for (const r of (data ?? []) as { status: string }[]) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
  const channel = (name: string, v: string | null | undefined) => (
    <li className="flex items-center justify-between rounded-lg border border-line bg-paper px-3 py-2 text-sm">
      <span>{name}</span>
      {!v ? <Badge tone="bad">Not configured</Badge> : v === "mock" ? <Badge tone="warn">Mock (delivers nothing)</Badge> : <Badge tone="good">{v}</Badge>}
    </li>
  );
  return (
    <SettingsPanel title="Notifications" description="Messages to customers (order confirmations, shipping updates, offers) and alerts to your team." icon={<Bell className="size-5" aria-hidden />}>
      {canAlerts ? (
        <SettingsRow title="Team alerts" description="Who on the team hears about what, by WhatsApp or email. WhatsApp alerts use the “team_alert” template, which must be approved in Meta Business Manager first.">
          {alertError ? (
            <p className="text-sm text-muted">Run <code>npx supabase db push --linked</code> once to turn on team alerts.</p>
          ) : (
            <div className="space-y-4" data-testid="team-alerts">
              {(Object.keys(TEAM_ALERT_EVENTS) as TeamAlertEvent[]).map((ev) => {
                const mine = alerts.filter((a) => a.event === ev);
                return (
                  <div key={ev} className="rounded-lg border border-line bg-paper p-3">
                    <p className="text-sm font-medium text-espresso">{TEAM_ALERT_EVENTS[ev].label}</p>
                    <p className="text-xs text-muted">{TEAM_ALERT_EVENTS[ev].hint}</p>
                    {mine.length ? (
                      <ul className="mt-2 space-y-1">
                        {mine.map((a) => (
                          <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                            <Badge tone={a.channel === "whatsapp" ? "good" : "info"}>{a.channel === "whatsapp" ? "WhatsApp" : "Email"}</Badge>
                            <span className={a.is_active ? "" : "text-muted line-through"}>{a.recipient}</span>
                            <span className="ml-auto flex gap-2">
                              <ActionForm action={setTeamAlertActive.bind(null, a.id, !a.is_active)} label={`${a.is_active ? "Pause" : "Resume"} ${a.recipient} for ${TEAM_ALERT_EVENTS[ev].label}`} submitLabel={a.is_active ? "Pause" : "Resume"} compact danger={false} />
                              <ActionForm action={deleteTeamAlert.bind(null, a.id)} label={`Remove ${a.recipient} from ${TEAM_ALERT_EVENTS[ev].label}`} submitLabel="Remove" compact danger />
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="mt-1 text-xs text-muted">Nobody yet.</p>}
                  </div>
                );
              })}
              <ActionForm action={addTeamAlert} label="Add a team alert" submitLabel="Add alert" className="grid gap-3 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-end">
                <SelectField label="When" name="event" defaultValue="new_order" options={(Object.keys(TEAM_ALERT_EVENTS) as TeamAlertEvent[]).map((e) => ({ value: e, label: TEAM_ALERT_EVENTS[e].label }))} />
                <SelectField label="By" name="channel" defaultValue="whatsapp" options={[{ value: "whatsapp", label: "WhatsApp" }, { value: "email", label: "Email" }]} />
                <TextField label="Send to" name="recipient" required maxLength={200} placeholder="01712 345678 or name@shop.com" />
              </ActionForm>
            </div>
          )}
        </SettingsRow>
      ) : null}
      <SettingsRow title="Channels" description="Providers are chosen from the server environment. Set them up under Integrations.">
        <ul className="space-y-2">{channel("Email", offer.email)}{channel("SMS", offer.sms)}{channel("WhatsApp", offer.whatsapp)}</ul>
        <Link href="/admin/marketing/integrations" className="text-sm underline">Open Integrations</Link>
      </SettingsRow>
      <SettingsRow title="Message templates" description="The wording of each email, SMS and WhatsApp message.">
        <Link href="/admin/marketing/templates" className="text-sm underline">Edit templates</Link>
      </SettingsRow>
      <SettingsRow title="Delivery log" description="Every message queued, with its status.">
        <p className="text-sm text-muted">{[...counts.entries()].map(([k, n]) => `${n} ${k}`).join(" · ") || "Nothing sent yet."}</p>
        <Link href="/admin/marketing/outbox" className="text-sm underline">Open the outbox</Link>
      </SettingsRow>
    </SettingsPanel>
  );
}
