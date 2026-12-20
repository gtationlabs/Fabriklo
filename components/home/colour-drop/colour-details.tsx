"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import { GARMENT_DETAILS, type ColourDropCopy, type ColourWay } from "@/lib/catalog/colour-drop";
import { DropGarment } from "./parts";

const pad = (n: number) => String(n).padStart(2, "0");

// Timeline layout (in timeline seconds): an intro hold, then per detail a move and a hold, then back out.
const INTRO = 0.8;
const MOVE = 1;
const HOLD = 0.6;

function stepAt(t: number, count: number) {
  if (t < INTRO + MOVE / 2) return 0;
  return Math.min(count, Math.floor((t - INTRO - MOVE / 2) / (MOVE + HOLD)) + 1);
}

/**
 * "Every detail": the stage pins while you scroll, and the garment zooms in on
 * four close-ups in turn, each with a giant outlined number behind it and a
 * caption. Without motion (reduced motion, or before the script runs) it is a
 * plain garment with the four details listed beside it.
 */
export function ColourDetails({ way, brand, copy }: { way: ColourWay; brand: string; copy: ColourDropCopy }) {
  const wrap = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [animated, setAnimated] = useState(false);
  const [step, setStep] = useState(0);
  const details = GARMENT_DETAILS[way.kind];
  const count = details.length;

  // Motion allowed? The tall scroll track only exists then.
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      setAnimated(true);
      return () => {
        setAnimated(false);
        setStep(0);
      };
    });
    return () => mm.revert();
  }, []);

  // Build the scrubbed zoom once the track has its height, then let every
  // trigger on the page (the reviews deck below pins too) re-measure.
  useEffect(() => {
    const el = wrap.current;
    const target = art.current;
    const fill = bar.current;
    if (!animated || !el || !target) return;
    gsap.registerPlugin(ScrollTrigger);
    const tl = gsap.timeline({ defaults: { ease: "power2.inOut", duration: MOVE } });
    tl.set(target, { scale: 1, xPercent: 0, yPercent: 0 }).to({}, { duration: INTRO });
    for (const d of details) {
      tl.to(target, { scale: d.scale, xPercent: ((100 - d.x) / 200) * 100 * d.scale, yPercent: ((122 - d.y) / 244) * 100 * d.scale });
      tl.to({}, { duration: HOLD });
    }
    tl.to(target, { scale: 1, xPercent: 0, yPercent: 0 });
    tl.eventCallback("onUpdate", () => setStep(stepAt(tl.time(), count)));

    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.6,
      animation: tl,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        if (fill) fill.style.transform = `scaleY(${self.progress})`;
      },
    });
    ScrollTrigger.refresh();
    return () => {
      st.kill();
      tl.kill();
      gsap.set(target, { clearProps: "transform" });
      if (fill) fill.style.transform = "scaleY(0)";
    };
  }, [animated, details, count]);

  const current = step > 0 ? details[step - 1] : null;

  return (
    <div ref={wrap} data-testid="colour-details" data-step={step} className={`relative font-catalog ${animated ? "h-[520svh]" : ""}`} style={{ color: way.ink }}>
      <div className={`${animated ? "sticky top-0 h-[100svh]" : "min-h-[640px] py-16"} overflow-clip`} style={{ background: `radial-gradient(110% 80% at 60% 45%, color-mix(in srgb, ${way.stage} 85%, white) 0%, ${way.stage} 65%)`, transition: "background 600ms" }}>
        {/* Giant outlined number behind the garment. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          {[0, ...details.map((_, i) => i + 1)].map((k) => (
            <span
              key={k}
              className="absolute text-[clamp(14rem,42vw,40rem)] font-semibold leading-none tracking-[-0.06em] transition-[opacity,transform] duration-700"
              style={{
                color: "transparent",
                WebkitTextStroke: `1.5px ${way.ink}`,
                opacity: animated && step === k ? 0.32 : 0,
                transform: `translateY(${step === k ? 0 : step > k ? -8 : 8}%)`,
              }}
            >
              {k === 0 ? "" : pad(k)}
            </span>
          ))}
        </div>

        <div className={`relative mx-auto h-full max-w-7xl px-5 sm:px-8 ${animated ? "" : "grid items-center gap-10 md:grid-cols-2"}`}>
          {/* The garment (zoomed by the timeline). */}
          <div className={animated ? "absolute left-1/2 top-[44%] aspect-[200/244] h-[58%] -translate-x-1/2 -translate-y-1/2 md:left-[58%] md:h-[70%]" : "mx-auto aspect-[200/244] w-full max-w-sm"}>
            <div ref={art} className="h-full w-full will-change-transform">
              <DropGarment way={way} brand={brand} className="h-full w-full" />
            </div>
          </div>

          {/* Intro, then one caption per close-up. */}
          {animated ? (
            <>
              <div className="absolute bottom-10 left-5 max-w-sm transition-opacity duration-500 sm:left-8 md:bottom-16" style={{ opacity: step === 0 ? 1 : 0 }} aria-hidden={step !== 0}>
                <p className="text-[11px] opacity-75">{copy.detailsEyebrow}</p>
                <h3 className="mt-2 text-4xl font-medium leading-[1.02] tracking-tight md:text-5xl">{copy.detailsHeading}</h3>
                <p className="mt-3 text-xs leading-relaxed opacity-80">{copy.detailsBody}</p>
                <p className="mt-4 flex items-center gap-1.5 text-[11px] opacity-75">
                  <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                    <path d="M8 2v12M3.5 9.5 8 14l4.5-4.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Scroll
                </p>
              </div>
              <div className="absolute bottom-10 left-5 max-w-xs sm:left-8 md:bottom-16" aria-live="polite">
                {current ? (
                  <div key={step} className="cd-marquee-in">
                    <p className="text-[11px] tabular-nums opacity-75">
                      {pad(step)} / {pad(count)}
                    </p>
                    <h3 className="mt-1 text-2xl font-medium tracking-tight md:text-3xl">{current.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed opacity-80">{current.body}</p>
                  </div>
                ) : null}
              </div>
              {/* Scroll progress along the right edge. */}
              <span aria-hidden className="absolute bottom-[12%] right-5 top-[12%] w-px sm:right-8" style={{ background: `${way.ink}33` }}>
                <span ref={bar} className="absolute inset-0 origin-top" style={{ background: way.ink, transform: "scaleY(0)" }} />
              </span>
            </>
          ) : (
            <div className="md:order-first">
              <p className="text-[11px] opacity-75">{copy.detailsEyebrow}</p>
              <h3 className="mt-2 text-4xl font-medium leading-[1.02] tracking-tight">{copy.detailsHeading}</h3>
              <p className="mt-3 max-w-sm text-sm opacity-80">{copy.detailsBody}</p>
              <ol className="mt-8 grid gap-5">
                {details.map((d, i) => (
                  <li key={d.title}>
                    <p className="text-[11px] tabular-nums opacity-75">
                      {pad(i + 1)} / {pad(count)}
                    </p>
                    <p className="text-lg font-medium">{d.title}</p>
                    <p className="text-sm opacity-80">{d.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
