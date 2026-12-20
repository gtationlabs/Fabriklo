"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3, ChevronRight, ChevronsUpDown, LayoutDashboard, LayoutTemplate, LogOut, Menu, Search, Settings,
  Shirt, Store, Truck, User, UserCog, Users, X, type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { activeHref, flattenMenu, groupContains, type AdminMenuEntry, type AdminMenuGroup, type AdminMenuIcon, type AdminMenuTop } from "@/lib/admin/nav";
import { signOut } from "@/app/admin/login/actions";

const ICONS: Record<AdminMenuIcon, LucideIcon> = {
  dashboard: LayoutDashboard, frontend: LayoutTemplate, catalogue: Shirt, sales: Truck, customers: Users,
  reports: BarChart3, roles: UserCog, settings: Settings,
};

type ShellUser = { name: string; email: string; role: string; avatar: string | null };

export function Avatar({ user, size = 36 }: { user: Pick<ShellUser, "name" | "avatar">; size?: number }) {
  const initial = (user.name.trim()[0] ?? "?").toUpperCase();
  return user.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element -- tiny staff avatar from our own bucket
    <img src={user.avatar} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-bronze-strong font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {initial}
    </span>
  );
}

/** Closes a popover on outside click or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open, close]);
  return ref;
}

function UserMenu({ user, compact }: { user: ShellUser; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      {open ? (
        <div role="menu" aria-label="Account" className={`absolute z-40 w-60 overflow-hidden rounded-xl border border-line bg-white text-sm shadow-lg ${compact ? "bottom-0 left-full ml-2" : "bottom-full left-0 mb-2"}`}>
          <div className="border-b border-line px-4 py-3">
            <p className="font-semibold text-espresso">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <div className="py-1">
            <Link role="menuitem" href="/admin/settings/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 hover:bg-mist">
              <User className="size-4" aria-hidden /> View profile
            </Link>
            <Link role="menuitem" href="/admin/settings/account" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 hover:bg-mist">
              <Settings className="size-4" aria-hidden /> Account settings
            </Link>
          </div>
          <form action={signOut} className="border-t border-line py-1">
            <button role="menuitem" className="flex w-full items-center gap-3 px-4 py-2 text-danger hover:bg-danger/5">
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </form>
        </div>
      ) : null}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={compact ? `${user.name} (${user.role})` : undefined}
        className={`flex w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-mist ${compact ? "justify-center px-0" : "px-2"}`}
        data-testid="user-menu-button"
      >
        <Avatar user={user} />
        {compact ? <span className="sr-only">{user.name}</span> : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-espresso">{user.name}</span>
              <span className="block truncate text-xs text-muted" data-testid="admin-email">{user.email}</span>
            </span>
            <span className="rounded-full border border-line px-2 py-0.5 text-[11px] capitalize text-espresso">{user.role}</span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
          </>
        )}
      </button>
    </div>
  );
}

/** Animated open/close wrapper for a menu group (see .nav-collapse in globals.css). */
function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div className="nav-collapse" data-open={open ? "" : undefined}>
      <div>{children}</div>
    </div>
  );
}

const topRow = "flex w-full items-center gap-3 rounded-lg px-3 py-2 transition-colors";
const topIdle = "text-charcoal/85 hover:bg-mist hover:text-espresso";
const topActive = "bg-bronze-strong font-medium text-white";

/** A nested list (group children) with the brand guide line on its left. */
function Branch({ entries, active, open, toggle, depth }: { entries: AdminMenuEntry[]; active: string | null; open: Set<string>; toggle: (id: string) => void; depth: number }) {
  return (
    <ul className={`space-y-0.5 border-l border-bronze-strong/25 ${depth === 0 ? "ml-[21px] pl-3" : "ml-2 pl-3"} py-1`}>
      {entries.map((e) => {
        if (e.kind === "link") {
          const isActive = e.href === active;
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors ${isActive ? "bg-bronze-strong/10 font-semibold text-bronze-strong" : "text-muted hover:bg-mist hover:text-espresso"}`}
              >
                <span className="flex-1">{e.label}</span>
                {e.badge ? <span className="rounded-full bg-bronze/15 px-2 py-0.5 text-[10px] font-semibold text-bronze-hot">{e.badge}</span> : null}
              </Link>
            </li>
          );
        }
        const isOpen = open.has(e.id);
        const holds = groupContains(e, active);
        return (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => toggle(e.id)}
              aria-expanded={isOpen}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-mist ${holds ? "font-medium text-espresso" : "text-charcoal/85"}`}
            >
              <span className="flex-1">{e.label}</span>
              <ChevronRight className="nav-chevron size-4 text-muted" aria-hidden />
            </button>
            <Collapse open={isOpen}><Branch entries={e.children} active={active} open={open} toggle={toggle} depth={depth + 1} /></Collapse>
          </li>
        );
      })}
    </ul>
  );
}

