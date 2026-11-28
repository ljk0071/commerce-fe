"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isNavigating, navigationTarget, subscribeNavigation } from "../navigation-progress";
import { ListSkeleton, ProductSkeleton } from "./Skeletons";

/** A page that comes within this long shows no skeleton, so a fast move does not flash one. */
const DELAY_MS = 200;

/** The skeleton for a path, for the pages that have no loading.tsx of their own. */
function skeletonFor(path: string) {
  if (path === "/") return <ListSkeleton />;
  if (/^\/products\/[^/]+$/.test(path)) return <ProductSkeleton />;
  return null;
}

/**
 * The page skeleton for a move to the product list or to a product, shown in place of the page being left.
 *
 * Those two pages have no loading.tsx on purpose: with one, the first HTML would stream a fallback before the
 * page and the large photo (the LCP element) would arrive later. So their skeleton is drawn here, on the
 * client, only when the reader moves to one of them from another page. A move within the same page (another
 * category, sort or page number) keeps the page, dimmed, with the pressed tab already chosen.
 */
export function RouteSkeleton() {
  const pathname = usePathname();
  const target = useSyncExternalStore(subscribeNavigation, () => (isNavigating() ? navigationTarget() : null), () => null);
  const leaving = target !== null && target !== pathname ? target : null;
  const [shownFor, setShownFor] = useState<string | null>(null);

  useEffect(() => {
    if (leaving === null) return;
    const timer = window.setTimeout(() => setShownFor(leaving), DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const skeleton = leaving !== null && shownFor === leaving ? skeletonFor(leaving) : null;

  useEffect(() => {
    document.documentElement.toggleAttribute("data-route-skeleton", skeleton !== null);
  }, [skeleton]);

  return skeleton ? <div data-route-skeleton="">{skeleton}</div> : null;
}
