import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Store = typeof import("./toast-store");
let store: Store;
const page = { activeElement: null, visibilityState: "visible" as DocumentVisibilityState };

beforeEach(async () => {
  vi.useFakeTimers();
  page.visibilityState = "visible";
  vi.stubGlobal("document", page);
  vi.resetModules();
  store = await import("./toast-store");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ADDED = "장바구니에 2개를 담았습니다.";
const CART_LINK = { href: "/cart", label: "장바구니 보기" };
const isOpen = () => store.currentToasts().map((toast) => toast.open);

describe("toastDuration", () => {
  it("gives short success and info text the 5 s floor", () => {
    expect(store.toastDuration("success", "담았습니다.")).toBe(5_000);
    expect(store.toastDuration("info", "담았습니다.")).toBe(5_000);
  });

  it("adds 200 ms per visible character after a 1 s start, ignoring spaces", () => {
    const thirty = "가나다라마 바사아자차 ".repeat(3);
    expect(store.toastDuration("success", thirty)).toBe(1_000 + 30 * 200);
  });

  it("keeps errors on screen", () => {
    expect(store.toastDuration("error", "결제하지 못했습니다.")).toBeNull();
  });
});

describe("showToast", () => {
  it("closes a success toast when its reading time runs out", () => {
    store.showToast(ADDED, { action: CART_LINK });

    vi.advanceTimersByTime(4_999);
    expect(isOpen()).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toEqual([false]);
  });

  it("keeps a longer toast open longer", () => {
    store.showToast("가".repeat(40), { tone: "info" });

    vi.advanceTimersByTime(8_999);
    expect(isOpen()).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toEqual([false]);
  });

  it("keeps an error toast until the user closes it", () => {
    store.showToast("결제하지 못했습니다.", { tone: "error" });

    vi.advanceTimersByTime(10 * 60_000);
    expect(isOpen()).toEqual([true]);

    store.closeToast(store.currentToasts()[0]!.id, false);
    expect(isOpen()).toEqual([false]);
  });

  it("replaces an older toast and its timer", () => {
    store.showToast("첫 번째 알림입니다.");
    vi.advanceTimersByTime(3_000);
    store.showToast(ADDED);

    vi.advanceTimersByTime(4_999);
    expect(store.currentToasts().map((toast) => [toast.message, toast.open])).toEqual([[ADDED, true]]);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toEqual([false]);
  });

  it("waits for a hidden page to show before the timer starts", () => {
    page.visibilityState = "hidden";
    store.showToast(ADDED);

    vi.advanceTimersByTime(60_000);
    expect(isOpen()).toEqual([true]);

    store.releaseToasts("hidden");
    vi.advanceTimersByTime(4_999);
    expect(isOpen()).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toEqual([false]);
  });
});

describe("the progress bar's state", () => {
  it("carries the toast's duration, and none for a toast that stays", () => {
    store.showToast(ADDED, { action: CART_LINK });
    expect(store.currentToasts()[0]?.duration).toBe(store.toastDuration("success", `${ADDED} ${CART_LINK.label}`));
    store.showToast("결제하지 못했습니다.", { tone: "error" });
    expect(store.currentToasts()[0]?.duration).toBeNull();
  });

  it("is paused while any hold is on and runs again when the last one is released", () => {
    store.showToast(ADDED);
    const paused = () => store.currentToasts()[0]?.paused;
    expect(paused()).toBe(false);
    store.holdToasts("pointer");
    store.holdToasts("focus");
    expect(paused()).toBe(true);
    store.releaseToasts("pointer");
    expect(paused()).toBe(true);
    store.releaseToasts("focus");
    expect(paused()).toBe(false);
  });

  it("starts paused on a hidden page", () => {
    page.visibilityState = "hidden";
    store.showToast(ADDED);
    expect(store.currentToasts()[0]?.paused).toBe(true);
  });
});

describe("holdToasts and releaseToasts", () => {
  it.each(["pointer", "focus", "hidden"] as const)("pause on %s and resume with the time left", (reason) => {
    store.showToast(ADDED);
    vi.advanceTimersByTime(2_000);

    store.holdToasts(reason);
    vi.advanceTimersByTime(60_000);
    expect(isOpen()).toEqual([true]);

    store.releaseToasts(reason);
    vi.advanceTimersByTime(2_999);
    expect(isOpen()).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toEqual([false]);
  });

  it("stay paused until every hold is released", () => {
    store.showToast(ADDED);
    store.holdToasts("pointer");
    store.holdToasts("focus");

    store.releaseToasts("pointer");
    vi.advanceTimersByTime(60_000);
    expect(isOpen()).toEqual([true]);

    store.releaseToasts("focus");
    vi.advanceTimersByTime(5_000);
    expect(isOpen()).toEqual([false]);
  });

  it("ignore a release without a matching hold", () => {
    store.showToast(ADDED);
    vi.advanceTimersByTime(2_000);

    store.releaseToasts("pointer");
    vi.advanceTimersByTime(2_999);
    expect(isOpen()).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toEqual([false]);
  });
});

describe("closeToast and removeToast", () => {
  it("close once, then remove the toast after its exit", () => {
    store.showToast(ADDED);
    const { id } = store.currentToasts()[0]!;
    const changes = vi.fn();
    store.subscribe(changes);

    store.closeToast(id, false);
    store.closeToast(id, false);
    expect(changes).toHaveBeenCalledTimes(1);

    store.removeToast(id);
    expect(store.currentToasts()).toEqual([]);
  });
});
