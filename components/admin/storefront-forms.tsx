"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Heart, Plus, Trash2 } from "lucide-react";
import { saveCardConfig, saveFooterConfig, saveHeaderConfig, saveHomeConfig } from "@/app/admin/(console)/storefront/actions";
import { idleState } from "@/lib/admin/action-state";
import {
  CARD_RATIOS, HOME_SECTION_LABELS, type CardConfig, type FooterConfig, type HeaderConfig, type HomeConfig,
} from "@/lib/cms/storefront-config";
import { FormMessage } from "./form-bits";
import { TextArea, TextField, Toggle, labelCls } from "./ui";

const panel = "rounded-xl border border-line bg-white";
const panelHead = "border-b border-line px-5 py-4";
const saveBtn = "rounded-lg bg-bronze-strong px-4 py-2 text-sm font-medium text-white hover:bg-bronze-deep disabled:opacity-60";
const iconBtn = "grid size-8 place-items-center rounded-md border border-line text-charcoal hover:bg-mist disabled:opacity-40";

function SaveRow({ pending, label, state }: { pending: boolean; label: string; state: { ok: boolean; message: string | null } }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" disabled={pending} className={saveBtn}>{pending ? "Saving..." : label}</button>
      <FormMessage state={state} />
    </div>
  );
}

type Saver = (prev: { ok: boolean; message: string | null }, fd: FormData) => Promise<{ ok: boolean; message: string | null }>;

/**
 * Submits without React's automatic form reset, so the fields keep showing
 * what was just saved (the reset would put back the values from page load).
 */
function useSave(action: Saver) {
  const [state, run, pending] = useActionState(action, idleState);
  const [, startTransition] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return { state, pending, onSubmit };
}

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

// ------------------------------------------------------------------ header
export function HeaderForm({ config }: { config: HeaderConfig }) {
  const { state, pending, onSubmit } = useSave(saveHeaderConfig);
  const [links, setLinks] = useState(() => config.links.map((l, i) => ({ ...l, key: i })));
  const [nextKey, setNextKey] = useState(config.links.length);
  return (
    <form onSubmit={onSubmit} aria-label="Header" className="space-y-6">
      <section className={panel}>
        <div className={panelHead}>
          <h2 className="font-semibold text-espresso">Menu links</h2>
          <p className="text-xs text-muted">Shown left of the logo on computers and in the menu on phones. Up to 8 links, each a page on this site such as /men or /category/panjabi.</p>
        </div>
        <div className="space-y-3 p-5">
          <ol className="space-y-2" data-testid="header-links">
            {links.map((l, i) => (
              <li key={l.key} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <TextField label={`Link ${i + 1} name`} name="link_label" defaultValue={l.label} maxLength={30} required />
                <TextField label={`Link ${i + 1} page`} name="link_href" defaultValue={l.href} maxLength={200} pattern="/.*" required />
                <div className="flex gap-1 pb-0.5">
                  <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setLinks((x) => move(x, i, i - 1))} aria-label={`Move link ${i + 1} up`}><ArrowUp className="size-4" aria-hidden /></button>
                  <button type="button" className={iconBtn} disabled={i === links.length - 1} onClick={() => setLinks((x) => move(x, i, i + 1))} aria-label={`Move link ${i + 1} down`}><ArrowDown className="size-4" aria-hidden /></button>
                  <button type="button" className={iconBtn} disabled={links.length === 1} onClick={() => setLinks((x) => x.filter((_, j) => j !== i))} aria-label={`Remove link ${i + 1}`}><Trash2 className="size-4" aria-hidden /></button>
                </div>
              </li>
            ))}
          </ol>
          <button
            type="button"
            disabled={links.length >= 8}
            onClick={() => { setLinks((x) => [...x, { label: "", href: "/", key: nextKey }]); setNextKey((k) => k + 1); }}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-espresso hover:bg-mist disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden /> Add a link
          </button>
        </div>
      </section>
      <section className={panel}>
        <div className={panelHead}>
          <h2 className="font-semibold text-espresso">Buttons and search</h2>
          <p className="text-xs text-muted">The solid orange button at the right of the header.</p>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Toggle label="Show the header button" name="outlets_show" defaultChecked={config.outlets.show} />
          <Toggle label="Show the search icon" name="show_search" defaultChecked={config.show_search} />
          <TextField label="Button text" name="outlets_label" defaultValue={config.outlets.label} maxLength={20} required />
          <TextField label="Button page" name="outlets_href" defaultValue={config.outlets.href} maxLength={200} pattern="/.*" required hint="For example /stores" />
        </div>
      </section>
      <SaveRow pending={pending} label="Save header" state={state} />
    </form>
  );
}

