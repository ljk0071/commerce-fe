"use client";

import { createContext, use, type ReactNode } from "react";

const InModalSlot = createContext(false);

/**
 * Marks the @modal slot. Next gives the root error page to every slot of the root layout, so when a navigation
 * fails the slot would draw a second copy of it under the page; the error page reads this and leaves the slot empty.
 */
export function ModalSlot({ children }: { children: ReactNode }) {
  return <InModalSlot value={true}>{children}</InModalSlot>;
}

export function useInModalSlot() {
  return use(InModalSlot);
}
