"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { LinkPending } from "./LinkPending";

/**
 * How long the pointer has to rest on a link before its page is fetched. Long enough that sweeping the pointer
 * across the menu fetches nothing, short enough to land before the click that usually follows.
 */
export const HOVER_DWELL_MS = 300;

/**
 * A Link that fetches the whole page behind it, data included, once the reader shows they mean to follow it:
 * the pointer rests on it for HOVER_DWELL_MS, keyboard focus lands on it, or a finger touches it. Until then it
 * prefetches the way every Link does, so a screen of links does not fetch a screen of pages.
 *
 * The shop's pages read cookies and the query, so they are dynamic, and the default prefetch stops at their
 * loading boundary. The full prefetch on intent is what lets a click show the page with its data at once.
 * Next.js prefetches only in a production build (next build, next start); next dev fetches on click.
 */
/** Where a Link goes, as a path and query: "/?category=outer", "/products/7". */
function hrefOf(href: ComponentProps<typeof Link>["href"]): string | null {
  if (typeof href === "string") return href.split("#")[0] ?? null;
  if (!href.pathname) return null;
  const query = href.query && typeof href.query === "object" ? new URLSearchParams(href.query as Record<string, string>).toString() : "";
  return query ? `${href.pathname}?${query}` : href.pathname;
}

export function IntentLink({ onMouseEnter, onMouseLeave, onFocus, onTouchStart, prefetch, children, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  const dwell = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(dwell.current), []);

  return (
    <Link
      {...props}
      prefetch={prefetch ?? (intent ? true : null)}
      onMouseEnter={(event) => {
        window.clearTimeout(dwell.current);
        dwell.current = window.setTimeout(() => setIntent(true), HOVER_DWELL_MS);
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        window.clearTimeout(dwell.current);
        onMouseLeave?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
    >
      {children}
      <LinkPending to={hrefOf(props.href)} />
    </Link>
  );
}
