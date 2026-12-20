/**
 * Per-browser admin appearance. Stored in a cookie (not the database) so each
 * person and device chooses their own, and so the server can render the right
 * sidebar width on the first paint without a flash.
 */
export const ADMIN_PREFS_COOKIE = "fabriklo_admin_prefs";

export type AdminPrefs = { sidebar: "full" | "icons"; text: "standard" | "large" };

export const DEFAULT_ADMIN_PREFS: AdminPrefs = { sidebar: "full", text: "standard" };

/** Accepts only the known values; anything else falls back to the default. */
export function parseAdminPrefs(raw: string | undefined | null): AdminPrefs {
  if (!raw) return DEFAULT_ADMIN_PREFS;
  let value: unknown;
  try {
    value = JSON.parse(decodeURIComponent(raw));
  } catch {
    return DEFAULT_ADMIN_PREFS;
  }
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    sidebar: v.sidebar === "icons" ? "icons" : "full",
    text: v.text === "large" ? "large" : "standard",
  };
}

export function serializeAdminPrefs(p: AdminPrefs): string {
  return encodeURIComponent(JSON.stringify({ sidebar: p.sidebar, text: p.text }));
}
