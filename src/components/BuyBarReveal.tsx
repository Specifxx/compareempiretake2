"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// The phone buy bar stays out of the way until the visitor has scrolled PAST the price table (owner, 2026-12-22: "I want all
// the intrusive stuff removed", then "make it better"). While the table is on screen, or still below, nothing covers the page;
// once it has gone above the screen the bar slides up so the full price list is one tap away again. Hidden, it is
// data-buybar="hidden", aria-hidden and inert, so the bottom nav, screen readers and the keyboard all ignore it.

/** The element the bar waits for by default: the product page's price table column. */
export const BUYBAR_ANCHOR = "[data-price-table]";

/** Shown only once the price table's bottom edge has gone above the top of the screen. */
export function buyBarShows(tableBottom: number | null): boolean {
  return tableBottom !== null && tableBottom < 0;
}

export function BuyBarReveal({ className, style, anchor = BUYBAR_ANCHOR, children }: { className: string; style?: CSSProperties; /** the price table to wait for */ anchor?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const tables = Array.from(document.querySelectorAll<HTMLElement>(anchor)).filter((el) => el.offsetParent !== null);
      const bottom = tables.length ? Math.max(...tables.map((el) => el.getBoundingClientRect().bottom)) : null;
      setShown(buyBarShows(bottom));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [anchor]);

  useEffect(() => {
    if (ref.current) ref.current.inert = !shown;
  }, [shown]);

  return (
    <div
      ref={ref}
      data-buybar={shown ? "" : "hidden"}
      aria-hidden={!shown}
      style={style}
      className={`${className} transition-transform duration-200 motion-reduce:transition-none ${shown ? "" : "pointer-events-none translate-y-full"}`}
    >
      {children}
    </div>
  );
}
