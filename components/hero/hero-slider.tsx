"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { HERO_SLIDER_TUNING, type HeroSlide, type HeroSliderEffect } from "@/lib/cms/hero-slides";
import "./hero-slider.css";

type Dir = 1 | -1;
type Frames = { out: Keyframe[]; in: Keyframe[]; outOrigin: string; inOrigin: string };

const EASE = "cubic-bezier(.65,0,.35,1)";

/** Keyframes for one 3D turn. Every frame keeps the same transform list so browsers interpolate it cleanly. */
function turnFrames(effect: HeroSliderEffect, dir: Dir, width: number): Frames {
  if (effect === "flip") {
    const z = -Math.round(width * 0.3);
    return {
      outOrigin: "50% 50%",
      inOrigin: "50% 50%",
      out: [
        { transform: "translateZ(0px) rotateY(0deg)", offset: 0 },
        { transform: `translateZ(${z}px) rotateY(${-dir * 90}deg)`, offset: 0.5 },
        { transform: `translateZ(${z}px) rotateY(${-dir * 90}deg)`, offset: 1 },
      ],
      in: [
        { transform: `translateZ(${z}px) rotateY(${dir * 90}deg)`, offset: 0 },
        { transform: `translateZ(${z}px) rotateY(${dir * 90}deg)`, offset: 0.5 },
        { transform: "translateZ(0px) rotateY(0deg)", offset: 1 },
      ],
    };
  }
  // Cube: the two pictures are neighbouring faces of a box that turns left or right.
  const z = -Math.round(width * 0.18);
  return {
    outOrigin: dir === 1 ? "100% 50%" : "0% 50%",
    inOrigin: dir === 1 ? "0% 50%" : "100% 50%",
    out: [
      { transform: "translateZ(0px) translateX(0%) rotateY(0deg)" },
      { transform: `translateZ(${z}px) translateX(${-dir * 50}%) rotateY(${-dir * 45}deg)` },
      { transform: `translateZ(0px) translateX(${-dir * 100}%) rotateY(${-dir * 90}deg)` },
    ],
    in: [
      { transform: `translateZ(0px) translateX(${dir * 100}%) rotateY(${dir * 90}deg)` },
      { transform: `translateZ(${z}px) translateX(${dir * 50}%) rotateY(${dir * 45}deg)` },
      { transform: "translateZ(0px) translateX(0%) rotateY(0deg)" },
    ],
  };
}

/**
 * Home hero: a full-width picture slider that turns between slides in 3D.
 * Image only (no overlaid title or text); each picture can link somewhere.
 *
 * - Plays on its own, with a pause button; pauses on hover, keyboard focus and when scrolled away.
 * - Arrows, dots, arrow keys and swipe all work.
 * - Reduced motion: a plain cross-fade and no autoplay.
 */
