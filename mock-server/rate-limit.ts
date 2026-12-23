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
