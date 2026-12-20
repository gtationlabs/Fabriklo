"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { colourHref, type ColourDropCopy, type ColourWay } from "@/lib/catalog/colour-drop";
import { DropGarment, DropPrice, Swatch } from "./parts";

type Layer = { id: number; stage: string; fx: string; fy: string };

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The stage: one garment in front of its colour name, which loops sideways in
 * giant type. Picking a swatch floods the whole stage with the new colour from
 * that swatch outwards, swaps the garment and the name, and the neighbouring
 * colours peek in from the edges. "Turn it around" shows the back.
 */
export function ColourStage({
  ways,
  active,
  onActive,
  brand,
  copy,
}: {
  ways: ColourWay[];
  active: number;
  onActive: (i: number) => void;
  brand: string;
  copy: ColourDropCopy;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const swipe = useRef<number | null>(null);
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, stage: ways[active]!.stage, fx: "50%", fy: "50%" }]);
  const [side, setSide] = useState<"front" | "back">("front");
  const n = ways.length;
  const way = ways[active]!;
  const prev = ways[(active - 1 + n) % n]!;
  const next = ways[(active + 1) % n]!;

  const pick = (i: number, from?: HTMLElement | null) => {
    const target = ((i % n) + n) % n;
    if (target === active) return;
    const box = stageRef.current?.getBoundingClientRect();
    const r = from?.getBoundingClientRect();
    const fx = box && r ? `${((r.left + r.width / 2 - box.left) / box.width) * 100}%` : "50%";
    const fy = box && r ? `${((r.top + r.height / 2 - box.top) / box.height) * 100}%` : "55%";
    setLayers((ls) => [...ls.slice(-2), { id: nextId.current++, stage: ways[target]!.stage, fx, fy }]);
    setSide("front");
    onActive(target);
  };

  const settle = (id: number) => setLayers((ls) => ls.slice(ls.findIndex((l) => l.id === id)));

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") pick(active + 1);
    else if (e.key === "ArrowLeft") pick(active - 1);
    else return;
    e.preventDefault();
  };
  const onDown = (e: PointerEvent) => {
    swipe.current = e.pointerType === "mouse" ? null : e.clientX;
  };
  const onUp = (e: PointerEvent) => {
    if (swipe.current === null) return;
    const dx = e.clientX - swipe.current;
    swipe.current = null;
    if (Math.abs(dx) > 50) pick(active + (dx < 0 ? 1 : -1));
  };

  const name = `${way.colour} · `;

  return (
    <div
      ref={stageRef}
      data-testid="colour-stage"
      data-colour={way.colour}
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerUp={onUp}
      className="relative h-[100svh] max-h-[900px] min-h-[640px] touch-pan-y overflow-clip font-catalog"
      style={{ color: way.ink, transition: "color 600ms" }}
    >
      {layers.map((l, i) => (
        <div
          key={l.id}
          aria-hidden
          className={i === 0 ? "absolute inset-0" : "cd-flood"}
          style={{ background: `radial-gradient(120% 90% at 50% 45%, color-mix(in srgb, ${l.stage} 86%, white) 0%, ${l.stage} 60%)`, ["--fx" as string]: l.fx, ["--fy" as string]: l.fy }}
          onAnimationEnd={() => settle(l.id)}
        />
      ))}

      {/* Giant colour name, looping. Re-keyed so each new colour rises in. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[20%] overflow-hidden sm:top-[27%]">
        <div key={way.key} className="cd-marquee-in">
          <div className="cd-marquee">
            {Array.from({ length: 2 }, (_, k) => (
              <span key={k} className="flex shrink-0 items-center whitespace-nowrap text-[clamp(5.5rem,19vw,17rem)] font-semibold leading-[0.9] tracking-[-0.04em]">
                {Array.from({ length: 4 }, (_, j) => (
                  <span key={j} className="flex items-center">
                    {way.colour}
                    <span className="mx-[0.25em] inline-block h-[0.14em] w-[0.14em] rounded-full bg-current opacity-80" />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {name}
        {way.title}, {active + 1} of {n}
      </span>

      {/* Neighbouring colours peeking in from the edges. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={(e) => pick(active - 1, e.currentTarget)}
        className="cd-peek absolute left-0 top-[46%] hidden aspect-[200/244] w-[16%] max-w-[230px] -translate-x-[46%] -translate-y-1/2 -rotate-[14deg] opacity-95 hover:-translate-x-[38%] sm:block"
      >
        <DropGarment key={prev.key} way={prev} brand={brand} className="h-full w-full" />
      </button>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={(e) => pick(active + 1, e.currentTarget)}
        className="cd-peek absolute right-0 top-[46%] hidden aspect-[200/244] w-[16%] max-w-[230px] translate-x-[46%] -translate-y-1/2 rotate-[14deg] opacity-95 hover:translate-x-[38%] sm:block"
      >
        <DropGarment key={next.key} way={next} brand={brand} className="h-full w-full" />
      </button>

      {/* The garment. */}
      <div className="absolute left-1/2 top-[45%] aspect-[200/244] h-[46%] -translate-x-1/2 -translate-y-1/2 sm:top-[47%] sm:h-[60%]">
        <div key={way.key} className="cd-garment-in h-full w-full">
          <DropGarment way={way} brand={brand} side={side} className="h-full w-full" />
        </div>
        <div aria-hidden className="absolute -bottom-[4%] left-1/2 h-[6%] w-[70%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-xl" />
      </div>

      {/* Header. */}
      <div className="absolute inset-x-5 top-20 flex items-start justify-between gap-4 sm:inset-x-8 sm:top-16">
        <div>
          <p className="text-sm font-semibold">{copy.eyebrow}</p>
          <h2 id="colour-drop-heading" className="mt-0.5 text-xs opacity-75">
            {copy.heading}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
          aria-pressed={side === "back"}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors hover:bg-white/10"
          style={{ borderColor: `${way.ink}55` }}
        >
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M2.5 8a5.5 5.5 0 0 1 9.6-3.6M13.5 8a5.5 5.5 0 0 1-9.6 3.6" strokeLinecap="round" />
            <path d="M12.5 1.8v2.8H9.7M3.5 14.2v-2.8h2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {side === "front" ? "Turn it around" : "Show the front"}
        </button>
      </div>

      {/* Footer: name and price, then the swatches. */}
      <div className="absolute inset-x-5 bottom-6 flex flex-col-reverse gap-5 sm:inset-x-8 sm:bottom-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-center sm:text-left">
          <p className="text-[11px] opacity-75">
            {pad(active + 1)} <span className="mx-1">·</span> {way.subtitle}
          </p>
          <p className="mt-1 text-2xl font-medium tracking-tight sm:text-3xl">
            {way.colour} {way.title}
          </p>
          <div className="mt-1 flex items-center justify-center gap-4 text-sm sm:justify-start">
            <DropPrice way={way} />
            <Link href={colourHref(way)} className="text-xs font-medium underline underline-offset-4 opacity-90 hover:opacity-100">
              Shop this colour
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={(e) => pick(active - 1, e.currentTarget)}
            aria-label="Previous colour"
            className="grid h-8 w-8 place-items-center rounded-full border transition-colors hover:bg-white/10"
            style={{ borderColor: `${way.ink}55` }}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div role="group" aria-label="Colours" className="flex items-center gap-1">
            {ways.map((w, i) => (
              <Swatch key={w.key} way={w} active={i === active} ink={way.ink} onPick={(el) => pick(i, el)} />
            ))}
          </div>
          <button
            type="button"
            onClick={(e) => pick(active + 1, e.currentTarget)}
            aria-label="Next colour"
            className="grid h-8 w-8 place-items-center rounded-full border transition-colors hover:bg-white/10"
            style={{ borderColor: `${way.ink}55` }}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="m6 3 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="ml-1 text-[11px] tabular-nums opacity-75" data-testid="colour-counter">
            {pad(active + 1)} / {pad(n)}
          </span>
        </div>
      </div>
    </div>
  );
}
