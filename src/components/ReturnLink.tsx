"use client";

import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { cameFromList } from "@/lib/previous-url";
import { IntentLink } from "./IntentLink";

/**
 * A link back to the product list. When the shopper came here from that list, a plain click goes back in history
 * instead, so the list comes back where they left it: the mobile list restores its loaded pages and scroll
 * (feedSnapshot), and the desktop list gets the browser's own scroll restoration. Otherwise, or with a modifier
 * key held for a new tab, it is an ordinary link.
 */
export function ReturnLink({ onClick, ...props }: ComponentProps<typeof IntentLink> & { href: string }) {
  const router = useRouter();
  return (
    <IntentLink
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!cameFromList(props.href)) return;
        event.preventDefault();
        router.back();
      }}
    />
  );
}
