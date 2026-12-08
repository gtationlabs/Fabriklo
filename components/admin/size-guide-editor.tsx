"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import { idleState, type ActionState } from "@/lib/admin/action-state";
import { fieldCls, labelCls } from "./ui";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
export type SizeGuideDraft = {
  name: string;
  category_id: string;
  unit: "in" | "cm";
  columns: string[];
  rows: { size: string; values: string[] }[];
  note: string;
  is_active: boolean;
};

export const EMPTY_GUIDE: SizeGuideDraft = {
  name: "",
  category_id: "",
  unit: "in",
  columns: ["Chest", "Length", "Sleeve"],
  rows: ["S", "M", "L", "XL"].map((size) => ({ size, values: ["", "", ""] })),
  note: "Measurements are of the garment, laid flat.",
  is_active: true,
};

const btn = "rounded-md border border-line px-2 py-1 text-xs text-charcoal hover:bg-paper disabled:opacity-40";

/** Size guide form with an editable measurement grid (columns × sizes). */
export function SizeGuideEditor({ action, initial, categories, label, submitLabel }: { action: Action; initial: SizeGuideDraft; categories: { id: string; name: string }[]; label: string; submitLabel: string }) {
  const [state, run, pending] = useActionState(action, idleState);
  const [, startTransition] = useTransition();
  const [columns, setColumns] = useState(initial.columns);
  const [rows, setRows] = useState(initial.rows);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("table", JSON.stringify({ columns: columns.map((c) => c.trim()), rows: rows.map((r) => ({ size: r.size.trim(), values: r.values.map((v) => v.trim()) })) }));
    startTransition(() => run(fd));
  };
  const setColumn = (i: number, v: string) => setColumns((cs) => cs.map((c, j) => (j === i ? v : c)));
  const addColumn = () => {
    setColumns((cs) => [...cs, ""]);
    setRows((rs) => rs.map((r) => ({ ...r, values: [...r.values, ""] })));
  };
  const removeColumn = (i: number) => {
    setColumns((cs) => cs.filter((_, j) => j !== i));
    setRows((rs) => rs.map((r) => ({ ...r, values: r.values.filter((_, j) => j !== i) })));
  };
  const setCell = (ri: number, ci: number, v: string) => setRows((rs) => rs.map((r, j) => (j === ri ? { ...r, values: r.values.map((x, k) => (k === ci ? v : x)) } : r)));
  const setSize = (ri: number, v: string) => setRows((rs) => rs.map((r, j) => (j === ri ? { ...r, size: v } : r)));
  const addRow = () => setRows((rs) => [...rs, { size: "", values: columns.map(() => "") }]);
  const removeRow = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i));
  const moveRow = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const next = [...rs];
      const [r] = next.splice(i, 1);
      next.splice(i + d, 0, r!);
      return next;
    });

  return (
    <form onSubmit={onSubmit} aria-label={label} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className={labelCls}>Guide name</span>
          <input name="name" defaultValue={initial.name} required maxLength={80} className={fieldCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Category</span>
          <select name="category_id" defaultValue={initial.category_id} className={fieldCls}>
            <option value="">Not linked yet</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className={labelCls}>Unit</legend>
          <div className="mt-2 flex gap-4 text-sm">
            <label className="flex items-center gap-1.5"><input type="radio" name="unit" value="in" defaultChecked={initial.unit === "in"} className="accent-bronze-strong" /> Inches</label>
            <label className="flex items-center gap-1.5"><input type="radio" name="unit" value="cm" defaultChecked={initial.unit === "cm"} className="accent-bronze-strong" /> Centimetres</label>
          </div>
        </fieldset>
        <label className="flex items-center gap-2 self-end text-sm">
          <input type="checkbox" name="is_active" defaultChecked={initial.is_active} className="accent-bronze-strong" /> Show in the shop
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[480px] text-sm" aria-label="Measurements">
          <thead>
            <tr className="bg-paper">
              <th scope="col" className="px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Size</th>
              {columns.map((c, i) => (
                <th key={i} scope="col" className="px-2 py-2">
                  <div className="flex items-center gap-1">
                    <input aria-label={`Measurement ${i + 1} name`} value={c} onChange={(e) => setColumn(i, e.target.value)} maxLength={24} className="w-full rounded border border-line px-2 py-1 text-xs font-semibold" />
                    <button type="button" className={btn} onClick={() => removeColumn(i)} disabled={columns.length <= 1} aria-label={`Remove measurement ${c || i + 1}`}>×</button>
                  </div>
                </th>
              ))}
              <th scope="col" className="px-2 py-2 text-right">
                <button type="button" className={btn} onClick={addColumn} disabled={columns.length >= 8}>Add measurement</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri} className="border-t border-line">
                <th scope="row" className="px-2 py-1.5">
                  <input aria-label={`Size ${ri + 1}`} value={r.size} onChange={(e) => setSize(ri, e.target.value)} maxLength={12} className="w-20 rounded border border-line px-2 py-1 text-xs font-semibold" />
                </th>
                {r.values.map((v, ci) => (
                  <td key={ci} className="px-2 py-1.5">
                    <input aria-label={`${r.size || `Size ${ri + 1}`} ${columns[ci] || `measurement ${ci + 1}`}`} value={v} onChange={(e) => setCell(ri, ci, e.target.value)} maxLength={16} className="w-full rounded border border-line px-2 py-1 text-xs" />
                  </td>
                ))}
                <td className="whitespace-nowrap px-2 py-1.5 text-right">
                  <button type="button" className={btn} onClick={() => moveRow(ri, -1)} disabled={ri === 0} aria-label={`Move ${r.size || "size"} up`}>↑</button>{" "}
                  <button type="button" className={btn} onClick={() => moveRow(ri, 1)} disabled={ri === rows.length - 1} aria-label={`Move ${r.size || "size"} down`}>↓</button>{" "}
                  <button type="button" className={btn} onClick={() => removeRow(ri)} disabled={rows.length <= 1} aria-label={`Remove size ${r.size || ri + 1}`}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-line p-2">
          <button type="button" className={btn} onClick={addRow} disabled={rows.length >= 20}>Add a size</button>
        </div>
      </div>

      <label className="block">
        <span className={labelCls}>Note under the table</span>
        <textarea name="note" defaultValue={initial.note} maxLength={500} rows={2} className={fieldCls} />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-bronze-strong px-4 py-2 text-sm font-medium text-cream hover:bg-bronze-deep disabled:opacity-60">
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.message ? (
          <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-success" : "text-danger"}`}>{state.message}</p>
        ) : null}
      </div>
    </form>
  );
}
