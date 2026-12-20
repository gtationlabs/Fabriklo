import type { Permission } from "@/lib/auth/permissions";

/**
 * The admin menu as a tree: top-level entries are either a single link or a
 * collapsible group; groups may hold one more level of sub-groups (Settings >
 * Marketing). Hiding an entry is cosmetic only: every page re-checks with
 * requireStaff(permission).
 */
export type AdminMenuIcon =
  | "dashboard" | "frontend" | "catalogue" | "sales" | "customers" | "reports" | "roles" | "settings";

export type AdminMenuLink = { kind: "link"; href: string; label: string; permission: Permission | null; badge?: string };
export type AdminMenuGroup = { kind: "group"; id: string; label: string; children: AdminMenuEntry[] };
export type AdminMenuEntry = AdminMenuLink | AdminMenuGroup;
export type AdminMenuTop =
  | (AdminMenuLink & { icon: AdminMenuIcon })
  | (AdminMenuGroup & { icon: AdminMenuIcon });

const link = (href: string, label: string, permission: Permission | null, badge?: string): AdminMenuLink => ({ kind: "link", href, label, permission, ...(badge ? { badge } : {}) });

export const ADMIN_MENU: AdminMenuTop[] = [
  { ...link("/admin", "Dashboard", null), icon: "dashboard" },
  {
    kind: "group", id: "frontend", label: "Frontend Editor", icon: "frontend",
    children: [
      link("/admin/storefront", "Frontend overview", "cms.edit"),
      link("/admin/content", "All pages", "cms.edit"),
      link("/admin/storefront/header", "Header", "cms.edit"),
      link("/admin/storefront/home", "Home page", "cms.edit"),
      link("/admin/storefront/product-cards", "Product cards", "cms.edit"),
      link("/admin/storefront/footer", "Footer", "cms.edit"),
      link("/admin/slider", "Home slider", "cms.edit"),
      link("/admin/content/theme", "Theme colours and fonts", "cms.edit"),
    ],
  },
  {
    kind: "group", id: "catalogue", label: "Catalogue", icon: "catalogue",
    children: [
      link("/admin/products", "All products", "products.read"),
      link("/admin/products/new", "Add product", "products.write"),
      link("/admin/categories", "Categories and menu", "products.read"),
      link("/admin/fabrics", "Fabrics", "products.read"),
      link("/admin/size-guides", "Size guides", "products.read"),
      link("/admin/media", "Media library", "products.read"),
      link("/admin/inventory", "Inventory", "inventory.read"),
      link("/admin/reviews", "Reviews", "reviews.moderate"),
      link("/admin/tryon", "AI try-on", "tryon.manage"),
    ],
  },
  {
    kind: "group", id: "sales", label: "Sales and delivery", icon: "sales",
    children: [
      link("/admin/orders", "Orders", "orders.read"),
      link("/admin/checkout-leads", "Checkout leads", "orders.read"),
      link("/admin/returns", "Returns and exchanges", "orders.read"),
      link("/admin/risk", "Risk review", "risk.review"),
      link("/admin/marketing/coupons", "Coupons", "marketing.read"),
      link("/admin/shipping-zones", "Shipping zones", "settings.manage"),
      link("/admin/shipping-methods", "Shipping methods", "settings.manage"),
      link("/admin/courier", "Couriers", "settings.manage"),
    ],
  },
  {
    kind: "group", id: "customers", label: "Customers", icon: "customers",
    children: [
      link("/admin/users", "All customers", "customers.read"),
      link("/admin/messages", "Messages", "customers.read"),
      link("/admin/wishlists", "Wishlists", "products.read"),
    ],
  },
  { ...link("/admin/reports", "Reports", "analytics.read"), icon: "reports" },
  {
    kind: "group", id: "roles", label: "Users and roles", icon: "roles",
    children: [
      link("/admin/staff", "Team members", "staff.manage"),
      link("/admin/staff/roles", "Roles and permissions", "staff.manage"),
      link("/admin/audit", "Audit log", "audit.read"),
    ],
  },
  {
    kind: "group", id: "settings", label: "Settings", icon: "settings",
    children: [
      link("/admin/settings", "Overview", null),
      link("/admin/settings/appearance", "Appearance", null),
      link("/admin/settings/security", "Login security", null),
      link("/admin/settings/notifications", "Notifications", "marketing.read"),
      {
        kind: "group", id: "settings-marketing", label: "Marketing",
        children: [
          link("/admin/marketing", "Marketing overview", "marketing.read"),
          link("/admin/marketing/campaigns", "Campaigns", "marketing.read"),
          link("/admin/marketing/newsletter", "Newsletter", "marketing.read"),
          link("/admin/marketing/rules", "Automations", "marketing.read"),
          link("/admin/marketing/social", "Social overview", "marketing.read"),
          link("/admin/marketing/meta-ads", "Meta Ads", "marketing.read"),
          link("/admin/marketing/meta-leads", "Meta Leads", "marketing.read"),
          link("/admin/marketing/whatsapp", "WhatsApp", "marketing.read"),
          link("/admin/marketing/google-analytics", "Google Analytics", "marketing.read"),
          link("/admin/settings/social", "Social profiles", "settings.manage"),
        ],
      },
      {
        kind: "group", id: "settings-integrations", label: "Integrations",
        children: [
          link("/admin/marketing/integrations", "Integrations", "integrations.read"),
          link("/admin/payment-methods", "Payment gateways", "settings.manage"),
          link("/admin/settings/ai", "AI features", "tryon.manage"),
          link("/admin/settings/meta-pixels", "Meta Pixels & Datasets", "integrations.read"),
          link("/admin/settings/api", "API & Webhooks", "integrations.read"),
        ],
      },
    ],
  },
];

