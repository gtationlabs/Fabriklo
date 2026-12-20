"use client";

import { useOptimistic, useState, useTransition } from "react";
import type { ActionState } from "@/lib/admin/action-state";

type Role = { code: string; name: string };
type Perm = { code: string; description: string };

/** Permission × role grid. Each tick saves at once (owners only); others see it read-only. */
export function RoleGrid({ roles, groups, granted, editable, save }: {
  roles: Role[];
  groups: { area: string; perms: Perm[] }[];
  granted: string[];
  editable: boolean;
  save: (role: string, permission: string, granted: boolean) => Promise<ActionState>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(new Set(granted), (s: Set<string>, change: { key: string; on: boolean }) => {
    const next = new Set(s);
    if (change.on) next.add(change.key);
    else next.delete(change.key);
    return next;
  });
  const [state, setState] = useState<ActionState>({ ok: false, message: null });
  const [pending, start] = useTransition();
  const toggle = (role: string, perm: string, on: boolean) =>
    start(async () => {
      setOptimistic({ key: `${role}:${perm}`, on });
      setState(await save(role, perm, on));
    });

  return (
    <div>
      <p role={state.ok ? "status" : state.message ? "alert" : undefined} aria-live="polite" className={`mb-3 min-h-5 text-sm ${state.ok ? "text-success" : "text-danger"}`}>
        {pending ? "Saving…" : state.message}
      </p>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[900px] text-sm" data-testid="role-grid">
          <caption className="sr-only">Permissions by role</caption>
          <thead className="sticky top-0 bg-paper">
            <tr>
              <th scope="col" className="px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Permission</th>
              {roles.map((r) => (
                <th key={r.code} scope="col" className="px-2 py-3 text-center text-[11px] font-semibold text-charcoal">{r.name}</th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.area}>
              <tr className="bg-bronze-strong/5">
                <th scope="colgroup" colSpan={roles.length + 1} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-bronze-strong">{g.area}</th>
              </tr>
              {g.perms.map((p) => (
                <tr key={p.code} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    <span className="block font-medium text-espresso">{p.description || p.code}</span>
                    <span className="font-mono text-[11px] text-muted">{p.code}</span>
                  </th>
                  {roles.map((r) => {
                    const on = optimistic.has(`${r.code}:${p.code}`);
                    const locked = !editable || r.code === "super_admin";
                    return (
                      <td key={r.code} className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={locked || pending}
                          onChange={(e) => toggle(r.code, p.code, e.target.checked)}
                          aria-label={`${r.name}: ${p.description || p.code}`}
                          className="h-4 w-4 accent-bronze-strong"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
