import type { FeedState } from "./feedReducer";

/**
 * Keeps a mobile list's loaded items and scroll position across a detail-page visit.
 * A snapshot is saved on any click while the list is on the page, and read back only when the list
 * mounts because of a browser back or forward traversal to the same URL.
 */

interface Snapshot<T> {
  state: FeedState<T>;
  scrollY: number;
  savedAt: number;
}

const PREFIX = "feed:";
const MAX_AGE_MS = 30 * 60 * 1000;

let traversedTo: string | null = null;

if (typeof window !== "undefined") {
  // Capture phase: React renders a popstate navigation synchronously inside the router's own
  // listener, so this flag must be set before that listener runs.
  window.addEventListener(
    "popstate",
    () => {
      traversedTo = currentUrl();
    },
    { capture: true },
  );
}

function currentUrl() {
  return `${location.pathname}${location.search}`;
}

/** Call once the list has mounted, so a later mount that is not a traversal starts fresh. */
export function forgetTraversal() {
  traversedTo = null;
}

export function saveSnapshot<T>(state: FeedState<T>, scrollY: number) {
  const settled: FeedState<T> = { ...state, status: state.status === "exhausted" ? "exhausted" : "idle" };
  try {
    sessionStorage.setItem(PREFIX + state.query, JSON.stringify({ state: settled, scrollY, savedAt: Date.now() }));
  } catch {
    // Storage can be full or disabled. The list then starts from its first page, which is still correct.
  }
}

function isSnapshot(value: unknown): value is Snapshot<unknown> {
  if (typeof value !== "object" || value === null) return false;
  const { state, scrollY, savedAt } = value as Record<string, unknown>;
  return (
    typeof scrollY === "number" &&
    typeof savedAt === "number" &&
    typeof state === "object" &&
    state !== null &&
    Array.isArray((state as Record<string, unknown>).items)
  );
}

/** Returns the saved snapshot for listKey when the current render follows a history traversal back to it. */
export function readSnapshot<T>(listKey: string): Snapshot<T> | null {
  if (typeof window === "undefined" || traversedTo !== currentUrl()) return null;
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(PREFIX + listKey) ?? "null");
    if (!isSnapshot(parsed) || Date.now() - parsed.savedAt > MAX_AGE_MS) return null;
    return parsed as Snapshot<T>;
  } catch {
    return null;
  }
}
