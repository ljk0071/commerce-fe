import { describe, expect, it } from "vitest";
import { feedReducer, nextPage, startFeed, type FeedEvent, type FeedPage, type FeedState } from "./feedReducer";

interface Item {
  id: string;
}

const PAGE_SIZE = 3;

/** Item n as a UUID, as the backend sends ids. */
const idOf = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;

/** A fake backend: page p of a query holds ids that overlap the previous page by one, like a list that shifted between requests. */
function serverPage(query: string, page: number): FeedPage<Item> {
  const totalPages = query.length % 5;
  if (page > totalPages) return { page, items: [], totalPages, totalElements: totalPages * PAGE_SIZE };
  const base = query.length * 1000 + (page - 1) * PAGE_SIZE;
  const ids = Array.from({ length: PAGE_SIZE }, (_, i) => base + i + 1);
  if (page > 1) ids.unshift(base);
  return { page, items: ids.map((n) => ({ id: idOf(n) })), totalPages, totalElements: totalPages * PAGE_SIZE };
}

function expectedIds(query: string, from: number, to: number): string[] {
  const ids: string[] = [];
  for (let page = from; page <= to; page++) {
    for (const { id } of serverPage(query, page).items) if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

interface Request {
  generation: number;
  query: string;
  page: number;
}

/** Drives the reducer like the component does: entering "loading" issues exactly one request for nextPage(state). */
function harness(query: string) {
  let state: FeedState<Item> = startFeed(query, serverPage(query, 1));
  const inFlight: Request[] = [];
  return {
    get state() {
      return state;
    },
    inFlight,
    dispatch(event: FeedEvent<Item>) {
      const before = state;
      state = feedReducer(state, event);
      const startedLoading =
        state.status === "loading" && (before.status !== "loading" || before.generation !== state.generation);
      if (startedLoading) inFlight.push({ generation: state.generation, query: state.query, page: nextPage(state) });
    },
    respond(index: number, ok: boolean) {
      const [request] = inFlight.splice(index, 1);
      if (!request) return;
      this.dispatch(
        ok
          ? { type: "LOADED", generation: request.generation, ...serverPage(request.query, request.page) }
          : { type: "FAILED", generation: request.generation },
      );
    },
  };
}

function assertInvariants(h: ReturnType<typeof harness>) {
  const { state } = h;
  const current = h.inFlight.filter((request) => request.generation === state.generation);
  // 1. At most one request in flight for the current list, and only while loading.
  expect(current.length).toBeLessThanOrEqual(1);
  expect(current.length === 1).toBe(state.status === "loading");
  // 2. No id appears twice.
  const ids = state.items.map((item) => item.id);
  expect(new Set(ids).size).toBe(ids.length);
  // 3. Loaded pages run without gaps from the start page.
  expect(ids).toEqual(expectedIds(state.query, state.startPage, state.lastPage));
  // 4. Exhausted only after the last page arrived.
  if (state.status === "exhausted") expect(state.lastPage).toBeGreaterThanOrEqual(state.totalPages);
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const QUERIES = ["sort=NEWEST", "q=코트", "category=outer", "category=shoes&sort=PRICE_ASC"];

describe("feedReducer invariants", () => {
  it("hold across 2,000 random event sequences, including stale responses after RESET", () => {
    const random = mulberry32(20261124);
    for (let run = 0; run < 2_000; run++) {
      const h = harness(QUERIES[run % QUERIES.length]!);
      assertInvariants(h);
      for (let step = 0; step < 40; step++) {
        const roll = random();
        if (roll < 0.3) h.dispatch({ type: "LOAD_MORE" });
        else if (roll < 0.4) h.dispatch({ type: "RETRY" });
        else if (roll < 0.47) {
          const query = QUERIES[Math.floor(random() * QUERIES.length)]!;
          h.dispatch({ type: "RESET", query, firstPage: serverPage(query, 1) });
        } else if (h.inFlight.length > 0) h.respond(Math.floor(random() * h.inFlight.length), random() < 0.8);
        assertInvariants(h);
      }
    }
  });
});

describe("feedReducer events", () => {
  const query = "q=코트";

  it("ignores LOADED from an older generation", () => {
    const h = harness(query);
    h.dispatch({ type: "LOAD_MORE" });
    const stale = h.inFlight[0]!;
    h.dispatch({ type: "RESET", query: "category=outer", firstPage: serverPage("category=outer", 1) });
    h.dispatch({ type: "LOAD_MORE" });
    const waitingForNewList = h.state;

    h.dispatch({ type: "LOADED", generation: stale.generation, ...serverPage(query, stale.page) });

    expect(h.state).toBe(waitingForNewList);
    expect(h.state.items.map((item) => item.id)).toEqual(expectedIds("category=outer", 1, 1));
  });

  it("ignores FAILED from an older generation", () => {
    const h = harness(query);
    h.dispatch({ type: "LOAD_MORE" });
    const stale = h.inFlight[0]!;
    h.dispatch({ type: "RESET", query, firstPage: serverPage(query, 1) });
    h.dispatch({ type: "LOAD_MORE" });

    h.dispatch({ type: "FAILED", generation: stale.generation });

    expect(h.state.status).toBe("loading");
  });

  it("does not start a second request while one is loading", () => {
    const h = harness(query);
    h.dispatch({ type: "LOAD_MORE" });
    h.dispatch({ type: "LOAD_MORE" });
    h.dispatch({ type: "RETRY" });

    expect(h.inFlight).toHaveLength(1);
  });

  it("drops ids already in the list and becomes exhausted on the last page", () => {
    const h = harness(query);
    const totalPages = serverPage(query, 1).totalPages;
    for (let page = 2; page <= totalPages; page++) {
      h.dispatch({ type: "LOAD_MORE" });
      h.respond(0, true);
    }

    expect(h.state.status).toBe("exhausted");
    expect(h.state.items.map((item) => item.id)).toEqual(expectedIds(query, 1, totalPages));
    h.dispatch({ type: "LOAD_MORE" });
    expect(h.inFlight).toHaveLength(0);
  });

  it("does not reload on LOAD_MORE after a failure until RETRY", () => {
    const h = harness(query);
    h.dispatch({ type: "LOAD_MORE" });
    h.respond(0, false);

    h.dispatch({ type: "LOAD_MORE" });

    expect(h.state.status).toBe("error");
    expect(h.inFlight).toHaveLength(0);
  });

  it("retries the same page after a failure", () => {
    const h = harness(query);
    h.dispatch({ type: "LOAD_MORE" });
    h.respond(0, false);
    expect(h.state.status).toBe("error");

    h.dispatch({ type: "RETRY" });

    expect(h.inFlight).toEqual([{ generation: h.state.generation, query, page: 2 }]);
  });

  it("starts exhausted when the first page is the only page or the list is empty", () => {
    expect(startFeed("x", { page: 1, items: [{ id: idOf(1) }], totalPages: 1, totalElements: 1 }).status).toBe("exhausted");
    expect(startFeed("x", { page: 1, items: [], totalPages: 0, totalElements: 0 }).status).toBe("exhausted");
  });

  it("continues from a later start page without loading earlier pages", () => {
    const state = startFeed(query, serverPage(query, 2));
    const loading = feedReducer(state, { type: "LOAD_MORE" });

    expect(nextPage(loading)).toBe(3);
    expect(feedReducer(loading, { type: "LOADED", generation: 0, ...serverPage(query, 2) })).toBe(loading);
  });
});
