"use client";

let region: HTMLElement | null = null;
let pending: ReturnType<typeof setTimeout> | undefined;

/** Speaks a message through the page's single polite live region. Later calls within the delay replace earlier ones. */
export function announce(message: string, delayMs = 150) {
  if (!region) return;
  clearTimeout(pending);
  region.textContent = "";
  pending = setTimeout(() => {
    if (region) region.textContent = message;
  }, delayMs);
}

export function LiveRegion() {
  return (
    <div
      ref={(node) => {
        region = node;
        return () => {
          region = null;
        };
      }}
      className="visually-hidden"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    />
  );
}
