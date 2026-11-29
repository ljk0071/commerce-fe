"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { recordUrl } from "@/lib/previous-url";
import { formNavigationEnded, isNavigating, subscribeNavigation } from "./navigation-progress";

/**
 * Marks the page while the shop moves to the next one (html[data-navigating]), so the page being left dims
 * and the reader sees it is on its way out without anything moving. There is no bar: the pressed tab is
 * already chosen, and a new page draws its skeleton. Screen readers hear the new page from Next.js's route
 * announcer. It draws nothing itself.
 */
export function NavigationProgress() {
  const navigating = useSyncExternalStore(subscribeNavigation, isNavigating, () => false);
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // The URL changing is the end of a search's navigation, which has no pending state of its own. It is also
  // where the page left behind is noted, for links back to the product list (ReturnLink).
  useEffect(() => {
    formNavigationEnded();
    recordUrl(search ? `${pathname}?${search}` : pathname);
  }, [pathname, search]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-navigating", navigating);
  }, [navigating]);

  return null;
}
