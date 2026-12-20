/** Shared labels and rules for return / exchange requests (admin + shop). */
export const RETURN_WINDOW_DAYS = 7;

export const RETURN_REASONS = {
  too_small: "Too small",
  too_big: "Too big",
  not_as_pictured: "Not as pictured",
  damaged: "Damaged or faulty",
  wrong_item: "Wrong item sent",
  changed_mind: "Changed my mind",
  other: "Something else",
} as const;
export type ReturnReason = keyof typeof RETURN_REASONS;

export const RETURN_STATUSES = ["requested", "approved", "rejected", "received", "refunded", "exchanged", "closed"] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  requested: "Requested",
  approved: "Approved, send it back",
  rejected: "Not accepted",
  received: "Received by the shop",
  refunded: "Refunded",
  exchanged: "Exchanged",
  closed: "Closed",
};

/** Next steps staff may choose, mirroring public.admin_update_return. */
export function nextReturnStatuses(status: ReturnStatus, kind: "return" | "exchange"): ReturnStatus[] {
  switch (status) {
    case "requested": return ["approved", "rejected"];
    case "approved": return ["received", "rejected"];
    case "received": return kind === "return" ? ["refunded"] : ["exchanged"];
    case "refunded":
    case "exchanged":
    case "rejected": return ["closed"];
    default: return [];
  }
}

/** Is a delivered order still inside the return window? */
export function withinReturnWindow(deliveredAt: string | null, nowMs: number): boolean {
  if (!deliveredAt) return false;
  const t = Date.parse(deliveredAt);
  return Number.isFinite(t) && nowMs - t <= RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/** Friendly text for errors raised by the return functions. */
export function returnErrorMessage(err: { code?: string; message?: string } | null): string {
  const m = err?.message ?? "";
  if (err?.code === "23505") return "This order already has an open return request.";
  if (/window/.test(m)) return `The ${RETURN_WINDOW_DAYS}-day return window for this order has passed.`;
  if (/quantity/.test(m)) return "You picked more pieces than you can return.";
  if (/size you want/.test(m)) return "Pick the size you want for each exchanged piece.";
  if (/delivered/.test(m)) return "Only delivered orders can be returned.";
  if (/cannot move/.test(m)) return "That step isn't possible from the request's current status.";
  if (/refund/.test(m)) return m.charAt(0).toUpperCase() + m.slice(1) + ".";
  if (err?.code === "42501") return "You don't have permission to do that.";
  return "Something went wrong. Please try again.";
}
