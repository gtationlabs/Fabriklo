"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/**
 * The site header's outer bar. On the home page it floats transparent over the
 * hero banner (white links and logo) until the page scrolls, then turns into the
 * usual white bar. Everywhere else it is the white bar from the start.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const home = usePathname() === "/";
  const [atTop, setAtTop] = useState(true);

  useEffect(() => {
    if (!home) return;
    const onScroll = () => setAtTop(window.scrollY < 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [home]);

  const overlay = home && atTop;
  return (
    <header
      data-site-header
      data-overlay={overlay ? "" : undefined}
      className="site-header group/header sticky top-0 z-30 border-b border-neutral-200 bg-white/95 font-catalog text-ink backdrop-blur transition-[background-color,color,border-color] duration-300 data-[overlay]:border-transparent data-[overlay]:bg-transparent data-[overlay]:text-white data-[overlay]:backdrop-blur-none"
    >
      {children}
    </header>
  );
}
