"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, CornerDownLeft, ExternalLink, Search } from "lucide-react";
import { activeHref, flattenMenu, menuTrail, type AdminMenuTop } from "@/lib/admin/nav";

/** Lets other parts of the shell (the phone header) open the page search. */
export const OPEN_SEARCH_EVENT = "fabriklo:admin-search";

export type PaletteItem = { href: string; label: string; trail: string; keywords?: string };
type Item = PaletteItem;

/** Ranks menu links for a query: label prefix > label word > anywhere in label or section. */
export function rankItems(items: readonly Item[], query: string): Item[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice();
  const scored: { item: Item; score: number }[] = [];
  for (const item of items) {
    const label = item.label.toLowerCase();
    const hay = `${label} ${item.trail.toLowerCase()} ${item.keywords?.toLowerCase() ?? ""}`;
    let score = -1;
    if (label.startsWith(q)) score = 3;
    else if (label.split(/\s+/).some((w) => w.startsWith(q))) score = 2;
    else if (hay.includes(q)) score = 1;
    if (score > 0) scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label)).map((s) => s.item);
}

function CommandPalette({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const results = useMemo(() => rankItems(items, query).slice(0, 12), [items, query]);
  const current = Math.min(cursor, Math.max(results.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
    else if (e.key === "Enter" && results[current]) { e.preventDefault(); go(results[current].href); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-espresso/30 p-4 pt-[12vh] backdrop-blur-[2px] admin-fade" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Go to a page"
        className="admin-pop w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-5 text-muted" aria-hidden />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="admin-palette-list"
            aria-activedescendant={results[current] ? `palette-${current}` : undefined}
            aria-label="Search admin pages"
            data-bare=""
            placeholder="Search pages: orders, fabrics, coupons…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
            onKeyDown={onKey}
            className="h-14 flex-1 bg-transparent text-base text-espresso outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted">Esc</kbd>
        </div>
        <ul id="admin-palette-list" role="listbox" ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted">No page matches “{query}”.</li>
          ) : (
            results.map((r, i) => (
              <li
                key={r.href}
                id={`palette-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === current}
                onMouseMove={() => setCursor(i)}
                onClick={() => go(r.href)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${i === current ? "bg-bronze-strong text-white" : "text-espresso"}`}
              >
                <span className="flex-1">
                  <span className="block font-medium">{r.label}</span>
                  {r.trail ? <span className={`block text-xs ${i === current ? "text-white/75" : "text-muted"}`}>{r.trail}</span> : null}
                </span>
                {i === current ? <CornerDownLeft className="size-4" aria-hidden /> : null}
              </li>
            ))
          )}
        </ul>
        <p className="border-t border-line bg-paper px-4 py-2 text-[11px] text-muted">↑ ↓ to move · Enter to open · Ctrl K or / to search from any page</p>
      </div>
    </div>
  );
}

/**
 * Thin bar shown while a page is loading. Starts when an internal link is
 * clicked and finishes when the URL changes (or after a safety timeout).
 */
function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const url = `${pathname}?${search}`;
  const [state, setState] = useState<{ phase: "idle" | "loading" | "done"; from: string }>({ phase: "idle", from: url });

  if (state.phase === "loading" && state.from !== url) setState({ phase: "done", from: url });

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const next = new URL(href, window.location.href);
      if (next.origin !== window.location.origin) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      setState({ phase: "loading", from: `${window.location.pathname}?${window.location.search.replace(/^\?/, "")}` });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (state.phase === "idle") return;
    const t = setTimeout(() => setState((s) => ({ ...s, phase: "idle" })), state.phase === "done" ? 350 : 10_000);
    return () => clearTimeout(t);
  }, [state.phase]);

  if (state.phase === "idle") return null;
  return <div aria-hidden className={`admin-progress ${state.phase === "done" ? "admin-progress--done" : ""}`} />;
}

/** Sticky top bar: where you are, quick search and a shortcut to the shop. */
export function AdminTopbar({ menu, extra = [] }: { menu: AdminMenuTop[]; extra?: PaletteItem[] }) {
  const pathname = usePathname();
  const links = useMemo(() => flattenMenu(menu), [menu]);
  const items = useMemo<Item[]>(() => {
    const fromMenu = links.map((l) => ({ href: l.href, label: l.label, trail: menuTrail(menu, l.href).slice(0, -1).join(" › ") }));
    const seen = new Set(fromMenu.map((i) => i.href));
    return [...fromMenu, ...extra.filter((i) => !seen.has(i.href))];
  }, [links, menu, extra]);
  const active = activeHref(pathname, links);
  // Settings pages live in their own inner menu: prefer it when it names the page more precisely.
  const inner = extra
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const trail = inner && inner.href.length > (active?.length ?? 0) ? [...inner.trail.split(" › "), inner.label] : menuTrail(menu, active);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === "/" && !typing) { e.preventDefault(); setOpen(true); }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  return (
    <>
      <RouteProgress />
      <div className="admin-topbar sticky top-0 z-20 -mx-4 -mt-4 mb-6 hidden items-center gap-4 border-b border-line/80 bg-paper/85 px-4 py-3 backdrop-blur sm:-mx-8 sm:-mt-8 sm:px-8 md:flex print:hidden">
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 truncate text-sm text-muted">
            <li><Link href="/admin" className="rounded hover:text-espresso">Admin</Link></li>
            {trail.map((t, i) => (
              <li key={`${t}-${i}`} className="flex items-center gap-1.5">
                <ChevronRight className="size-3.5 shrink-0" aria-hidden />
                <span className={i === trail.length - 1 ? "font-medium text-espresso" : ""} aria-current={i === trail.length - 1 ? "page" : undefined}>{t}</span>
              </li>
            ))}
          </ol>
        </nav>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex w-72 items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-left text-sm text-muted shadow-sm transition hover:border-bronze-strong/40 hover:shadow"
          data-testid="admin-search-button"
        >
          <Search className="size-4" aria-hidden />
          <span className="flex-1">Search pages…</span>
          <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 text-[11px] text-muted group-hover:text-espresso">Ctrl K</kbd>
        </button>
        <Link href="/" target="_blank" className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium text-espresso shadow-sm transition hover:border-bronze-strong/40 hover:shadow">
          View shop <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>
      {open ? <CommandPalette items={items} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
