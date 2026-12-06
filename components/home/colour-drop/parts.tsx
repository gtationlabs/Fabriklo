"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { GarmentArt } from "@/components/shop/garment-art";
import { colourHref, type ColourWay } from "@/lib/catalog/colour-drop";
import { formatBDT } from "@/lib/money";

/** The drawn garment, front and back faces, turned with `side`. */
export function DropGarment({ way, brand, side = "front", className = "" }: { way: ColourWay; brand: string; side?: "front" | "back"; className?: string }) {
  return (
    <div className={`relative [perspective:1400px] ${className}`}>
      <div className={`cd-turn relative h-full w-full ${side === "back" ? "is-back" : ""}`}>
        <GarmentArt kind={way.kind} hex={way.hex} side="front" brand={brand} quilted={way.quilted} className="cd-face absolute inset-0 h-full w-full drop-shadow-[0_30px_30px_rgba(0,0,0,0.28)]" />
        <GarmentArt kind={way.kind} hex={way.hex} side="back" brand={brand} quilted={way.quilted} className="cd-face cd-face-back absolute inset-0 h-full w-full drop-shadow-[0_30px_30px_rgba(0,0,0,0.28)]" />
      </div>
    </div>
  );
}

export function DropPrice({ way, className = "" }: { way: ColourWay; className?: string }) {
  const sale = way.compareMinor != null && way.compareMinor > way.priceMinor;
  return (
    <span className={`inline-flex items-baseline gap-2 ${className}`}>
      <span>{formatBDT(way.priceMinor)}</span>
      {sale ? (
        <s className="text-[0.8em] opacity-60">
          <span className="sr-only">Was </span>
          {formatBDT(way.compareMinor)}
        </s>
      ) : null}
    </span>
  );
}

/** A round colour swatch button with a ring on the chosen one. */
export function Swatch({
  way,
  active,
  ink,
  onPick,
  size = "md",
}: {
  way: ColourWay;
  active: boolean;
  ink: string;
  onPick: (el: HTMLElement) => void;
  size?: "sm" | "md";
}) {
  const dot = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4 sm:h-[18px] sm:w-[18px]";
  return (
    <button
      type="button"
      onClick={(e) => onPick(e.currentTarget)}
      aria-pressed={active}
      aria-label={`${way.colour}, ${way.title}`}
      title={way.colour}
      className="grid h-7 w-7 place-items-center rounded-full transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{ boxShadow: active ? `0 0 0 1.5px ${ink}` : undefined, outlineColor: ink }}
    >
      <span className={`${dot} rounded-full`} style={{ background: way.hex, boxShadow: `inset 0 0 0 1px ${ink}33, 0 0 0 1.5px ${ink}55` }} />
    </button>
  );
}

/**
 * Size picker and Add to bag for one colourway. Without database variants
 * (demo fallback) it becomes a link to the product page on that colour.
 */
export function AddToBag({ way, ink, stage, compact = false }: { way: ColourWay; ink: string; stage: string; compact?: boolean }) {
  const router = useRouter();
  const sellable = way.variants.filter((v) => v.available > 0);
  const [size, setSize] = useState(sellable[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  const chosen = sellable.find((v) => v.id === size) ?? sellable[0];
  const field = compact ? "h-8 text-[11px]" : "h-10 text-sm";

  if (!way.variants.length) {
    return (
      <Link
        href={colourHref(way)}
        className={`mt-3 flex ${field} w-full items-center justify-center rounded-full font-medium transition-opacity hover:opacity-90`}
        style={{ background: ink, color: stage }}
      >
        Choose a size
      </Link>
    );
  }

  async function add() {
    if (!chosen) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: chosen.id, quantity: 1, mode: "increment" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(body?.error?.message ?? "Could not add to bag.");
        return;
      }
      setMessage(`Added ${chosen.size} / ${way.colour} to your bag.`);
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 grid gap-2">
      <label className="sr-only" htmlFor={`size-${way.key}`}>
        Size for {way.title} in {way.colour}
      </label>
      <select
        id={`size-${way.key}`}
        value={chosen?.id ?? ""}
        onChange={(e) => setSize(e.target.value)}
        disabled={!sellable.length}
        className={`${field} w-full rounded-full border bg-transparent px-3`}
        style={{ borderColor: `${ink}55`, color: ink }}
      >
        {sellable.length ? (
          sellable.map((v) => (
            <option key={v.id} value={v.id} className="text-espresso">
              {v.size}
            </option>
          ))
        ) : (
          <option className="text-espresso">Sold out</option>
        )}
      </select>
      <button
        type="button"
        onClick={add}
        disabled={busy || !chosen}
        className={`${field} w-full rounded-full font-medium transition-opacity hover:opacity-90 disabled:opacity-60`}
        style={{ background: ink, color: stage }}
      >
        {busy ? "Adding…" : chosen ? "Add to bag" : "Sold out"}
      </button>
      <p role="status" className="min-h-[1em] text-[11px]" style={{ color: ink }}>
        {message}
      </p>
    </div>
  );
}
