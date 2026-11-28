// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { enableSwipeBack } from "./swipe-back";

let off = () => {};
afterEach(() => {
  off();
  down = [];
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

type At = {
  x: number;
  y?: number;
  t?: number;
  on?: Element;
  id?: number;
  /** Where the touch is on the device. The same as its place on the page unless the page itself slid. */
  screen?: number;
};
type Point = { identifier: number; clientX: number; clientY: number; screenX: number };

/** The fingers on the glass. */
let down: Point[] = [];

/** t is when the touch happened (ms), which is what the speed is read from. id is which finger. */
function touch(type: string, { x, y = 300, t = 0, on, id = 0, screen = x }: At) {
  const event = new Event(type, { cancelable: true, bubbles: true });
  const point = { identifier: id, clientX: x, clientY: y, screenX: screen };
  down = down.filter((p) => p.identifier !== id);
  if (type !== "touchend") down.push(point);
  Object.defineProperty(event, "timeStamp", { value: t });
  Object.assign(event, { touches: [...down], changedTouches: [point] });
  (on ?? document.body).dispatchEvent(event);
  return event;
}

/** Drags slowly, over a second, from one place to another and lets go. */
function drag(from: At, to: At) {
  const first = touch("touchstart", from);
  const mid = { x: (from.x + to.x) / 2, y: ((from.y ?? 300) + (to.y ?? 300)) / 2 };
  touch("touchmove", { ...mid, t: 500, on: from.on });
  const move = touch("touchmove", { ...to, t: 1000, on: from.on });
  touch("touchend", { ...to, t: 1000, on: from.on });
  return { first, move };
}

/** How many pages the tab holds. */
function tab(length: number) {
  vi.spyOn(window.history, "length", "get").mockReturnValue(length);
}

/** A tab with a page behind this one, counted the way a browser with no Navigation API has it counted. */
function setup() {
  tab(2);
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });
  return back;
}

const band = () => document.querySelector("[aria-hidden]") as HTMLElement;
const showing = () => band() && getComputedStyle(band()).display !== "none";

test("dragging right from the middle of the page goes back, and the drag does not scroll the page", () => {
  const back = setup();

  const { first, move } = drag({ x: 150 }, { x: 290 });

  expect(first.defaultPrevented).toBe(false);
  expect(move.defaultPrevented).toBe(true);
  expect(back).toHaveBeenCalledTimes(1);
});

test("the lifted edge follows the finger and the chevron comes up to full strength at the commit point", () => {
  setup();

  touch("touchstart", { x: 150 });
  touch("touchmove", { x: 180, t: 100 });
  expect(showing()).toBe(true);
  expect(band().style.translate).toBe(`${30 - window.innerWidth}px 0`);
  expect(band().firstElementChild).toHaveProperty("style.color", "var(--fg-muted)");

  touch("touchmove", { x: 230, t: 200 });
  expect(band().firstElementChild).toHaveProperty("style.color", "var(--fg)");
  touch("touchend", { x: 230, t: 900 });
});

test("with reduced motion asked for, the lifted edge comes off at once instead of sliding away", () => {
  const back = setup();
  const sliding = drag({ x: 150 }, { x: 290 });
  expect(sliding.move.defaultPrevented).toBe(true);
  expect(showing()).toBe(true);

  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  drag({ x: 150 }, { x: 290 });

  expect(showing()).toBe(false);
  expect(back).toHaveBeenCalledTimes(2);
});

test("dragging left is left alone", () => {
  const back = setup();

  const { move } = drag({ x: 300 }, { x: 150 });

  expect(move.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
  expect(touch("touchstart", { x: window.innerWidth - 4 }).defaultPrevented).toBe(false);
});

test("a touch that starts at the left edge blocks Safari's gesture first", () => {
  setup();

  expect(touch("touchstart", { x: 4 }).defaultPrevented).toBe(true);
  expect(touch("touchstart", { x: 50 }).defaultPrevented).toBe(true);
  expect(touch("touchstart", { x: 70 }).defaultPrevented).toBe(false);
});

test("a taken touch that ends where it started presses that spot", () => {
  setup();
  const button = document.createElement("button");
  const clicked = vi.fn();
  button.addEventListener("click", clicked);
  document.body.append(button);

  const start = touch("touchstart", { x: 40, on: button });
  touch("touchend", { x: 40, t: 80, on: button });

  expect(start.defaultPrevented).toBe(true);
  expect(clicked).toHaveBeenCalledTimes(1);
});

test("a taken touch on an icon (svg) inside a button presses the button", () => {
  setup();
  const button = document.createElement("button");
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  button.append(icon);
  const clicked = vi.fn();
  button.addEventListener("click", clicked);
  document.body.append(button);

  touch("touchstart", { x: 40, on: icon });
  touch("touchend", { x: 40, t: 80, on: icon });

  expect(clicked).toHaveBeenCalledTimes(1);
});

test("a taken touch dragged up or down scrolls the page by hand", () => {
  const back = setup();
  const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});

  touch("touchstart", { x: 40, y: 500 });
  touch("touchmove", { x: 42, y: 470, t: 100 });
  touch("touchmove", { x: 42, y: 400, t: 200 });
  touch("touchend", { x: 42, y: 400, t: 600 });

  expect(scrollBy).toHaveBeenCalledWith(0, 70);
  expect(back).not.toHaveBeenCalled();
});

