"use client";

import { attachLiveRegion } from "./announce";

export function LiveRegion() {
  return (
    <div
      ref={(node) => {
        attachLiveRegion(node);
        return () => attachLiveRegion(null);
      }}
      className="visually-hidden"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    />
  );
}
