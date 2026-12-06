import Image from "next/image";

/**
 * Fabriklo brand artwork (files in public/brand, made from the owner's logo files).
 *
 * - "stacked": patchwork F above the FABRIKLO wordmark (the master logo).
 * - "horizontal": the same F and wordmark side by side, for bars and headers.
 * - "mark": the patchwork F alone, for very small spaces.
 *
 * `tone="light"` swaps the navy wordmark for white so it reads on dark surfaces
 * such as the footer; the patchwork colours and red tagline stay as they are.
 *
 * The image itself carries no alt text by default: callers put the store name
 * next to it (visibly or as sr-only text) so the brand name setting still shows.
 */
const ART = {
  stacked: { dark: "/brand/fabriklo-logo.png", light: "/brand/fabriklo-logo-reversed.png", width: 640, height: 465 },
  horizontal: { dark: "/brand/fabriklo-logo-horizontal.png", light: "/brand/fabriklo-logo-horizontal-reversed.png", width: 386, height: 120 },
  mark: { dark: "/brand/fabriklo-mark.png", light: "/brand/fabriklo-mark.png", width: 199, height: 256 },
} as const;

export type LogoVariant = keyof typeof ART;

type LogoProps = {
  variant?: LogoVariant;
  tone?: "dark" | "light";
  /** Rendered height in CSS pixels; width follows the artwork's aspect ratio. */
  height: number;
  alt?: string;
  className?: string;
  priority?: boolean;
  /** Let `className` set the size (e.g. "h-8 w-auto sm:h-10") instead of the fixed height. */
  fluid?: boolean;
};

export function Logo({ variant = "horizontal", tone = "dark", height, alt = "", className, priority, fluid }: LogoProps) {
  const art = ART[variant];
  const width = Math.round((art.width / art.height) * height);
  return (
    <Image
      src={art[tone]}
      width={width}
      height={height}
      alt={alt}
      priority={priority}
      className={className}
      style={fluid ? undefined : { width, height }}
      data-testid="brand-logo"
    />
  );
}
