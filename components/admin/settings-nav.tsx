"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell, Building2, ChevronDown, Code2, CreditCard, LayoutGrid, Mail, Megaphone, Palette, Plug, Radar, ReceiptText, Search,
  Share2, ShieldCheck, Shirt, TrendingUp, Truck, User, UserCog, Workflow, type LucideIcon,
} from "lucide-react";
import type { SettingsNavIcon } from "@/lib/admin/settings-nav";

const ICONS: Record<SettingsNavIcon, LucideIcon> = {
  overview: LayoutGrid, profile: User, account: UserCog, security: ShieldCheck, store: Building2, invoice: ReceiptText,
  appearance: Palette, notifications: Bell, social: Share2, marketing: TrendingUp, campaigns: Megaphone, newsletter: Mail,
  automations: Workflow, integrations: Plug, payments: CreditCard, tryon: Shirt, courier: Truck, pixels: Radar, api: Code2,
};

type Item = { href: string; label: string; icon: SettingsNavIcon; group: string; keywords: string; badge?: string };

/** Longest matching href wins, so /admin/settings (Overview) is only active on its own page. */
function activeItem(pathname: string, items: Item[]) {
  let best: string | null = null;
  for (const i of items) {
    const hit = i.href === "/admin/settings" ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/");
    if (hit && (!best || i.href.length > best.length)) best = i.href;
  }
  return best;
}

export function SettingsNav({ items }: { items: Item[] }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle ? items.filter((i) => `${i.label} ${i.group} ${i.keywords}`.toLowerCase().includes(needle)) : items;
  const groups = [...new Set(shown.map((i) => i.group))];
  const active = activeItem(pathname, items);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }
  const current = items.find((i) => i.href === active);
  return (
    <div className="rounded-xl border border-line bg-white p-3 lg:sticky lg:top-8">
      {/* Phones and tablets: the menu folds into one button that names the current page. */}
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        aria-expanded={menuOpen}
        aria-controls="settings-menu"
        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm font-medium text-espresso lg:hidden"
      >
        <span>Settings: {current?.label ?? "menu"}</span>
        <ChevronDown className={`size-4 transition-transform ${menuOpen ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div id="settings-menu" className={`${menuOpen ? "mt-3 block" : "hidden"} space-y-3 lg:mt-0 lg:block`}>
      <label className="relative block">
        <span className="sr-only">Search settings</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings..." className="w-full rounded-lg border border-line bg-paper py-2 pl-9 pr-3 text-sm outline-none focus:border-bronze-strong" />
      </label>
      <nav aria-label="Settings" className="space-y-4 text-sm">
        {groups.length === 0 ? <p className="px-2 text-xs text-muted">No settings match “{q}”.</p> : null}
        {groups.map((g) => (
          <div key={g || "general"}>
            {g ? <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{g}</p> : null}
            <ul className="space-y-0.5">
              {shown.filter((i) => i.group === g).map((i) => {
                const Icon = ICONS[i.icon];
                const on = i.href === active;
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={on ? "page" : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${on ? "bg-bronze-strong font-medium text-white" : "text-charcoal/85 hover:bg-mist hover:text-espresso"}`}>
                      <Icon className={`size-4 shrink-0 ${on ? "text-bronze" : ""}`} aria-hidden />
                      <span className="flex-1">{i.label}</span>
                      {i.badge ? <span className="rounded-full bg-bronze/15 px-2 py-0.5 text-[10px] font-semibold text-bronze-hot">{i.badge}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      </div>
    </div>
  );
}
