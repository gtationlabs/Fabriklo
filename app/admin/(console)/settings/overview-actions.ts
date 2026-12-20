"use server";

import { checkConnections, type ConnectionCheck } from "@/lib/admin/connections";
import { connectionEnv, loadConnections } from "@/lib/admin/connections-server";
import { getStaffState } from "@/lib/auth/staff";

export type CheckAllState = { checkedAt: string | null; results: ConnectionCheck[]; error?: string };

/** Read-only: validates saved keys. Sends nothing to customers or providers. */
export async function checkAllConnections(): Promise<CheckAllState> {
  const s = await getStaffState();
  if (s.kind !== "ok") return { checkedAt: null, results: [], error: "Your session has expired. Sign in again." };
  const list = await loadConnections();
  return { checkedAt: new Date().toISOString(), results: checkConnections(connectionEnv(), list) };
}