export function HeroSlider({
  slides,
  heading,
  effect = HERO_SLIDER_TUNING.effect,
}: {
  slides: HeroSlide[];
  /** Page title for screen readers (the slider itself shows no text). */
  heading: string;
  effect?: HeroSliderEffect;
}) {
  const root = useRef<HTMLElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const running = useRef<Animation[]>([]);
  const activeRef = useRef(0);
  const swipe = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [active, setActive] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [reduced, setReduced] = useState(false);
  const n = slides.length;
  const autoplay = n > 1 && !reduced;
  const paused = userPaused || hovered || focused || offscreen;

  const go = useCallback(
    (to: number, dirHint?: Dir) => {
      const el = root.current;
      const from = activeRef.current;
      if (!el || n < 2) return;
      const target = ((to % n) + n) % n;
      if (target === from) return;
      // A click during a turn finishes that turn at once, then starts the new one.
      running.current.forEach((a) => a.finish());
      const dir: Dir = dirHint ?? (target > from ? 1 : -1);
      const outEl = el.querySelector<HTMLElement>(`[data-slide="${from + 1}"]`);
      const inEl = el.querySelector<HTMLElement>(`[data-slide="${target + 1}"]`);
      activeRef.current = target;
      setActive(target);
      if (!outEl || !inEl) return;
      outEl.setAttribute("data-leaving", "");
      const shade = (s: HTMLElement) => s.querySelector<HTMLElement>("[data-shade]");
      const motionOff = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let anims: Animation[];
      if (motionOff || typeof outEl.animate !== "function") {
        anims = motionOff && typeof outEl.animate === "function"
          ? [outEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350 }), inEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350 })]
          : [];
      } else {
        const f = turnFrames(effect, dir, el.clientWidth);
        const opts: KeyframeAnimationOptions = { duration: HERO_SLIDER_TUNING.transitionMs, easing: EASE };
        outEl.style.transformOrigin = f.outOrigin;
        inEl.style.transformOrigin = f.inOrigin;
        anims = [outEl.animate(f.out, opts), inEl.animate(f.in, opts)];
        const so = shade(outEl);
        const si = shade(inEl);
        if (so) anims.push(so.animate([{ opacity: 0 }, { opacity: 0.6 }], opts));
        if (si) anims.push(si.animate([{ opacity: 0.6 }, { opacity: 0 }], opts));
      }
      running.current = anims;
      const done = () => {
        outEl.removeAttribute("data-leaving");
        outEl.style.transformOrigin = "";
        inEl.style.transformOrigin = "";
      };
      if (!anims.length) return done();
      Promise.all(anims.map((a) => a.finished)).then(done, done);
    },
    [effect, n],
  );

  // Reduced motion, offscreen pause, and loading every picture once the page is up.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setReduced(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    const io = new IntersectionObserver(([en]) => setOffscreen(en.intersectionRatio < 0.35), { threshold: [0, 0.35, 0.6] });
    io.observe(el);
    el.querySelectorAll<HTMLImageElement>("img[loading=lazy]").forEach((img) => (img.loading = "eager"));
    // Fit the slider to the screen below the sticky site header.
    const header = document.querySelector<HTMLElement>("header.sticky");
    const fit = () => el.style.setProperty("--hs-offset", `${header?.offsetHeight ?? 0}px`);
    fit();
    window.addEventListener("resize", fit);
    return () => {
      mq.removeEventListener("change", onMq);
      io.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  // Gentle tilt toward the pointer on desktop.
  useEffect(() => {
    const el = root.current;
    const t = tilt.current;
    const deg = HERO_SLIDER_TUNING.pointerTiltDeg;
    if (!el || !t || !deg || reduced || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        t.style.setProperty("--hs-ry", `${(x * deg).toFixed(2)}deg`);
        t.style.setProperty("--hs-rx", `${(-y * deg * 0.6).toFixed(2)}deg`);
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(raf);
      t.style.setProperty("--hs-ry", "0deg");
      t.style.setProperty("--hs-rx", "0deg");
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  if (!n) return null;

  const style = {
    "--hs-interval": `${HERO_SLIDER_TUNING.intervalMs}ms`,
    "--hs-kenburns": HERO_SLIDER_TUNING.kenBurnsScale,
  } as CSSProperties;

  return (
    <section
      ref={root}
      className="hero-slider"
      style={style}
      aria-roledescription="carousel"
      aria-label="Featured pictures"
      data-testid="hero-slider"
      data-effect={effect}
      data-active-slide={active + 1}
      data-paused={paused || !autoplay ? "" : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(e) => {
        // Only keyboard focus pauses; a mouse click on an arrow should not stop the show.
        if ((e.target as HTMLElement).matches(":focus-visible")) setFocused(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(active + 1, 1);
        else if (e.key === "ArrowLeft") go(active - 1, -1);
      }}
    >
      <h1 className="sr-only">{heading}</h1>

      <div
        className="hero-slider__viewport"
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
            s.moved = true;
            go(active + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
          }
        }}
        onClickCapture={(e) => {
          // A swipe that ends on a linked picture must not also open the link.
          if (swipe.current?.moved) e.preventDefault();
          swipe.current = null;
        }}
      >
        <div ref={tilt} className="hero-slider__tilt">
          {slides.map((s, k) => {
            const current = k === active;
            const img = (
              // eslint-disable-next-line @next/next/no-img-element -- banners come from our own bucket or /public, sized by the admin
              <img
                src={s.src}
                srcSet={s.srcSet}
                sizes="100vw"
                alt={s.alt}
                draggable={false}
                loading={k === 0 ? "eager" : "lazy"}
                fetchPriority={k === 0 ? "high" : undefined}
                className="hero-slider__img"
              />
            );
            return (
              <div
                key={s.id}
                data-slide={k + 1}
                data-current={current ? "" : undefined}
                role="group"
                aria-roledescription="slide"
                aria-label={`${k + 1} of ${n}`}
                aria-hidden={!current}
                inert={!current}
                className="hero-slider__slide"
              >
                {s.href ? (
                  <Link href={s.href} className="hero-slider__link">
                    {img}
                  </Link>
                ) : (
                  img
                )}
                <span data-shade className="hero-slider__shade" aria-hidden />
              </div>
            );
          })}
        </div>
      </div>

      {n > 1 ? (
        <div className="hero-slider__controls">
          <div className="hero-slider__count" aria-live={autoplay && !paused ? "off" : "polite"}>
            <span className="tabular-nums">{String(active + 1).padStart(2, "0")}</span>
            <span className="hero-slider__bar" aria-hidden>
              {autoplay ? (
                <span
                  key={active}
                  className="hero-slider__fill"
                  onAnimationEnd={() => go(activeRef.current + 1, 1)}
                />
              ) : null}
            </span>
            <span className="tabular-nums opacity-70">{String(n).padStart(2, "0")}</span>
          </div>

          <nav aria-label="Choose a slide" className="hero-slider__dots">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(k)}
                aria-label={`Show slide ${k + 1}`}
                aria-current={k === active ? "true" : undefined}
                className="hero-slider__dot"
              >
                <span />
              </button>
            ))}
          </nav>

          <div className="hero-slider__buttons">
            {autoplay ? (
              <button type="button" onClick={() => setUserPaused((p) => !p)} aria-label={userPaused ? "Play slideshow" : "Pause slideshow"} className="hero-slider__btn">
                {userPaused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
              </button>
            ) : null}
            <button type="button" onClick={() => go(active - 1, -1)} aria-label="Previous slide" className="hero-slider__btn">
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" onClick={() => go(active + 1, 1)} aria-label="Next slide" className="hero-slider__btn">
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
