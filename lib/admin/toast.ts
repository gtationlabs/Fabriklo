/**
 * Tiny toast store for the admin (no dependency). Forms call `toast()` after a
 * save; <AdminToaster> renders the queue. The inline form message stays the
 * accessible source of truth, so toasts are visual confirmation only.
 */
export type Toast = { id: number; tone: "success" | "error"; title: string };

let items: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: Toast[] = [];

function emit() {
  for (const l of listeners) l();
}

export function toast(tone: Toast["tone"], title: string, ttlMs = 3200) {
  const id = nextId++;
  items = [...items.slice(-3), { id, tone, title }];
  emit();
  setTimeout(() => dismissToast(id), ttlMs);
}

export function dismissToast(id: number) {
  const next = items.filter((t) => t.id !== id);
  if (next.length === items.length) return;
  items = next;
  emit();
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getToasts = () => items;
export const getServerToasts = () => EMPTY;
