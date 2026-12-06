"use client";

import "./colour-drop.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GarmentArt } from "@/components/shop/garment-art";
import { colourHref, type ColourDropCopy, type ColourWay } from "@/lib/catalog/colour-drop";
import { ColourDetails } from "./colour-details";
import { ColourSplit } from "./colour-split";
import { ColourStage } from "./colour-stage";
import { DropPrice } from "./parts";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "Colour index": every colourway as a big type row. Hovering (or, on touch
 * screens, scrolling a row to the middle) wipes the row up in its colour and
 * brings its garment forward.
 */
function ColourIndex({ ways, active, brand, copy }: { ways: ColourWay[]; active: number; brand: string; copy: ColourDropCopy }) {
  const list = useRef<HTMLOListElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [centred, setCentred] = useState<number | null>(null);

  useEffect(() => {
    const el = list.current;
    if (!el || !window.matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCentred(Number((e.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    el.querySelectorAll("[data-index]").forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, []);

  const hot = hovered ?? centred ?? active;

  return (
    <div className="bg-paper font-catalog text-espresso" data-testid="colour-index">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className="text-[11px] text-muted">{copy.indexEyebrow}</p>
            <h3 className="mt-1 text-2xl font-medium tracking-tight sm:text-3xl">{copy.indexHeading}</h3>
          </div>
          <Link href="/shop" className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs font-medium transition-colors hover:bg-espresso hover:text-paper">
            Shop all
            <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>
        <ol ref={list} onMouseLeave={() => setHovered(null)}>
          {ways.map((w, i) => {
            const on = hot === i;
            return (
              <li key={w.key} data-index={i} className="border-b border-line">
                <Link
                  href={colourHref(w)}
                  data-hot={on}
                  onMouseEnter={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                  className="cd-row relative flex items-center gap-4 overflow-clip px-3 py-5 sm:px-6 md:py-7"
                  style={{ ["--row-stage" as string]: w.stage, color: on ? w.ink : undefined, transition: "color 400ms" }}
                >
                  <span className="relative w-6 self-start pt-2 text-[11px] tabular-nums opacity-60">{pad(i + 1)}</span>
                  <span className="relative min-w-0 flex-1">
                    <span className={`block text-[clamp(2rem,6.4vw,5.5rem)] font-medium leading-[0.95] tracking-[-0.03em] transition-opacity duration-400 ${on ? "" : "opacity-45"}`}>{w.colour}</span>
                    <span className="mt-2 flex flex-wrap items-baseline gap-x-3 text-xs sm:text-sm">
                      <span className={on ? "" : "text-muted"}>{w.title}</span>
                      <DropPrice way={w} className="font-medium" />
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className="cd-row-art relative aspect-[200/244] h-20 shrink-0 sm:h-28 md:h-36"
                    style={{ opacity: on ? 1 : 0.45, filter: on ? "none" : "saturate(0.35)", transform: on ? "translateX(0) rotate(-4deg) scale(1.08)" : "translateX(12%)" }}
                  >
                    <GarmentArt kind={w.kind} hex={w.hex} side="front" brand={brand} quilted={w.quilted} className="h-full w-full drop-shadow-[0_14px_14px_rgba(0,0,0,0.2)]" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/**
 * The colour drop: one garment, several colourways from the catalogue, shown
 * four ways in a row — the flooding colour stage, the "every detail" scroll,
 * the draggable colour split and the colour index. The chosen colour carries
 * from the stage into the detail scroll and the index.
 */
export function ColourDrop({ ways, brand, copy }: { ways: ColourWay[]; brand: string; copy: ColourDropCopy }) {
  const [active, setActive] = useState(0);
  if (ways.length < 2) return null;
  const way = ways[active]!;
  return (
    <section id="colour-drop" aria-labelledby="colour-drop-heading" className="relative">
      <ColourStage ways={ways} active={active} onActive={setActive} brand={brand} copy={copy} />
      <ColourDetails way={way} brand={brand} copy={copy} />
      <ColourSplit ways={ways} brand={brand} />
      <ColourIndex ways={ways} active={active} brand={brand} copy={copy} />
    </section>
  );
}
