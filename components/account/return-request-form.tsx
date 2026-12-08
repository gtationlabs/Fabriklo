"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import { RETURN_REASONS, RETURN_WINDOW_DAYS } from "@/lib/returns/returns";

type State = { ok: boolean; message: string | null };
type Line = { id: string; title: string; size: string; color: string; quantity: number; returnable: number; sizes: string[] };

const field = "mt-1 w-full rounded-[4px] border border-neutral-300 bg-white px-3 py-2 text-[14px] focus:border-ink focus:outline-none";
const label = "block text-[12px] font-medium uppercase tracking-[0.08em] text-neutral-700";

/** Return / size-exchange request for a delivered order. */
export function ReturnRequestForm({ action, lines }: { action: (prev: State, fd: FormData) => Promise<State>; lines: Line[] }) {
  const [state, run, pending] = useActionState(action, { ok: false, message: null });
  const [, startTransition] = useTransition();
  const [kind, setKind] = useState<"return" | "exchange">("exchange");
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  if (state.ok) {
    return <p role="status" className="rounded-[4px] border border-bronze-strong/30 bg-bronze-strong/5 p-4 text-[14px] text-ink">{state.message}</p>;
  }
  return (
    <form onSubmit={onSubmit} aria-label="Return or exchange" className="space-y-5">
      <p className="text-[13px] text-neutral-700">
        You can return or swap sizes within {RETURN_WINDOW_DAYS} days of delivery. Pieces must be unworn, with tags on.
      </p>
      <fieldset>
        <legend className={label}>What would you like?</legend>
        <div className="mt-2 flex flex-wrap gap-3 text-[14px]">
          {(["exchange", "return"] as const).map((k) => (
            <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 ${kind === k ? "border-ink bg-ink text-white" : "border-neutral-300"}`}>
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {k === "exchange" ? "Swap for another size" : "Return for a refund"}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className={label}>Pieces</legend>
        {lines.map((l) => (
          <div key={l.id} className="flex flex-wrap items-end gap-3 rounded-[4px] border border-neutral-200 bg-white p-3 text-[14px]">
            <label className="flex min-w-[200px] flex-1 items-center gap-2">
              <input type="checkbox" name="item" value={l.id} disabled={l.returnable < 1} className="accent-bronze-strong" />
              <span>
                {l.title} <span className="text-neutral-600">· {l.color} · {l.size}</span>
                {l.returnable < 1 ? <span className="block text-[12px] text-neutral-600">Already in a return request</span> : null}
              </span>
            </label>
            {l.returnable > 1 ? (
              <label className="text-[12px]">
                Quantity
                <select name={`qty:${l.id}`} defaultValue={1} className={field} aria-label={`Quantity of ${l.title}`}>
                  {Array.from({ length: l.returnable }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
            ) : (
              <input type="hidden" name={`qty:${l.id}`} value={1} />
            )}
            {kind === "exchange" ? (
              <label className="text-[12px]">
                New size
                <select name={`size:${l.id}`} defaultValue="" className={field} aria-label={`New size for ${l.title}`}>
                  <option value="">Choose</option>
                  {l.sizes.filter((s) => s !== l.size).map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
            ) : null}
          </div>
        ))}
      </fieldset>
      <label className="block">
        <span className={label}>Reason</span>
        <select name="reason" required defaultValue="" className={field}>
          <option value="" disabled>Choose a reason</option>
          {Object.entries(RETURN_REASONS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </label>
      <label className="block">
        <span className={label}>Anything else? (optional)</span>
        <textarea name="note" maxLength={500} rows={3} className={field} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-[4px] bg-bronze-strong px-5 py-2.5 text-[14px] font-medium text-white hover:bg-bronze-deep disabled:opacity-60">
          {pending ? "Sending…" : "Send request"}
        </button>
        {state.message ? <p role="alert" className="text-[13px] text-danger">{state.message}</p> : null}
      </div>
    </form>
  );
}