test("a thumb base landing on the edge mid-drag keeps the drag and blocks Safari's gesture", () => {
  const back = setup();

  touch("touchstart", { x: 30 });
  touch("touchmove", { x: 120, t: 300 });
  const palm = touch("touchstart", { x: 3, y: 500, t: 350, id: 1 });
  touch("touchmove", { x: 160, t: 600 });
  touch("touchend", { x: 3, y: 500, t: 700, id: 1 });
  expect(back).not.toHaveBeenCalled();
  touch("touchend", { x: 160, t: 800 });

  expect(palm.defaultPrevented).toBe(true);
  expect(back).toHaveBeenCalledTimes(1);
});

test("when Safari gets the gesture first and slides the page, the band comes off and back is not called again", () => {
  const back = setup();

  touch("touchstart", { x: 4 });
  touch("touchmove", { x: 20, t: 16 });
  expect(showing()).toBe(true);
  // The finger has gone 200px on the device while standing still on the page, which slid with it.
  touch("touchmove", { x: 22, screen: 200, t: 60 });
  expect(showing()).toBe(false);
  touch("touchend", { x: 22, screen: 300, t: 90 });

  expect(back).not.toHaveBeenCalled();
});

test("a short drag does not go back", () => {
  const back = setup();

  drag({ x: 150 }, { x: 190 });

  expect(back).not.toHaveBeenCalled();
});

test("a short drag goes back when it is flicked", () => {
  const back = setup();

  touch("touchstart", { x: 150 });
  touch("touchmove", { x: 190, t: 40 });
  touch("touchend", { x: 190, t: 40 });

  expect(back).toHaveBeenCalledTimes(1);
});

