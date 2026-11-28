"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { formNavigationEnded, isNavigating, subscribeNavigation } from "./navigation-progress";
import styles from "./NavigationProgress.module.css";

/** How long the bar stays full before it fades, once the next page is in. */
const FINISH_MS = 400;

/**
 * A thin bar along the top edge of the screen while the shop moves to the next page, the way GitHub and
 * YouTube show it. It waits 0.2s before it shows, so a page that arrives at once shows nothing; it creeps
 * towards the right while the page loads and runs to the end when it lands. While it is up, the page being
 * left dims (html[data-navigating]), so the reader sees the old page is on its way out without anything
 * moving. Screen readers hear the new page from Next.js's route announcer instead.
 */
export function NavigationProgress() {
  const navigating = useSyncExternalStore(subscribeNavigation, isNavigating, () => false);
  // When a navigation ends the bar finishes before it goes; adjusted during render, not in an effect.
  const [wasNavigating, setWasNavigating] = useState(navigating);
  const [finishing, setFinishing] = useState(false);
  if (navigating !== wasNavigating) {
    setWasNavigating(navigating);
    setFinishing(!navigating);
  }
  const phase = navigating ? "loading" : finishing ? "finishing" : "idle";
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // The URL changing is the end of a search's navigation, which has no pending state of its own.
  useEffect(() => {
    formNavigationEnded();
  }, [pathname, search]);

  useEffect(() => {
    if (!finishing) return;
    const timer = window.setTimeout(() => setFinishing(false), FINISH_MS);
    return () => window.clearTimeout(timer);
  }, [finishing]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-navigating", phase === "loading");
  }, [phase]);

  return <div aria-hidden="true" className={styles.bar} data-phase={phase} />;
}
