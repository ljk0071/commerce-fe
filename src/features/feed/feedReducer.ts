/**
 * The mobile list state machine from docs/architecture.md and spec/tla/InfiniteFeed.tla.
 * Page numbers here are 1-based, as in the URL.
 */

export type FeedStatus = "idle" | "loading" | "error" | "exhausted";

export interface FeedPage<T> {
  page: number;
  items: readonly T[];
  totalPages: number;
  totalElements: number;
}

export interface FeedState<T> {
  status: FeedStatus;
  generation: number;
  query: string;
  startPage: number;
  lastPage: number;
  totalPages: number;
  totalElements: number;
  items: readonly T[];
}

export type FeedEvent<T> =
  | { type: "LOAD_MORE" }
  | ({ type: "LOADED"; generation: number } & FeedPage<T>)
  | { type: "FAILED"; generation: number }
  | { type: "RETRY" }
  | { type: "RESET"; query: string; firstPage: FeedPage<T> };

interface Identified {
  id: number;
}

function settled(page: number, totalPages: number): FeedStatus {
  return page >= totalPages ? "exhausted" : "idle";
}

function appendUnique<T extends Identified>(items: readonly T[], incoming: readonly T[]): readonly T[] {
  const seen = new Set(items.map((item) => item.id));
  const fresh: T[] = [];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    fresh.push(item);
  }
  return fresh.length === 0 ? items : [...items, ...fresh];
}

export function startFeed<T extends Identified>(query: string, firstPage: FeedPage<T>, generation = 0): FeedState<T> {
  return {
    status: settled(firstPage.page, firstPage.totalPages),
    generation,
    query,
    startPage: firstPage.page,
    lastPage: firstPage.page,
    totalPages: firstPage.totalPages,
    totalElements: firstPage.totalElements,
    items: appendUnique([], firstPage.items),
  };
}

/** The page a loading feed is waiting for. */
export function nextPage(state: FeedState<unknown>): number {
  return state.lastPage + 1;
}

export function feedReducer<T extends Identified>(state: FeedState<T>, event: FeedEvent<T>): FeedState<T> {
  switch (event.type) {
    case "LOAD_MORE":
      return state.status === "idle" ? { ...state, status: "loading" } : state;
    case "RETRY":
      return state.status === "error" ? { ...state, status: "loading" } : state;
    case "LOADED":
      if (state.status !== "loading" || event.generation !== state.generation || event.page !== nextPage(state)) {
        return state;
      }
      return {
        ...state,
        status: settled(event.page, event.totalPages),
        lastPage: event.page,
        totalPages: event.totalPages,
        totalElements: event.totalElements,
        items: appendUnique(state.items, event.items),
      };
    case "FAILED":
      if (state.status !== "loading" || event.generation !== state.generation) return state;
      return { ...state, status: "error" };
    case "RESET":
      return startFeed(event.query, event.firstPage, state.generation + 1);
  }
}
