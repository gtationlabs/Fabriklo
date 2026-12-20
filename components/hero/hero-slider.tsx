"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { HERO_SLIDER_TUNING, type HeroSlide } from "@/lib/cms/hero-slides";
import { SocialIcon, type SocialNetwork } from "@/components/shop/social-icons";
import "./hero-slider.css";

export type HeroSocialLink = { network: SocialNetwork; label: string; href: string };

/** Long thin arrow used on the outlined pill buttons. */
function LongArrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 48 12" width="48" height="12" fill="none" aria-hidden className={dir === "left" ? "-scale-x-100" : undefined}>
      <path d="M0 6h46" stroke="currentColor" strokeWidth="1.5" />
      <path d="M40 1.5 46.5 6 40 10.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Home hero: full-screen banner slider.
 *
 * Each banner is a photo with a frosted glass panel over its left quarter, a small
 * eyebrow line, a large title and an outlined "Shop now —" button. Outlined arrow
 * pills sit at both edges, dash indicators at the bottom centre, "Follow us" icons
 * bottom left and a vertical "Scroll" cue bottom right. The site header floats over it.
 *
 * - Plays on its own (the active dash fills up); pauses on hover, keyboard focus and when scrolled away.
 * - Arrows, dashes, arrow keys and swipe all work. Hidden banners are inert.
 * - Reduced motion: no autoplay, no zoom, instant changes.
 */
export function HeroSlider({ slides, heading, social = [] }: { slides: HeroSlide[]; heading: string; social?: HeroSocialLink[] }) {
  const root = useRef<HTMLElement>(null);
  const activeRef = useRef(0);
  const swipe = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [reduced, setReduced] = useState(false);
  const n = slides.length;
  const autoplay = n > 1 && !reduced;
  const paused = hovered || focused || offscreen;

  const go = useCallback(
    (to: number) => {
      if (n < 2) return;
      const target = ((to % n) + n) % n;
      if (target === activeRef.current) return;
      activeRef.current = target;
      setActive(target);
    },
    [n],
  );

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setReduced(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    const io = new IntersectionObserver(([en]) => setOffscreen(en.intersectionRatio < 0.35), { threshold: [0, 0.35, 0.6] });
    io.observe(el);
    // Load the other banners once the first one is up, so changes never show a blank.
    el.querySelectorAll<HTMLImageElement>("img[loading=lazy]").forEach((img) => (img.loading = "eager"));
    return () => {
      mq.removeEventListener("change", onMq);
      io.disconnect();
    };
  }, []);

  if (!n) return null;

  const style = {
    "--hs-interval": `${HERO_SLIDER_TUNING.intervalMs}ms`,
    "--hs-fade": `${HERO_SLIDER_TUNING.transitionMs}ms`,
    "--hs-kenburns": HERO_SLIDER_TUNING.kenBurnsScale,
  } as CSSProperties;
  const current = slides[active];

  return (
    <section
      ref={root}
      className="hero-banner"
      style={style}
      aria-roledescription="carousel"
      aria-label="Featured collections"
      data-testid="hero-slider"
      data-active-slide={active + 1}
      data-theme={current.theme}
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
        if (e.key === "ArrowRight") go(active + 1);
        else if (e.key === "ArrowLeft") go(active - 1);
      }}
      onPointerDown={(e) => {
        swipe.current = { x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
          s.moved = true;
          go(active + (dx < 0 ? 1 : -1));
        }
      }}
      onClickCapture={(e) => {
        // A swipe that ends on the button must not also open its link.
        if (swipe.current?.moved) e.preventDefault();
        swipe.current = null;
      }}
    >
      <h1 className="sr-only">{heading}</h1>

      <div className="hero-banner__slides">
        {slides.map((s, k) => {
          const isCurrent = k === active;
          return (
            <div
              key={s.id}
              data-slide={k + 1}
              data-current={isCurrent ? "" : undefined}
              data-theme={s.theme}
              role="group"
              aria-roledescription="slide"
              aria-label={`${k + 1} of ${n}`}
              aria-hidden={!isCurrent}
              inert={!isCurrent}
              className="hero-banner__slide"
            >
              <div className="hero-banner__media">
                {/* eslint-disable-next-line @next/next/no-img-element -- banners come from our own bucket or /public, sized by the admin */}
                <img
                  src={s.src}
                  srcSet={s.srcSet}
                  sizes="100vw"
                  alt={s.alt}
                  draggable={false}
                  loading={k === 0 ? "eager" : "lazy"}
                  fetchPriority={k === 0 ? "high" : undefined}
                  className="hero-banner__img"
                  style={s.focus ? ({ "--hb-focus": s.focus, "--hb-focus-m": s.focusMobile ?? s.focus } as CSSProperties) : undefined}
                />
              </div>
              {/* Frosted glass over the left quarter of the photo. */}
              <div className="hero-banner__glass" aria-hidden />
              <div className="hero-banner__content">
                {s.eyebrow ? <p className="hero-banner__eyebrow">{s.eyebrow}</p> : null}
                <h2 className="hero-banner__title">{s.title}</h2>
                {s.subtitle ? <p className="hero-banner__subtitle">{s.subtitle}</p> : null}
                {s.href ? (
                  <Link href={s.href} className="hero-banner__cta" draggable={false}>
                    <span>{s.cta}</span>
                    <span className="hero-banner__cta-dash" aria-hidden />
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {n > 1 ? (
        <>
          <button type="button" onClick={() => go(active - 1)} aria-label="Previous slide" className="hero-banner__arrow hero-banner__arrow--prev">
            <LongArrow dir="left" />
          </button>
          <button type="button" onClick={() => go(active + 1)} aria-label="Next slide" className="hero-banner__arrow hero-banner__arrow--next">
            <LongArrow dir="right" />
          </button>

          <nav aria-label="Choose a slide" className="hero-banner__dashes">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(k)}
                aria-label={`Show slide ${k + 1}: ${s.title}`}
                aria-current={k === active ? "true" : undefined}
                className="hero-banner__dash"
              >
                <span className="hero-banner__dash-track">
                  {k === active && autoplay ? (
                    <span key={active} className="hero-banner__dash-fill" onAnimationEnd={() => go(activeRef.current + 1)} />
                  ) : null}
                </span>
              </button>
            ))}
          </nav>
        </>
      ) : null}

      {social.length ? (
        <div className="hero-banner__follow" data-testid="hero-follow">
          <span>Follow us</span>
          <ul>
            {social.map((l) => (
              <li key={l.network}>
                <a href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label}>
                  <SocialIcon network={l.network} width={17} height={17} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <a
        href="#main"
        className="hero-banner__scroll"
        onClick={(e) => {
          const el = root.current;
          if (!el) return;
          e.preventDefault();
          const header = document.querySelector<HTMLElement>("[data-site-header]");
          const top = el.getBoundingClientRect().bottom + window.scrollY - (header?.offsetHeight ?? 0);
          window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
        }}
      >
        <span>Scroll</span>
        <span className="hero-banner__scroll-line" aria-hidden />
      </a>
    </section>
  );
}
