"use client";

import { useLinkStatus } from "next/link";
import { useEffect } from "react";
import { linkNavigationStarted } from "./navigation-progress";

/**
 * Sits inside every IntentLink and takes no room. While its link's navigation is pending it marks itself
 * with data-link-pending, so CSS can show the link as chosen at once (a category, a sort, a page number), and
 * it tells the page to dim (navigation-progress). Nothing is added beside the link's text, so nothing around it moves.
 */
export function LinkPending({ to }: { to: string | null }) {
  const { pending } = useLinkStatus();
  useEffect(() => (pending ? linkNavigationStarted(to) : undefined), [pending, to]);
  return <span hidden data-link-pending={pending ? "" : undefined} />;
}