function allowed(perms: readonly string[], p: Permission | null) {
  return p === null || perms.includes(p);
}

function filterEntries(entries: AdminMenuEntry[], perms: readonly string[]): AdminMenuEntry[] {
  const out: AdminMenuEntry[] = [];
  for (const e of entries) {
    if (e.kind === "link") {
      if (allowed(perms, e.permission)) out.push(e);
    } else {
      const children = filterEntries(e.children, perms);
      if (children.length) out.push({ ...e, children });
    }
  }
  return out;
}

/** The menu a staff member sees: links they lack permission for are removed, and empty groups disappear. */
export function visibleMenu(perms: readonly string[]): AdminMenuTop[] {
  const out: AdminMenuTop[] = [];
  for (const top of ADMIN_MENU) {
    if (top.kind === "link") {
      if (allowed(perms, top.permission)) out.push(top);
      continue;
    }
    const children = filterEntries(top.children, perms);
    if (children.length) out.push({ ...top, children });
  }
  return out;
}

/** Every link in the tree, depth-first. */
export function flattenMenu(entries: readonly (AdminMenuEntry | AdminMenuTop)[]): AdminMenuLink[] {
  return entries.flatMap((e) => (e.kind === "link" ? [e] : flattenMenu(e.children)));
}

/**
 * The link that owns a path: exact match, else the longest prefix match, so
 * /admin/marketing/coupons/123 highlights Coupons, not Marketing overview.
 */
export function activeHref(pathname: string, links: readonly AdminMenuLink[]): string | null {
  let best: string | null = null;
  for (const l of links) {
    const hit = l.href === "/admin" ? pathname === "/admin" : pathname === l.href || pathname.startsWith(l.href + "/");
    if (hit && (best === null || l.href.length > best.length)) best = l.href;
  }
  return best;
}

/** True when the group (or one of its sub-groups) contains the active link. */
export function groupContains(group: AdminMenuGroup, href: string | null): boolean {
  if (!href) return false;
  return group.children.some((c) => (c.kind === "link" ? c.href === href : groupContains(c, href)));
}

/** Labels from the top of the menu down to the link that owns `href`, for breadcrumbs and search. */
export function menuTrail(entries: readonly (AdminMenuEntry | AdminMenuTop)[], href: string | null): string[] {
  if (!href) return [];
  for (const e of entries) {
    if (e.kind === "link") {
      if (e.href === href) return [e.label];
    } else if (groupContains(e, href)) {
      return [e.label, ...menuTrail(e.children, href)];
    }
  }
  return [];
}