test("a touch that scrolls up or down is left alone", () => {
  const back = setup();

  const { move } = drag({ x: 150, y: 300 }, { x: 190, y: 600 });

  expect(move.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
});

test("a touch that starts in a text field is left alone", () => {
  const back = setup();
  const input = document.createElement("input");
  document.body.append(input);

  drag({ x: 150, on: input }, { x: 290 });

  expect(back).not.toHaveBeenCalled();
});

/**
 * A row that scrolls sideways, such as a shelf of products, with a photo in it. There is no layout in this
 * environment, so the row says how wide its content is, and scrollTo moves it at once.
 */
function sidewaysRow(scrollLeft = 0) {
  const row = document.createElement("ul");
  row.style.overflowX = "auto";
  Object.defineProperty(row, "scrollWidth", { value: 900 });
  Object.defineProperty(row, "clientWidth", { value: 300 });
  row.scrollLeft = scrollLeft;
  const scrollTo = vi.fn(({ left }: ScrollToOptions) => {
    row.scrollLeft = left ?? row.scrollLeft;
  });
  row.scrollTo = scrollTo as typeof row.scrollTo;
  const photo = document.createElement("img");
  row.append(photo);
  document.body.append(row);
  return { row, photo, scrollTo };
}

test("away from the edge, a row that can scroll back toward its start keeps a drag to the right", () => {
  const back = setup();
  const { photo } = sidewaysRow(120);

  const { first, move } = drag({ x: 100, on: photo }, { x: 290 });

  expect(first.defaultPrevented).toBe(false);
  expect(move.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
});

test("away from the edge, a drag to the left over a row is left to the row", () => {
  const back = setup();
  const { photo } = sidewaysRow(0);

  const { first, move } = drag({ x: 250, on: photo }, { x: 60 });

  expect(first.defaultPrevented).toBe(false);
  expect(move.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
});

test("a drag to the right over a photo in a row at its start goes back", () => {
  const back = setup();
  const { photo } = sidewaysRow(0);

  drag({ x: 100, on: photo }, { x: 290 });

  expect(back).toHaveBeenCalledTimes(1);
});

test("from the edge, a drag to the right over a row goes back even when the row has scrolled", () => {
  const back = setup();
  const { photo, row } = sidewaysRow(120);

  const { first } = drag({ x: 20, on: photo }, { x: 250 });

  expect(first.defaultPrevented).toBe(true);
  expect(back).toHaveBeenCalledTimes(1);
  expect(row.scrollLeft).toBe(120);
});

test("from the edge, a drag to the left over a row scrolls the row by hand and lets it rest on a snap point", () => {
  const back = setup();
  const { photo, row, scrollTo } = sidewaysRow(0);
  // Three cards 150 wide that snap to their start.
  row.replaceChildren(
    ...[0, 150, 300].map((left) => {
      const card = document.createElement("li");
      card.style.scrollSnapAlign = "start";
      card.getBoundingClientRect = () => ({ left: left - row.scrollLeft }) as DOMRect;
      return card;
    }),
  );
  row.firstElementChild?.append(photo);

  const first = touch("touchstart", { x: 50, on: photo });
  touch("touchmove", { x: 30, t: 500, on: photo });
  touch("touchmove", { x: 10, t: 1000, on: photo });
  expect(row.style.scrollSnapType).toBe("none");
  expect(row.scrollLeft).toBe(40);
  touch("touchend", { x: 10, t: 1000, on: photo });

  expect(first.defaultPrevented).toBe(true);
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
  expect(back).not.toHaveBeenCalled();
  row.dispatchEvent(new Event("scrollend"));
  expect(row.style.scrollSnapType).toBe("");
});
test("with nothing behind this page, the gesture is left to Safari", () => {
  tab(1);
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });

  const { first, move } = drag({ x: 4 }, { x: 200 });

  expect(first.defaultPrevented).toBe(false);
  expect(move.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
});

test("the pages that were already in the tab count", () => {
  tab(3);
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });

  drag({ x: 150 }, { x: 290 });

  expect(back).toHaveBeenCalledTimes(1);
});

test("a page the app pushed after this one came up counts too, without the gesture being started again", () => {
  tab(1);
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });
  expect(drag({ x: 150 }, { x: 290 }).move.defaultPrevented).toBe(false);

  // The reader followed a link inside the shop, which the router pushed onto the tab.
  vi.spyOn(window.history, "length", "get").mockReturnValue(2);

  drag({ x: 150 }, { x: 290 });

  expect(back).toHaveBeenCalledTimes(1);
});

test("where the place in the tab is unknown, a back that does not move is remembered", () => {
  vi.useFakeTimers();
  tab(4);
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });

  drag({ x: 150 }, { x: 290 });
  expect(back).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(600);
  const { move } = drag({ x: 150 }, { x: 290 });
  vi.useRealTimers();

  expect(move.defaultPrevented).toBe(false);
  expect(back).toHaveBeenCalledTimes(1);
});

test("the Navigation API has the last word on whether there is a page behind this one", () => {
  // The tab looks empty behind this page to the old reading, and the Navigation API says otherwise.
  tab(1);
  vi.stubGlobal("navigation", { canGoBack: true });
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });

  drag({ x: 150 }, { x: 290 });

  expect(back).toHaveBeenCalledTimes(1);
});

test("the Navigation API saying there is nothing behind this page leaves the gesture to Safari", () => {
  tab(9);
  vi.stubGlobal("navigation", { canGoBack: false });
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });

  const { first, move } = drag({ x: 4 }, { x: 200 });

  expect(first.defaultPrevented).toBe(false);
  expect(move.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
});

test("without canGoBack, the Navigation API entry's place in the list answers instead", () => {
  tab(1);
  vi.stubGlobal("navigation", { currentEntry: { index: 2 } });
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });
  drag({ x: 150 }, { x: 290 });
  expect(back).toHaveBeenCalledTimes(1);
  off();

  vi.stubGlobal("navigation", { currentEntry: { index: 0 } });
  const first = vi.fn();
  off = enableSwipeBack({ back: first, force: true });
  drag({ x: 150 }, { x: 290 });
  expect(first).not.toHaveBeenCalled();
});

test("an entry the Navigation API cannot place falls back to counting the tab", () => {
  tab(3);
  vi.stubGlobal("navigation", { currentEntry: { index: -1 } });
  const back = vi.fn();
  off = enableSwipeBack({ back, force: true });

  drag({ x: 150 }, { x: 290 });

  expect(back).toHaveBeenCalledTimes(1);
});
