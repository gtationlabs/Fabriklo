"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ColourWay } from "@/lib/catalog/colour-drop";
import { AddToBag, DropGarment, DropPrice, Swatch } from "./parts";

// How far the dividing line leans: its top sits this many % right of its bottom.
const LEAN = 8;

function Half({ way, ways, chosen, onPick, brand, align }: { way: ColourWay; ways: ColourWay[]; chosen: number; onPick: (i: number) => void; brand: string; align: "left" | "right" }) {
  return (
    <div className="absolute inset-0" style={{ background: `radial-gradient(110% 80% at 50% 40%, color-mix(in srgb, ${way.stage} 85%, white) 0%, ${way.stage} 65%)`, color: way.ink }}>
      <p aria-hidden className={`pointer-events-none absolute inset-x-0 top-[14%] whitespace-nowrap text-[clamp(4.5rem,15vw,13rem)] font-semibold leading-none tracking-[-0.04em] ${align === "left" ? "text-left" : "text-right"}`}>
        {align === "left" ? `${way.colour} ·` : way.colour}
      </p>
      <div className="absolute left-1/2 top-[42%] aspect-[200/244] h-[52%] -translate-x-1/2 -translate-y-1/2 sm:h-[62%]">
        <DropGarment key={way.key} way={way} brand={brand} className="cd-garment-in h-full w-full" />
      </div>
      <div className={`absolute bottom-5 w-[44%] max-w-[260px] sm:bottom-8 ${align === "left" ? "left-4 sm:left-8" : "right-4 text-right sm:right-8"}`}>
        <div role="group" aria-label={`Colour for the ${align} side`} className={`flex flex-wrap gap-0.5 ${align === "right" ? "justify-end" : ""}`}>
          {ways.map((w, i) => (
            <Swatch key={w.key} way={w} active={i === chosen} ink={way.ink} size="sm" onPick={() => onPick(i)} />
          ))}
        </div>
        <p className="mt-2 text-base font-medium leading-tight sm:text-xl">
          {way.colour} <span className="hidden sm:inline">{way.title}</span>
        </p>
        <DropPrice way={way} className="mt-0.5 text-xs sm:text-sm" />
        <AddToBag way={way} ink={way.ink} stage={way.stage} compact />
      </div>
    </div>
  );
}

/**
 * "Colour split": two colourways of the stage laid on top of each other, cut
 * by a leaning line you drag sideways (or move with the arrow keys). Each half
 * has its own swatches, size and Add to bag.
 */
export function ColourSplit({ ways, brand }: { ways: ColourWay[]; brand: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(Math.min(1, ways.length - 1));
  const [at, setAt] = useState(50);
  const [touched, setTouched] = useState(false);
  const dragging = useRef(false);

  const moveTo = (clientX: number, clientY: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    // Account for the lean so the line follows the pointer at its height.
    const lean = LEAN * (0.5 - (clientY - r.top) / r.height);
    setAt(Math.max(6, Math.min(94, ((clientX - r.left) / r.width) * 100 - lean)));
  };
  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    dragging.current = true;
    setTouched(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (dragging.current) moveTo(e.clientX, e.clientY);
  };
  const onUp = () => {
    dragging.current = false;
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 4;
    if (e.key === "ArrowLeft") setAt((v) => Math.max(6, v - step));
    else if (e.key === "ArrowRight") setAt((v) => Math.min(94, v + step));
    else if (e.key === "Home") setAt(6);
    else if (e.key === "End") setAt(94);
    else return;
    setTouched(true);
    e.preventDefault();
  };

  const a = ways[left]!;
  const b = ways[right]!;
  const top = at + LEAN / 2;
  const bottom = at - LEAN / 2;

  return (
    <div ref={box} data-testid="colour-split" className="relative h-[100svh] max-h-[860px] min-h-[620px] select-none overflow-clip font-catalog">
      <Half way={b} ways={ways} chosen={right} onPick={setRight} brand={brand} align="right" />
      <div className="absolute inset-0" style={{ clipPath: `polygon(0 0, ${top}% 0, ${bottom}% 100%, 0 100%)` }}>
        <Half way={a} ways={ways} chosen={left} onPick={setLeft} brand={brand} align="left" />
      </div>

      <p className="pointer-events-none absolute inset-x-0 top-20 text-center text-[11px] font-medium sm:top-16" style={{ color: a.ink }}>
        <span className="rounded-full bg-black/15 px-3 py-1 backdrop-blur-sm">Drag the line to compare colours</span>
      </p>

      {/* The line and its handle. */}
      <div className={`pointer-events-none absolute inset-0 ${touched ? "" : "cd-split-hint"}`}>
        <svg aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
          <line x1={top} y1="0" x2={bottom} y2="100" stroke="white" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        <button
          type="button"
          role="slider"
          aria-label="Colour split position"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(at)}
          aria-valuetext={`${a.colour} ${Math.round(at)}%, ${b.colour} ${Math.round(100 - at)}%`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
          className="pointer-events-auto absolute top-[30%] grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full bg-white text-espresso shadow-[0_8px_24px_rgba(0,0,0,0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          style={{ left: `${at + LEAN * 0.2}%` }}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M7.5 5 3 10l4.5 5M12.5 5 17 10l-4.5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