/** Icons-only mode: a group's links open in a panel beside the rail. */
function Flyout({ group, active, onClose }: { group: AdminMenuGroup; active: string | null; onClose: () => void }) {
  const ref = useDismiss(true, onClose);
  const render = (entries: AdminMenuEntry[], depth: number): React.ReactNode =>
    entries.map((e) =>
      e.kind === "link" ? (
        <Link
          key={e.href}
          href={e.href}
          onClick={onClose}
          aria-current={e.href === active ? "page" : undefined}
          className={`block rounded-md px-3 py-1.5 ${depth ? "ml-3" : ""} ${e.href === active ? "bg-bronze-strong/10 font-semibold text-bronze-strong" : "text-charcoal/85 hover:bg-mist"}`}
        >
          {e.label}
        </Link>
      ) : (
        <div key={e.id} className="pt-2">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{e.label}</p>
          {render(e.children, depth + 1)}
        </div>
      ),
    );
  return (
    <div ref={ref} role="menu" aria-label={group.label} className="absolute left-full top-0 z-40 ml-2 max-h-[80vh] w-60 overflow-y-auto rounded-xl border border-line bg-white p-2 text-sm shadow-lg">
      <p className="px-3 py-1.5 font-semibold text-espresso">{group.label}</p>
      {render(group.children, 0)}
    </div>
  );
}

