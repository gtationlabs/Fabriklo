"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { checkAllConnections, type CheckAllState } from "@/app/admin/(console)/settings/overview-actions";
import type { Connection } from "@/lib/admin/connections";

const initial: CheckAllState = { checkedAt: null, results: [] };

export function ConnectionBadges({ c }: { c: Pick<Connection, "state" | "test"> }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {c.state === "connected" && c.test ? <span className="rounded-full border border-bronze/50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-bronze-hot">TEST</span> : null}
      {c.state === "connected"
        ? <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">Connected</span>
        : <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">Not connected</span>}
    </span>
  );
}

/** Overview card: one tile per service and a read-only "Check all connections". */
export function ConnectionsGrid({ connections, summary }: { connections: Connection[]; summary: { total: number; connected: number; live: number } }) {
  const [state, run, pending] = useActionState(checkAllConnections, initial);
  const result = new Map(state.results.map((r) => [r.id, r]));
  return (
    <section aria-labelledby="connections-title" className="rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-5 py-4">
        <div>
          <h2 id="connections-title" className="font-semibold text-espresso">Connections</h2>
          <p className="text-xs text-muted" data-testid="connections-summary">{summary.connected} of {summary.total} connected · {summary.live} live</p>
        </div>
        <Link href="/admin/marketing/integrations" className="text-sm font-medium text-bronze-strong hover:underline">All integrations</Link>
      </div>
      <div className="p-5">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="connections-grid">
          {connections.map((c) => {
            const r = result.get(c.id);
            return (
              <li key={c.id}>
                <Link href={c.href} className="flex h-full flex-col justify-center gap-1 rounded-lg border border-line px-4 py-3 hover:border-bronze-strong/50 hover:bg-paper">
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 text-sm font-medium text-espresso">{c.label}</span>
                    <ConnectionBadges c={c} />
                  </span>
                  {r ? (
                    <span className={`flex items-center gap-1 text-xs ${r.ok ? "text-success" : "text-danger"}`}>
                      {r.ok ? <CheckCircle2 className="size-3.5" aria-hidden /> : <XCircle className="size-3.5" aria-hidden />} {r.message}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center">
          <form action={run}>
            <button type="submit" disabled={pending} className="whitespace-nowrap rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-espresso hover:bg-mist disabled:opacity-60">
              {pending ? "Checking..." : "Check all connections"}
            </button>
          </form>
          <p className="text-xs text-muted" role="status">
            {state.error ?? (state.checkedAt
              ? `Checked ${state.results.length} services just now: ${state.results.filter((r) => r.ok).length} passed.`
              : "A read-only check of every service that has keys saved. Nothing is sent to customers. Services in TEST use a sandbox or practice mode until their live keys are set.")}
          </p>
        </div>
      </div>
    </section>
  );
}

export function SettingsLinkCard({ href, title, description }: { href: string; title: string; description: string }) {
  return (
    <Link href={href} className="group flex h-full flex-col rounded-xl border border-line bg-white p-4 hover:border-bronze-strong/50">
      <span className="flex items-center justify-between gap-2 text-sm font-semibold text-espresso">
        {title} <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
      <span className="mt-1 text-xs text-muted">{description}</span>
    </Link>
  );
}
