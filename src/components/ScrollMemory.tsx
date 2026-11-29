"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";

/**
 * Brings a page back to where the reader left it on back and forward, instead of leaving that to the browser.
 *
 * The browser records a page's scroll position as it is left, whatever the page looks like at that moment; a
 * page skeleton drawn in place of the list once clamped it to the skeleton's height, and back landed near the
 * top. So the position is kept here, taken at the click that leaves, at a back or forward traversal, and as the
 * page is hidden, and put back once the page it belongs to has rendered. The mobile list's own snapshot
 * (feedSnapshot) still brings back its loaded pages.
 */
const PREFIX = "scroll:";
let shown: string | null = null;
let traversingTo: string | null = null;
let traversedAt = Number.NEGATIVE_INFINITY;

/** How long after a back or forward the page it returns to counts as being redrawn. */
const REDRAW_MS = 1000;

const currentUrl = () => `${window.location.pathname}${window.location.search}`;

/**
 * True just after a back or forward, while the router redraws the page it returns to. The URL changes in one
 * commit and the page's content can arrive in the next, so this is a short window from the popstate, not a flag
 * cleared at the URL's commit. ProductImage reads it to decode its photos, already cached, with the first paint.
 */
export function isTraversing(): boolean {
  return typeof performance !== "undefined" && performance.now() - traversedAt < REDRAW_MS;
}

/** Whether the site header is out of view right now: slid up while the reader scrolls down. */
function headerHidden() {
  const header = document.querySelector("header");
  return header !== null && header.getBoundingClientRect().bottom <= 0;
}

/** Saved as "<scrollY>" or "<scrollY>:hidden", the second when the header was out of view as the page was left. */
function remember(url: string | null) {
  if (url === null) return;
  try {
    sessionStorage.setItem(PREFIX + url, `${Math.round(window.scrollY)}${headerHidden() ? ":hidden" : ""}`);
  } catch {
    // Storage can be full or disabled; the page then opens at the top, as a new visit would.
  }
}

/**
 * html[data-scroll-restoring] is set while a page is put back where it was. A restored position is a jump, not
 * the reader scrolling, so whatever follows scrolling (the site header hiding on the way down) takes its place
 * at once instead of sliding: the header would otherwise show its lower edge and slide away. It comes off two
 * frames after the restore, once the header has been drawn in place, or after a second if nothing is restored.
 */
let restoringTimer: ReturnType<typeof setTimeout> | undefined;

function startRestoring() {
  clearTimeout(restoringTimer);
  document.documentElement.setAttribute("data-scroll-restoring", "");
  restoringTimer = setTimeout(endRestoring, REDRAW_MS);
}

function endRestoring() {
  clearTimeout(restoringTimer);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.removeAttribute("data-scroll-restoring")));
}

function restore(url: string) {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(PREFIX + url);
  } catch {
    raw = null;
  }
  const [position, state] = (raw ?? "").split(":");
  const saved = Number(position);
  if (raw !== null && Number.isFinite(saved)) {
    window.scrollTo(0, saved);
    // The header comes back as it was when the page was left. Hidden is said here, in the frame of the jump:
    // Chrome's scroll-state query answers a frame later, and the header would show for that frame.
    if (state === "hidden") document.documentElement.setAttribute("data-scroll-restoring", "hidden");
  }
  endRestoring();
}

if (typeof window !== "undefined") {
  // Registered as this module loads, before the router mounts, so it runs ahead of the router's own popstate
  // listener (which renders the page returned to): the page being left is measured while it is still on screen,
  // and the traversal is marked before its photos render. The URL has changed by now, so the page left is `shown`.
  window.addEventListener(
    "popstate",
    () => {
      remember(shown);
      traversingTo = currentUrl();
      traversedAt = performance.now();
      startRestoring();
    },
    { capture: true },
  );
}

export function ScrollMemory() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    const leave = () => remember(shown ?? currentUrl());
    document.addEventListener("click", leave, { capture: true });
    window.addEventListener("pagehide", leave);
    // A reload, or a return to this document from another site (the Toss window), restores here too.
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (entry?.type === "reload" || entry?.type === "back_forward") {
      startRestoring();
      restore(currentUrl());
    }
    return () => {
      document.removeEventListener("click", leave, { capture: true });
      window.removeEventListener("pagehide", leave);
    };
  }, []);

  useLayoutEffect(() => {
    const url = search ? `${pathname}?${search}` : pathname;
    shown = url;
    if (traversingTo === url) {
      traversingTo = null;
      restore(url);
    }
  }, [pathname, search]);

  return null;
}
