"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface HidingHeaderProps {
  className?: string;
  /** Added while the reader scrolls down, in a browser that cannot tell that from CSS. */
  hiddenClassName?: string;
  children: ReactNode;
}

/**
 * The site header. Where scroll-state container queries work, CSS hides it while the reader scrolls down and
 * brings it back on the first scroll up. Safari and Firefox have no such query, so there the direction is
 * read from the scroll events and the same rule is applied by class.
 */
export function HidingHeader({ className, hiddenClassName, children }: HidingHeaderProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = ref.current;
    if (!header || !hiddenClassName || CSS.supports("container-type", "scroll-state")) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      // Clamped, so the rubber band at the top or the bottom of the page does not flip the direction.
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
      if (y === lastY) return;
      // Only once the page has scrolled past the header's own height, so it does not flicker near the top.
      header.classList.toggle(hiddenClassName, y > lastY && y > header.offsetHeight);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      header.classList.remove(hiddenClassName);
    };
  }, [hiddenClassName]);

  return (
    <header ref={ref} className={className}>
      {children}
    </header>
  );
}
