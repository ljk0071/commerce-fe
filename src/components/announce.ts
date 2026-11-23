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

export function attachLiveRegion(node: HTMLElement | null) {
  region = node;
}
