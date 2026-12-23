// A token bucket per key, like the backend's Bucket4j limits: `capacity` calls in a row, refilled evenly over `perMs`.

export function createRateLimit(capacity: number, perMs: number) {
  const refillMs = perMs / capacity;
  /** When each key's bucket is full again. */
  const fullAt = new Map<string, number>();

  /** Takes one call. Returns 0 when it is allowed, or how many seconds until the next one is. */
  return (key: string, at: Date): number => {
    const next = Math.max(fullAt.get(key) ?? 0, at.getTime()) + refillMs;
    const waitMs = next - at.getTime() - perMs;
    if (waitMs > 0) return Math.floor(waitMs / 1000) + 1;
    fullAt.set(key, next);
    return 0;
  };
}

/**
 * Counts only what `count` is told, such as failed logins: up to `capacity` per key, all given back together `perMs`
 * after the first. `wait` returns 0 while there is room, or how many seconds until there is.
 */
export function createFailureLimit(capacity: number, perMs: number) {
  const windows = new Map<string, { used: number; endsAt: number }>();
  const current = (key: string, at: Date) => {
    const window = windows.get(key);
    return window && window.endsAt > at.getTime() ? window : undefined;
  };
  return {
    wait: (key: string, at: Date): number => {
      const window = current(key, at);
      return window && window.used >= capacity ? Math.ceil((window.endsAt - at.getTime()) / 1000) : 0;
    },
    count: (key: string, at: Date): void => {
      const window = current(key, at);
      if (window) window.used++;
      else windows.set(key, { used: 1, endsAt: at.getTime() + perMs });
    },
  };
}