// ------------------------------------------------------------------ home
export function HomeSectionsForm({ config }: { config: HomeConfig }) {
  const { state, pending, onSubmit } = useSave(saveHomeConfig);
  const [sections, setSections] = useState(config.sections);
  return (
    <form onSubmit={onSubmit} aria-label="Home page" className="space-y-6">
      <section className={panel}>
        <div className={panelHead}>
          <h2 className="font-semibold text-espresso">Sections</h2>
          <p className="text-xs text-muted">The banner slider always comes first. Move the rest up or down, or hide the ones you don&apos;t want.</p>
        </div>
        <ol className="divide-y divide-line" data-testid="home-sections">
          <li className="flex items-center gap-3 px-5 py-3 text-sm text-muted">
            <span className="grid size-7 place-items-center rounded-full bg-mist text-xs font-semibold">1</span>
            <span className="flex-1"><span className="font-medium text-espresso">Banner slider</span> · edit it under Home slider</span>
          </li>
          {sections.map((s, i) => {
            const meta = HOME_SECTION_LABELS[s.id];
            return (
              <li key={s.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 ${s.visible ? "" : "bg-paper"}`}>
                <input type="hidden" name="section_id" value={s.id} />
                <span className="grid size-7 place-items-center rounded-full bg-bronze-strong/10 text-xs font-semibold text-bronze-strong">{i + 2}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-medium ${s.visible ? "text-espresso" : "text-muted line-through"}`}>{meta.label}</span>
                  <span className="block text-xs text-muted">{meta.hint}</span>
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-mist">
                  <input
                    type="checkbox"
                    name={`visible_${s.id}`}
                    checked={s.visible}
                    onChange={(e) => setSections((x) => x.map((y) => (y.id === s.id ? { ...y, visible: e.target.checked } : y)))}
                    className="sr-only"
                  />
                  {s.visible ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                  {s.visible ? "Shown" : "Hidden"}
                  <span className="sr-only"> {meta.label}</span>
                </label>
                <div className="flex gap-1">
                  <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setSections((x) => move(x, i, i - 1))} aria-label={`Move ${meta.label} up`}><ArrowUp className="size-4" aria-hidden /></button>
                  <button type="button" className={iconBtn} disabled={i === sections.length - 1} onClick={() => setSections((x) => move(x, i, i + 1))} aria-label={`Move ${meta.label} down`}><ArrowDown className="size-4" aria-hidden /></button>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      <section className={panel}>
        <div className={panelHead}><h2 className="font-semibold text-espresso">Section titles</h2></div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <TextField label="Featured title" name="featured_title" defaultValue={config.featured_title} maxLength={40} required />
          <TextField label="New arrivals title" name="new_title" defaultValue={config.new_title} maxLength={40} required />
        </div>
      </section>
      <SaveRow pending={pending} label="Save home page" state={state} />
    </form>
  );
}

// ------------------------------------------------------------------ product cards
const CARD_SWITCHES = [
  ["style_code", "Style code", "The short code next to the name, e.g. FK-PJ-104."],
  ["sale_badge", "Sale badge", "A red Sale tag on the picture when there is a compare-at price."],
  ["discount", "% OFF", "The percentage saved next to the price."],
  ["colours", "Colours", "“3 colors” under the name, which opens the swatches."],
  ["quick_add", "Quick add bag", "The bag button in the corner of the picture."],
  ["wishlist", "Wishlist heart", "The heart that saves the piece for later."],
] as const;

const RATIO_LABELS: Record<(typeof CARD_RATIOS)[number], string> = { "4/5": "Portrait (4:5)", "3/4": "Tall (3:4)", "1/1": "Square (1:1)" };

export function CardOptionsForm({ config }: { config: CardConfig }) {
  const { state, pending, onSubmit } = useSave(saveCardConfig);
  const [c, setC] = useState(config);
  return (
    <form onSubmit={onSubmit} aria-label="Product cards" className="grid items-start gap-6 xl:grid-cols-[1fr_280px]">
      <div className="space-y-6">
        <section className={panel}>
          <div className={panelHead}>
            <h2 className="font-semibold text-espresso">What each card shows</h2>
            <p className="text-xs text-muted">Applies to every product card in the shop: home page, listings, search, wishlist and You May Also Like.</p>
          </div>
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {CARD_SWITCHES.map(([name, label, hint]) => (
              <label key={name} className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-paper px-4 py-3">
                <span>
                  <span className="block text-sm font-medium text-espresso">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
                <input type="checkbox" name={name} checked={c[name]} onChange={(e) => setC((x) => ({ ...x, [name]: e.target.checked }))} className="peer sr-only" />
                <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-sand transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-bronze-strong peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-espresso/40" />
              </label>
            ))}
          </div>
        </section>
        <section className={panel}>
          <div className={panelHead}><h2 className="font-semibold text-espresso">Picture shape</h2></div>
          <fieldset className="flex flex-wrap gap-3 p-5">
            <legend className="sr-only">Picture shape</legend>
            {CARD_RATIOS.map((r) => (
              <label key={r} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${c.ratio === r ? "border-bronze-strong bg-bronze-strong/5 font-medium text-bronze-strong" : "border-line text-charcoal"}`}>
                <input type="radio" name="ratio" value={r} checked={c.ratio === r} onChange={() => setC((x) => ({ ...x, ratio: r }))} className="accent-[var(--color-bronze-strong)]" />
                {RATIO_LABELS[r]}
              </label>
            ))}
          </fieldset>
        </section>
        <SaveRow pending={pending} label="Save product cards" state={state} />
      </div>
      <aside aria-label="Card preview" className={`${panel} p-4`}>
        <p className={labelCls}>Preview</p>
        <div className="mt-3 font-catalog text-ink">
          <div className="relative overflow-hidden rounded-[3px] bg-sand" style={{ aspectRatio: c.ratio.replace("/", " / ") }}>
            {c.sale_badge ? <span className="absolute left-3 top-3 rounded-[3px] bg-danger px-2.5 py-0.5 text-[11px] font-medium text-white">Sale</span> : null}
            {c.wishlist ? <span className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white shadow-sm"><Heart className="size-[18px]" aria-hidden /></span> : null}
            {c.quick_add ? <span className="absolute bottom-3 left-3 grid size-9 place-items-center rounded-[4px] bg-white text-xs shadow-sm">+</span> : null}
          </div>
          <div className="mt-3 flex items-start justify-between gap-2 text-[14px]">
            <span>Linen Panjabi</span>
            {c.style_code ? <span className="pt-0.5 text-[11px] text-neutral-600">FK-PJ-104</span> : null}
          </div>
          {c.colours ? <p className="mt-1 text-[12px] text-neutral-600">3 colors</p> : null}
          <p className="mt-2 text-[14px] font-semibold">
            BDT 2,390 <s className="text-[13px] font-normal text-neutral-600">BDT 2,990</s>
            {c.discount ? <span className="ml-1 text-[13px] font-normal text-danger">20% OFF</span> : null}
          </p>
        </div>
      </aside>
    </form>
  );
}

// ------------------------------------------------------------------ footer
export function FooterForm({ config, storeName }: { config: FooterConfig; storeName: string }) {
  const { state, pending, onSubmit } = useSave(saveFooterConfig);
  return (
    <form onSubmit={onSubmit} aria-label="Footer" className="space-y-6">
      <section className={panel}>
        <div className={panelHead}>
          <h2 className="font-semibold text-espresso">Footer text</h2>
          <p className="text-xs text-muted">Plain text only. Leave a field empty to use the built-in wording.</p>
        </div>
        <div className="space-y-4 p-5">
          <TextArea label="About the shop" name="about" defaultValue={config.about} maxLength={300} rows={3} hint="Under the logo. Built-in: your tagline, then “Prices in BDT, cash on delivery across Bangladesh.”" />
          <TextField label="Bottom line" name="bottom_note" defaultValue={config.bottom_note} maxLength={160} hint={`Right of “© ${storeName}”. Empty hides it.`} />
        </div>
      </section>
      <section className={panel}>
        <div className={panelHead}><h2 className="font-semibold text-espresso">Blocks</h2></div>
        <div className="grid gap-3 p-5 md:grid-cols-2">
          <Toggle label="Newsletter sign-up" name="show_newsletter" defaultChecked={config.show_newsletter} />
          <Toggle label="Phone, email and address" name="show_contact" defaultChecked={config.show_contact} hint="From Settings → Store details." />
        </div>
      </section>
      <SaveRow pending={pending} label="Save footer" state={state} />
    </form>
  );
}

