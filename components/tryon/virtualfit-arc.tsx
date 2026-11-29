"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import {
  ARC_XS_DESKTOP,
  ARC_XS_PHONE,
  VIRTUALFIT_CARD_COUNT,
  VIRTUALFIT_IMAGES,
  VIRTUALFIT_ITEMS,
  VIRTUALFIT_SIZES,
  VIRTUALFIT_TABS,
  cardPose,
  mod,
  targetForCard,
} from "@/lib/tryon/virtualfit";
import "./virtualfit.css";

const ITEMS = VIRTUALFIT_ITEMS;
const N = VIRTUALFIT_CARD_COUNT;
const SCAN_MS = 950;
const SCAN_EASE = "cubic-bezier(.65,0,.35,1)";
const ROLL_EASE = "cubic-bezier(.2,.8,.2,1)";

const price = (p: number) => `$${p}`;
const garmentPos = (g: readonly [number, number]) => `${g[0]}% ${g[1]}%`;

/**
 * VirtualFit: a visionOS-style try-on hero. Glass garment cards sit on a 3D
 * arc around a model; when the arc settles, a scan line reveals the model in
 * that garment. The per-frame work is imperative (refs + rAF), so React never
 * re-renders after mount.
 */
export function VirtualFitArc({
  photoHref = "/account/try-on",
}: {
  photoHref?: string;
}) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
    const $$ = <T extends Element>(sel: string) =>
      Array.from(root.querySelectorAll<T>(sel));

    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phoneMq = window.matchMedia("(max-width: 767px)");
    let reduced = reduceMq.matches;

    const room = $<HTMLElement>(".room");
    const ghost = $<HTMLElement>(".ghost");
    const letters = $$<HTMLElement>(".ghost span");
    const stage = $<HTMLElement>(".stage");
    const cards = $$<HTMLElement>(".card");
    const mCur = $<HTMLElement>("#mCur");
    const mNext = $<HTMLElement>("#mNext");
    const grid = $<HTMLElement>(".model .grid");
    const scan = $<HTMLElement>(".model .scan");
    const cur = $<HTMLElement>(".cur");
    const tabs = $$<HTMLButtonElement>(".tabs button");
    const pill = $<HTMLElement>(".tabs .pill");
    const buyName = $<HTMLElement>(".buy .nm");
    const buyPrice = $<HTMLElement>(".buy .pr");
    const colLabel = $<HTMLElement>(".buy .col .lbl");
    const thumb = $<HTMLElement>(".buy .th i");
    const dots = $<HTMLElement>(".buy .dots");
    const sizes = $$<HTMLButtonElement>(".buy .sizes button");
    const live = $<HTMLElement>(".vf-live");

    /* Fit the section to the screen below the sticky site header. */
    const header = document.querySelector<HTMLElement>(
      "body > header, header.sticky",
    );
    const fitHeight = () =>
      root.style.setProperty("--vf-offset", `${header?.offsetHeight ?? 0}px`);
    fitHeight();

    let W = root.clientWidth;
    let H = root.clientHeight;
    let xs: number[] = [];
    const measure = () => {
      fitHeight();
      W = root.clientWidth;
      H = root.clientHeight;
      xs = (phoneMq.matches ? ARC_XS_PHONE : ARC_XS_DESKTOP).map((v) => v * W);
      movePill(false);
    };

    /* ---------- tabs ---------- */
    let activeTab = 0;
    function movePill(animate: boolean) {
      const b = tabs[activeTab];
      if (!animate) pill.style.transition = "none";
      pill.style.transform = `translateX(${b.offsetLeft}px)`;
      pill.style.width = `${b.offsetWidth}px`;
      pill.style.top = `${b.offsetTop}px`;
      pill.style.height = `${b.offsetHeight}px`;
      if (!animate) {
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    }

    /* ---------- arc state ---------- */
    let pos = 0;
    let target = 0;
    let intro = reduced ? 1 : 0;
    // The intro and first scan wait until the section is on screen; frames pause while it is off screen.
    let started = false;
    let onScreen = false;
    let sx = 0;
    let sy = 0;
    let psx = 0;
    let psy = 0;
    let shown = -1;
    let dragging = false;
    const seeds = cards.map((_, i) => i * 1.37 + 0.6);

    /* ---------- buy card ---------- */
    function roll(el: HTMLElement, text: string) {
      const spans = Array.from(el.children) as HTMLElement[];
      const old = spans[spans.length - 1];
      spans.slice(0, -1).forEach((s) => s.remove());
      if (old && old.textContent === text) return;
      const next = document.createElement("span");
      next.textContent = text;
      if (reduced || !old) {
        el.replaceChildren(next);
        return;
      }
      el.appendChild(next);
      const opts: KeyframeAnimationOptions = {
        duration: 620,
        easing: ROLL_EASE,
        fill: "forwards",
      };
      old.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-110%)" }],
        opts,
      );
      next
        .animate(
          [{ transform: "translateY(110%)" }, { transform: "translateY(0)" }],
          opts,
        )
        .finished.then(
          () => {
            if (old.parentNode) old.remove();
          },
          () => {},
        );
    }

    function setColours(idx: number) {
      dots.replaceChildren();
      ITEMS[idx].c.forEach(([name, hex], k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.style.background = hex;
        b.setAttribute("aria-label", `Colour ${name}`);
        b.setAttribute("aria-pressed", k === 0 ? "true" : "false");
        if (k === 0) b.className = "on";
        b.addEventListener("click", () => {
          dots.querySelectorAll("button").forEach((d) => {
            d.classList.toggle("on", d === b);
            d.setAttribute("aria-pressed", d === b ? "true" : "false");
          });
          roll(colLabel, `Color · ${name}`);
        });
        dots.appendChild(b);
      });
      roll(colLabel, `Color · ${ITEMS[idx].c[0][0]}`);
    }

    function updateBuy(idx: number) {
      const it = ITEMS[idx];
      roll(buyName, it.n);
      roll(buyPrice, price(it.p));
      thumb.style.backgroundPosition = garmentPos(it.g);
      if (!reduced) {
        thumb.animate(
          [{ transform: "translateY(70%) scale(.8)" }, { transform: "none" }],
          { duration: 650, easing: ROLL_EASE },
        );
      }
      setColours(idx);
      live.textContent = `Trying on ${it.n}, ${price(it.p)}`;
    }

    /* ---------- try-on scan ---------- */
    let running: Animation[] = [];
    function finishScan(idx: number) {
      mCur.style.backgroundPositionX = `${ITEMS[idx].m}%`;
      mCur.style.visibility = "visible";
      running.forEach((a) => a.cancel());
      running = [];
    }
    function tryOn(idx: number) {
      shown = idx;
      updateBuy(idx);
      running.forEach((a) => a.cancel());
      running = [];
      mNext.style.backgroundPositionX = `${ITEMS[idx].m}%`;
      if (reduced) {
        finishScan(idx);
        return;
      }
      const clip = mNext.animate(
        [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }],
        { duration: SCAN_MS, easing: SCAN_EASE, fill: "forwards" },
      );
      const gridA = grid.animate(
        [
          { clipPath: "inset(0 0 100% 0)", offset: 0 },
          { clipPath: "inset(0 0 0 0)", offset: 0.5 },
          { clipPath: "inset(100% 0 0 0)", offset: 1 },
        ],
        { duration: 1092, easing: SCAN_EASE, fill: "forwards" },
      );
      const scanA = scan.animate(
        [
          { top: "0%", transform: "scaleX(.2)", opacity: 0, offset: 0 },
          { top: "6%", transform: "scaleX(1)", opacity: 1, offset: 0.08 },
          { top: "94%", transform: "scaleX(1)", opacity: 1, offset: 0.92 },
          { top: "100%", transform: "scaleX(.2)", opacity: 0, offset: 1 },
        ],
        { duration: SCAN_MS, easing: SCAN_EASE, fill: "forwards" },
      );
      const settle = mNext.animate(
        [{ transform: "scale(1.012)" }, { transform: "scale(1)" }],
        { duration: 1250, easing: "ease-out", fill: "forwards" },
      );
      running = [clip, gridA, scanA, settle];
      clip.finished.then(
        () => {
          if (running[0] === clip) finishScan(idx);
        },
        () => {},
      );
    }

    /* ---------- frame loop ---------- */
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!onScreen) return;
      const t = (now - t0) / 1000;
      if (!dragging) pos = reduced ? target : pos + (target - pos) * 0.11;
      if (started) intro = reduced ? 1 : Math.min(1, intro + 0.012);
      const ie = 1 - Math.pow(1 - intro, 3);
      sx += (psx - sx) * 0.06;
      sy += (psy - sy) * 0.06;

      for (let i = 0; i < N; i++) {
        const wave = reduced ? 0 : Math.sin(t * 1.1 + seeds[i]) * H * 0.006;
        const p = cardPose({ i, pos, count: N, xs, H, ie, wave, sx });
        const el = cards[i];
        if (p.opacity < 0.01) {
          el.style.visibility = "hidden";
          continue;
        }
        el.style.visibility = "visible";
        el.style.opacity = p.opacity.toFixed(3);
        el.style.zIndex = String(p.zIndex);
        el.style.filter = p.blur > 0 ? `blur(${p.blur.toFixed(2)}px)` : "";
        el.style.transform = `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) perspective(1300px) translateZ(${p.z.toFixed(1)}px) rotateY(${p.ry.toFixed(2)}deg) rotateX(${(-sy * 6).toFixed(2)}deg) scale(${(p.s * (0.6 + 0.4 * ie)).toFixed(4)})`;
      }

      room.style.transform = `translate3d(${(-sx * 22).toFixed(2)}px, ${(-sy * 14).toFixed(2)}px, 0) scale(${(1.08 - 0.03 * ie).toFixed(4)})`;
      ghost.style.transform = `translate(calc(-50% - ${(sx * 40).toFixed(2)}px), ${(-sy * 16).toFixed(2)}px)`;
      letters.forEach((l, i) => {
        l.style.transform = `translateY(${((1 - ie) * (60 + 30 * i)).toFixed(2)}px)`;
      });

      if (started && !dragging && Math.abs(target - pos) < 0.02) {
        const idx = mod(Math.round(target), ITEMS.length);
        if (idx !== shown) tryOn(idx);
      }

      // Custom cursor follows with pos += (target − pos) × .22.
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      cur.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    };

    /* ---------- cursor ---------- */
    let cx = -100;
    let cy = -100;
    let tx = -100;
    let ty = -100;
    const setCursorMode = (el: Element | null) => {
      cur.classList.remove("try", "drag", "btn");
      if (dragging) cur.classList.add("drag");
      else if (el?.closest(".card")) cur.classList.add("try");
      else if (el?.closest("button, a")) cur.classList.add("btn");
      else if (el?.closest(".stage")) cur.classList.add("drag");
    };
    const onRootMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!cur.classList.contains("in")) {
        cx = tx;
        cy = ty;
        cur.classList.add("in");
      }
      const r = root.getBoundingClientRect();
      psx = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
      psy = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
      setCursorMode(e.target instanceof Element ? e.target : null);
    };
    const onRootLeave = () => {
      cur.classList.remove("in");
      psx = 0;
      psy = 0;
    };
    const onRootDown = () => cur.classList.add("down");
    const onRootUp = () => cur.classList.remove("down");

    /* ---------- drag / click ---------- */
    let x0 = 0;
    let p0 = 0;
    let lastX = 0;
    let lastT = 0;
    let vel = 0;
    let moved = 0;
    let downCard = -1;
    let pid = -1;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      pid = e.pointerId;
      x0 = lastX = e.clientX;
      lastT = performance.now();
      p0 = pos;
      vel = 0;
      moved = 0;
      const card =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>(".card")
          : null;
      downCard = card ? Number(card.dataset.i) : -1;
      setCursorMode(null);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      const dx = e.clientX - x0;
      moved = Math.max(moved, Math.abs(dx));
      if (moved >= 6 && !stage.hasPointerCapture(pid))
        stage.setPointerCapture(pid);
      pos = p0 - dx / (xs[1] || 1);
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      vel = vel * 0.6 + ((e.clientX - lastX) / dt) * 0.4;
      lastX = e.clientX;
      lastT = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      dragging = false;
      if (stage.hasPointerCapture(pid)) stage.releasePointerCapture(pid);
      if (moved < 6) {
        pos = p0;
        if (downCard >= 0) target = targetForCard(downCard, pos, N);
      } else {
        const flick = performance.now() - lastT > 90 ? 0 : vel;
        target = Math.round(pos - flick * 3.2);
      }
      setCursorMode(e.target instanceof Element ? e.target : null);
    };
    const onCancel = () => {
      if (!dragging) return;
      dragging = false;
      target = Math.round(pos);
    };

    /* ---------- wheel, keys, buttons ---------- */
    let acc = 0;
    let lastStep = 0;
    const step = (d: number) => {
      target += d;
    };
    const onWheel = (e: WheelEvent) => {
      // Sideways wheel/trackpad steps the arc. Vertical wheel keeps scrolling
      // the page, so the photo try-on below stays reachable.
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      acc += e.deltaX;
      const now = performance.now();
      if (Math.abs(acc) > 60 && now - lastStep >= 260) {
        step(Math.sign(acc));
        acc = 0;
        lastStep = now;
      }
    };
    let inView = true;
    const io = new IntersectionObserver(
      ([en]) => {
        onScreen = en.isIntersecting;
        inView = en.intersectionRatio > 0.5;
        if (en.intersectionRatio > 0.3) started = true;
      },
      { threshold: [0, 0.3, 0.5, 1] },
    );
    io.observe(root);
    const onKey = (e: KeyboardEvent) => {
      if (!inView || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (
        el &&
        (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      )
        return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else return;
      e.preventDefault();
    };
    const prev = $<HTMLButtonElement>(".arw.prev");
    const next = $<HTMLButtonElement>(".arw.next");
    const onPrev = () => step(-1);
    const onNext = () => step(1);

    const tabHandlers = tabs.map((b, i) => {
      const h = () => {
        activeTab = i;
        tabs.forEach((x, k) => {
          x.classList.toggle("on", k === i);
          x.setAttribute("aria-selected", k === i ? "true" : "false");
        });
        movePill(true);
        target += ITEMS.length;
      };
      b.addEventListener("click", h);
      return h;
    });
    const sizeHandlers = sizes.map((b) => {
      const h = () =>
        sizes.forEach((x) => {
          x.classList.toggle("on", x === b);
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
      b.addEventListener("click", h);
      return h;
    });

    const sheenHandlers = cards.map((c) => {
      const sheen = c.querySelector<HTMLElement>(".sheen")!;
      const h = () => {
        if (reduced) return;
        sheen.animate(
          [
            { transform: "translateX(-100%)" },
            { transform: "translateX(100%)" },
          ],
          { duration: 1000, easing: ROLL_EASE },
        );
      };
      c.addEventListener("pointerenter", h);
      return h;
    });

    const onReduce = () => {
      reduced = reduceMq.matches;
    };

    root.addEventListener("pointermove", onRootMove);
    root.addEventListener("pointerleave", onRootLeave);
    root.addEventListener("pointerdown", onRootDown);
    window.addEventListener("pointerup", onRootUp);
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    root.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    prev.addEventListener("click", onPrev);
    next.addEventListener("click", onNext);
    window.addEventListener("resize", measure);
    reduceMq.addEventListener("change", onReduce);
    phoneMq.addEventListener("change", measure);
    document.fonts?.ready.then(
      () => movePill(false),
      () => {},
    );

    measure();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      running.forEach((a) => a.cancel());
      io.disconnect();
      root.removeEventListener("pointermove", onRootMove);
      root.removeEventListener("pointerleave", onRootLeave);
      root.removeEventListener("pointerdown", onRootDown);
      window.removeEventListener("pointerup", onRootUp);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      prev.removeEventListener("click", onPrev);
      next.removeEventListener("click", onNext);
      window.removeEventListener("resize", measure);
      reduceMq.removeEventListener("change", onReduce);
      phoneMq.removeEventListener("change", measure);
      tabs.forEach((b, i) => b.removeEventListener("click", tabHandlers[i]));
      sizes.forEach((b, i) => b.removeEventListener("click", sizeHandlers[i]));
      cards.forEach((c, i) =>
        c.removeEventListener("pointerenter", sheenHandlers[i]),
      );
    };
  }, []);

  const vars = {
    "--room": `url("${VIRTUALFIT_IMAGES.room}")`,
    "--model": `url("${VIRTUALFIT_IMAGES.model}")`,
    "--garm": `url("${VIRTUALFIT_IMAGES.garments}")`,
  } as CSSProperties;

  return (
    <section
      ref={rootRef}
      className="vf"
      style={vars}
      aria-label="VirtualFit fitting room"
      data-testid="virtualfit"
    >
      <div className="room" aria-hidden />
      <div className="ghost" aria-hidden>
        <span>F</span>
        <span>I</span>
        <span>T</span>
      </div>

      <div className="tabs glass" role="tablist" aria-label="Garment type">
        <span className="pill" aria-hidden />
        {VIRTUALFIT_TABS.map((t, i) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={i === 0}
            className={i === 0 ? "on" : undefined}
          >
            {t}
          </button>
        ))}
      </div>

      <nav className="rail glass" aria-label="Fitting room tools">
        <button
          type="button"
          className="on"
          aria-label="Garments"
          aria-pressed="true"
        >
          <TeeIcon />
        </button>
        <Link href="/cart" aria-label="Bag">
          <CartIcon />
        </Link>
        <Link href="/stores" aria-label="Book a fitting in store">
          <CalendarIcon />
        </Link>
        <Link href={photoHref} aria-label="Try on with your own photo">
          <ProfileIcon />
        </Link>
      </nav>

      <div
        className="stage"
        role="group"
        aria-roledescription="carousel"
        aria-label="Garments. Use the arrow keys or buttons to browse."
      >
        <div className="arc" aria-hidden>
          {Array.from({ length: N }, (_, i) => {
            const it = ITEMS[i % ITEMS.length];
            return (
              <div
                key={i}
                className="card glass"
                data-i={i}
                style={{ visibility: "hidden" }}
              >
                <div
                  className="g"
                  style={{ backgroundPosition: garmentPos(it.g) }}
                />
                <p className="nm">{it.n}</p>
                <p className="pr">{price(it.p)}</p>
                <span className="sheen" />
              </div>
            );
          })}
        </div>
      </div>

      <div className="model" aria-hidden>
        <div className="fig" id="mCur" />
        <div className="fig" id="mNext" />
        <div className="grid" />
        <div className="scan" />
      </div>

      <button
        type="button"
        className="arw prev glass"
        aria-label="Previous garment"
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M10 3 5 8l5 5" />
        </svg>
      </button>
      <button
        type="button"
        className="arw next glass"
        aria-label="Next garment"
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="m6 3 5 5-5 5" />
        </svg>
      </button>

      <div className="buy glass">
        <div className="th" aria-hidden>
          <i />
        </div>
        <div className="info">
          <span className="ln nm" />
          <span className="ln pr" />
        </div>
        <div className="opt">
          <span className="lbl">Size</span>
          <div className="sizes" role="group" aria-label="Size">
            {VIRTUALFIT_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                className={s === "M" ? "on" : undefined}
                aria-pressed={s === "M"}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="opt col">
          <span className="ln lbl" />
          <div className="dots" role="group" aria-label="Colour" />
        </div>
      </div>

      <p className="vf-live sr" aria-live="polite" />

      <div className="cur" aria-hidden>
        <span className="ring" />
        <span className="dot" />
        <span className="t try">TRY ON</span>
        <span className="t drag">DRAG</span>
      </div>
    </section>
  );
}

function TeeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8.6 3.2c.3-.1.6 0 .8.2.6.8 1.5 1.3 2.6 1.3s2-.5 2.6-1.3c.2-.2.5-.3.8-.2l4.9 1.9c.4.2.7.5.8.9l1 3.8c.1.5-.1.9-.5 1.1l-2.8 1.2c-.2.1-.5 0-.6-.2l-.4-.8v9.4c0 .6-.5 1.1-1.1 1.1H7.3c-.6 0-1.1-.5-1.1-1.1V11l-.4.8c-.1.2-.4.3-.6.2l-2.8-1.2c-.4-.2-.6-.6-.5-1.1l1-3.8c.1-.4.4-.7.8-.9l4.9-1.8Z" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 4h2.2l2.1 10.4a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.2L20 7.5H6" />
      <circle cx="9.5" cy="19.5" r="1.3" />
      <circle cx="17" cy="19.5" r="1.3" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
    </svg>
  );
}
