import type { Metadata } from "next";
import { ConnectionsGrid, SettingsLinkCard } from "@/components/admin/connections-grid";
import { summarizeConnections } from "@/lib/admin/connections";
import { loadConnections } from "@/lib/admin/connections-server";
import { visibleSettingsNav } from "@/lib/admin/settings-nav";
import { requireStaff } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "Settings" };

const BLURBS: Record<string, string> = {
  "/admin/settings/appearance": "How the dashboard looks for you on this browser.",
  "/admin/settings/security": "Two-step login, your password and signed-in devices.",
  "/admin/settings/notifications": "Messages to customers when an order moves along.",
  "/admin/settings/profile": "Your name, photo and contact details.",
  "/admin/settings/account": "Your sign-in email, password and role.",
  "/admin/settings/store": "Shop name, tagline, language and contact details.",
  "/admin/settings/invoice": "What prints on invoices and packing slips.",
  "/admin/settings/social": "Facebook, Instagram, TikTok, YouTube and WhatsApp links.",
  "/admin/marketing": "Subscribers, attribution and what marketing brought in.",
  "/admin/marketing/campaigns": "Campaigns and the customers they reach.",
  "/admin/marketing/newsletter": "Newsletter sign-ups and the subscriber list.",
  "/admin/marketing/rules": "Messages that go out by themselves when an order moves along.",
  "/admin/marketing/integrations": "Email, SMS, WhatsApp and analytics providers.",
  "/admin/payment-methods": "Cash on delivery, SSLCOMMERZ, bKash and Nagad.",
  "/admin/tryon": "AI try-on provider, limits and usage.",
  "/admin/courier": "Pathao, Steadfast and RedX delivery updates.",
  "/admin/settings/meta-pixels": "Facebook and Instagram pixels on the shop.",
  "/admin/settings/api": "Keys for your other tools and outgoing webhooks.",
};

export default async function SettingsOverview() {
  const staff = await requireStaff();
  const items = visibleSettingsNav(staff.permissions).filter((i) => i.href !== "/admin/settings");
  const canSeeConnections = staff.permissions.includes("integrations.read") || staff.permissions.includes("settings.manage");
  const connections = canSeeConnections ? await loadConnections() : [];
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <div className="space-y-8">
      {canSeeConnections ? <ConnectionsGrid connections={connections} summary={summarizeConnections(connections)} /> : null}
      {groups.map((g) => (
        <section key={g || "general"} aria-label={g || "General"}>
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{g || "General"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.filter((i) => i.group === g).map((i) => (
              <SettingsLinkCard key={i.href} href={i.href} title={i.label} description={BLURBS[i.href] ?? i.description ?? ""} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