export function AdminSidebar({ menu, user, iconsOnly = false }: { menu: AdminMenuTop[]; user: ShellUser; iconsOnly?: boolean }) {
  const pathname = usePathname();
  const links = useMemo(() => flattenMenu(menu), [menu]);
  const active = activeHref(pathname, links);

  const groupsHolding = (href: string | null) => {
    const ids: string[] = [];
    const walk = (entries: readonly (AdminMenuEntry | AdminMenuTop)[]) => {
      for (const e of entries) if (e.kind === "group" && groupContains(e, href)) { ids.push(e.id); walk(e.children); }
    };
    walk(menu);
    return ids;
  };

  const [open, setOpen] = useState<Set<string>>(() => new Set(groupsHolding(active)));
  const [drawer, setDrawer] = useState(false);
  const [flyout, setFlyout] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    // Navigating closes the mobile drawer and any flyout, and opens the groups around the new page.
    setLastPath(pathname);
    setDrawer(false);
    setFlyout(null);
    const add = groupsHolding(active).filter((id) => !open.has(id));
    if (add.length) setOpen(new Set([...open, ...add]));
  }
  const toggle = (id: string) => setOpen((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  // The mobile drawer always shows names; icons-only applies from the md breakpoint up.
  const compact = iconsOnly && !drawer;

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 md:hidden print:hidden">
        <Link href="/admin" className="flex items-center gap-2 text-espresso">
          <Logo variant="horizontal" height={28} alt="Fabriklo" /> <span className="rounded bg-bronze-strong px-1.5 py-0.5 font-sans text-[10px] font-medium text-white">Admin</span>
        </Link>
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => window.dispatchEvent(new Event("fabriklo:admin-search"))} className="rounded p-2 hover:bg-mist">
            <Search className="size-5" aria-hidden />
            <span className="sr-only">Search pages</span>
          </button>
          <button type="button" onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} aria-controls="admin-sidebar" className="rounded p-2 hover:bg-mist">
            {drawer ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            <span className="sr-only">{drawer ? "Close menu" : "Open menu"}</span>
          </button>
        </span>
      </div>
      <aside
        id="admin-sidebar"
        data-sidebar={compact ? "icons" : "full"}
        className={`${drawer ? "flex" : "hidden"} fixed inset-x-0 bottom-0 top-[57px] z-20 flex-col border-r border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:shrink-0 ${compact ? "md:w-[72px]" : "md:w-64"} print:hidden`}
      >
        <div className={`hidden items-center border-b border-line md:flex ${compact ? "justify-center px-2 py-5" : "gap-2 px-5 py-5"}`}>
          <Link href="/admin" className="flex items-center" title="Fabriklo admin">
            {compact ? <Logo variant="mark" height={32} alt="Fabriklo" priority /> : <Logo variant="horizontal" height={34} alt="Fabriklo" priority />}
          </Link>
          {compact ? null : <span className="rounded bg-bronze-strong px-1.5 py-0.5 text-[10px] font-medium text-white">Admin</span>}
        </div>

        <nav aria-label="Admin" className={`flex-1 py-4 text-sm ${compact ? "overflow-visible px-2" : "overflow-y-auto px-3"}`}>
          <ul className="space-y-1">
            {menu.map((top) => {
              const Icon = ICONS[top.icon];
              if (top.kind === "link") {
                const isActive = top.href === active;
                return (
                  <li key={top.href}>
                    <Link
                      href={top.href}
                      aria-current={isActive ? "page" : undefined}
                      title={compact ? top.label : undefined}
                      className={`${topRow} ${compact ? "justify-center px-0" : ""} ${isActive ? topActive : topIdle}`}
                    >
                      <Icon className={`size-[18px] shrink-0 ${isActive ? "text-bronze" : ""}`} aria-hidden />
                      {compact ? <span className="sr-only">{top.label}</span> : <span className="flex-1">{top.label}</span>}
                      {!compact && isActive ? <ChevronRight className="size-4" aria-hidden /> : null}
                    </Link>
                  </li>
                );
              }
              const holds = groupContains(top, active);
              if (compact) {
                return (
                  <li key={top.id} className="relative">
                    <button
                      type="button"
                      title={top.label}
                      aria-haspopup="menu"
                      aria-expanded={flyout === top.id}
                      onClick={() => setFlyout((f) => (f === top.id ? null : top.id))}
                      className={`${topRow} justify-center px-0 ${holds ? topActive : topIdle}`}
                    >
                      <Icon className={`size-[18px] ${holds ? "text-bronze" : ""}`} aria-hidden />
                      <span className="sr-only">{top.label}</span>
                    </button>
                    {flyout === top.id ? <Flyout group={top} active={active} onClose={() => setFlyout(null)} /> : null}
                  </li>
                );
              }
              const isOpen = open.has(top.id);
              return (
                <li key={top.id}>
                  <button
                    type="button"
                    onClick={() => toggle(top.id)}
                    aria-expanded={isOpen}
                    className={`${topRow} text-left ${holds ? "font-medium text-espresso" : topIdle}`}
                  >
                    <Icon className={`size-[18px] shrink-0 ${holds ? "text-bronze-strong" : ""}`} aria-hidden />
                    <span className="flex-1">{top.label}</span>
                    <ChevronRight className="nav-chevron size-4 text-muted" aria-hidden />
                  </button>
                  <Collapse open={isOpen}><Branch entries={top.children} active={active} open={open} toggle={toggle} depth={0} /></Collapse>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={`space-y-1 border-t border-line py-3 text-sm ${compact ? "px-2" : "px-3"}`}>
          <Link href="/" title={compact ? "Back to store" : undefined} className={`${topRow} ${compact ? "justify-center px-0" : ""} ${topIdle}`}>
            <Store className="size-[18px]" aria-hidden /> {compact ? <span className="sr-only">Back to store</span> : "Back to store"}
          </Link>
          <form action={signOut}>
            <button title={compact ? "Log out" : undefined} className={`${topRow} ${compact ? "justify-center px-0" : ""} text-danger hover:bg-danger/5`}>
              <LogOut className="size-[18px]" aria-hidden /> {compact ? <span className="sr-only">Log out</span> : "Log out"}
            </button>
          </form>
          <div className="border-t border-line pt-2">
            <UserMenu user={user} compact={compact} />
          </div>
        </div>
      </aside>
    </>
  );
}
