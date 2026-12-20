"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import { saveAppearance } from "@/app/admin/(console)/settings/appearance/actions";
import { idleState } from "@/lib/admin/action-state";
import type { AdminPrefs } from "@/lib/admin/prefs";
import { FormMessage } from "./form-bits";

function Choice({ name, value, checked, onPick, title, hint, children }: { name: string; value: string; checked: boolean; onPick: () => void; title: string; hint: string; children: React.ReactNode }) {
  return (
    <label className={`block cursor-pointer rounded-xl border bg-white p-4 transition-colors ${checked ? "border-2 border-bronze-strong" : "border-line hover:border-bronze-strong/50"}`}>
      <div className="mb-3 h-20 overflow-hidden rounded-lg border border-line bg-paper" aria-hidden>{children}</div>
      <span className="flex items-start gap-2">
        <input type="radio" name={name} value={value} checked={checked} onChange={onPick} className="mt-1 accent-[var(--color-bronze-strong)]" />
        <span>
          <span className="block text-sm font-medium text-espresso">{title}</span>
          <span className="block text-xs text-muted">{hint}</span>
        </span>
      </span>
    </label>
  );
}

export function AppearanceForm({ prefs }: { prefs: AdminPrefs }) {
  const [state, run, pending] = useActionState(saveAppearance, idleState);
  const [, startTransition] = useTransition();
  // Submit without React's automatic form reset so the chosen options stay selected.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  const [sidebar, setSidebar] = useState(prefs.sidebar);
  const [text, setText] = useState(prefs.text);
  return (
    <form onSubmit={onSubmit} className="space-y-6 rounded-xl border border-line bg-white p-5">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-espresso">Sidebar</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Choice name="sidebar" value="full" checked={sidebar === "full"} onPick={() => setSidebar("full")} title="Full" hint="Icons and names. Best on most screens.">
            <div className="flex h-full">
              <div className="w-2/5 space-y-1.5 border-r border-line p-2">
                <div className="h-1.5 rounded bg-sand" /><div className="h-1.5 rounded bg-sand" /><div className="h-1.5 rounded bg-bronze-strong" /><div className="h-1.5 rounded bg-sand" />
              </div>
            </div>
          </Choice>
          <Choice name="sidebar" value="icons" checked={sidebar === "icons"} onPick={() => setSidebar("icons")} title="Icons only" hint="A narrow sidebar that leaves more room for tables. Names show on hover.">
            <div className="flex h-full">
              <div className="flex w-8 flex-col items-center gap-1.5 border-r border-line py-2">
                <span className="size-1.5 rounded-full bg-sand" /><span className="size-1.5 rounded-full bg-sand" /><span className="size-1.5 rounded-full bg-bronze-strong" /><span className="size-1.5 rounded-full bg-sand" />
              </div>
            </div>
          </Choice>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-espresso">Text size</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Choice name="text" value="standard" checked={text === "standard"} onPick={() => setText("standard")} title="Standard" hint="The usual size.">
            <p className="p-3 text-sm text-charcoal">Order FBK-100245 · ৳3,550</p>
          </Choice>
          <Choice name="text" value="large" checked={text === "large"} onPick={() => setText("large")} title="Larger" hint="Everything in the dashboard a little bigger, easier to read.">
            <p className="p-3 text-base text-charcoal">Order FBK-100245 · ৳3,550</p>
          </Choice>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="rounded-lg bg-bronze-strong px-4 py-2 text-sm font-medium text-white hover:bg-bronze-deep disabled:opacity-60">
          {pending ? "Saving..." : "Save appearance"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
