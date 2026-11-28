"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A Link that fetches the whole page behind it, data included, once the reader shows they mean to follow it:
 * the pointer comes over it, keyboard focus lands on it, or a finger touches it. Until then it prefetches the
 * way every Link does, so a screen of links does not fetch a screen of pages.
 *
 * The shop's pages read cookies and the query, so they are dynamic, and the default prefetch stops at their
 * loading boundary. The full prefetch on intent is what lets a click show the page with its data at once.
 */
export function IntentLink({ onMouseEnter, onFocus, onTouchStart, prefetch, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      {...props}
      prefetch={prefetch ?? (intent ? true : null)}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
    />
  );
}
