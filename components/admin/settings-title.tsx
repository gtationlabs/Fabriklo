"use client";

import { usePathname } from "next/navigation";

type Entry = { href: string; label: string; description?: string };

/**
 * The serif page title above every Settings page, taken from the Settings menu
 * so the menu label and the heading never disagree. Overview is titled
 * "Settings". `actions` sit on the right (Overview's export button).
 */
export function SettingsTitle({ items, actions }: { items: Entry[]; actions?: React.ReactNode }) {
  const pathname = usePathname();
  const overview = pathname === "/admin/settings";
  const item = overview ? items.find((i) => i.href === "/admin/settings") : items.filter((i) => i.href !== "/admin/settings" && (pathname === i.href || pathname.startsWith(i.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0];
  if (!item) return null;
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl font-semibold text-espresso">{overview ? "Settings" : item.label}</h1>
        {item.description ? <p className="mt-1 max-w-3xl text-sm text-muted">{item.description}</p> : null}
      </div>
      {overview && actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
