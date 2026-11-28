/**
 * iOS "swipe sideways to go back", handled by the page instead of by Safari.
 *
 * Safari's own gesture keeps a screenshot of the old page on top until its transition ends, about half a
 * second, and paints nothing new underneath; a page cannot shorten that. So the touch that would start it is
 * taken first, Safari's gesture is blocked, and the router's back() runs the moment the finger lifts. The
 * gesture then takes the same path, and draws at the same speed, as the back links inside the app.
 *
 * Nothing is intercepted when there is no page to go back to, which is what Safari does there as well.
 * Android is left alone: it has a system back gesture of its own.
 */

/**
 * A touch that lands within this far of the left edge is taken the moment it lands, so that Safari never
 * starts its gesture. A thumb coming in from off-screen leaves its first print well inside the edge and
 * Safari still counts it, so the band is a thumb wide. The browser hands no taps or scrolls to a touch we
 * took, so this file does both of those by hand below.
 */
const EDGE = 56;
/** How much a hand-rolled scroll slows per millisecond after the finger lifts. iOS uses the same figure. */
const GLIDE = 0.998;
/** The touch has to travel this far before it counts as a sideways drag or as a scroll. */
const SLOP = 10;
/** Drag this far and let go to go back. */
const COMMIT = 72;
/** A flick goes back from a shorter drag. The speed is px/ms. */
const FLICK = { distance: 30, speed: 0.6 };
/** The whole page has slid sideways this far: Safari got the gesture in first. */
const TAKEN = 24;
/** Past the commit point the band follows the finger at this rate, so a long drag leaves no wide empty edge. */
const RESIST = 0.2;

/** The device this gesture is for. */
export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** The two fields of the Navigation API we ask about. Neither is in lib.dom yet. */
interface NavigationLike {
  canGoBack?: boolean;
  currentEntry?: { index?: number } | null;
}

/**
 * Whether the session has an entry behind this one, as far as the Navigation API knows, or null where the
 * browser has no Navigation API or the current entry is not in its list. A cross-origin page in between
 * leaves the index at -1, and the fallback below reads that case better than an index of 0 would.
 */
function navigationCanGoBack(): boolean | null {
  const nav = (window as Window & { navigation?: NavigationLike }).navigation;
  if (!nav) return null;
  if (typeof nav.canGoBack === "boolean") return nav.canGoBack;
  const index = nav.currentEntry?.index;
  return typeof index === "number" && index >= 0 ? index > 0 : null;
}

/** Leave the touch alone where dragging is someone else's job: a text field, an embedded frame, an editable region. */
function ownsTouch(target: EventTarget | null) {
  return target instanceof Element && target.closest('input, textarea, select, iframe, [contenteditable="true"]') !== null;
}

/** The nearest box around the target that scrolls sideways: a shelf of products, the category menu, a gallery. */
function sidewaysScroller(target: EventTarget | null): HTMLElement | null {
  for (let el = target instanceof Element ? target : null; el; el = el.parentElement) {
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === "auto" || overflow === "scroll") return el;
    }
  }
  return null;
}

/** Where a row would come to rest, in scrollLeft, on each item that snaps to its start along the row. */
function snapPoints(row: HTMLElement) {
  const box = row.getBoundingClientRect();
  const padding = Number.parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0;
  const max = row.scrollWidth - row.clientWidth;
  return Array.from(row.children)
    // The value is "<block> <inline>", or one keyword for both; the row scrolls on the inline axis.
    .filter((item) => getComputedStyle(item).scrollSnapAlign.endsWith("start"))
    .map((item) => item.getBoundingClientRect().left - box.left - row.clientLeft + row.scrollLeft - padding)
    .map((left) => Math.min(max, Math.max(0, left)));
}

/**
 * Lets a row that the finger scrolled by hand come to rest the way the browser would have left it: carried on
 * by the flick, then onto the nearest snap point. Snapping is off while the finger scrolls, or every step
 * would jump to a snap point, and it comes back once the row has stopped on one.
 */
function settle(row: HTMLElement, speed: number) {
  const max = row.scrollWidth - row.clientWidth;
  const carried = Math.min(max, Math.max(0, row.scrollLeft + speed / (1 - GLIDE)));
  const points = snapPoints(row);
  const left = points.reduce((best, point) => (Math.abs(point - carried) < Math.abs(best - carried) ? point : best), points[0] ?? carried);
  const restore = () => {
    row.style.scrollSnapType = "";
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    row.scrollTo({ left, behavior: "instant" });
    restore();
    return;
  }
  row.scrollTo({ left, behavior: "smooth" });
  row.addEventListener("scrollend", restore, { once: true });
  // A row already resting where it lands sends no scrollend.
  window.setTimeout(restore, 1000);
}

/**
 * The one thing the gesture draws: the page's left edge lifts and the ground of the page behind it slides in
 * under the finger, with a chevron at the edge that turns from grey to full strength once a release would go
 * back. The page itself is not touched, so a payment frame or a video on it keeps running.
 */
function createEdgePeel() {
  const band = document.createElement("div");
  band.setAttribute("aria-hidden", "true");
  // The band is as wide as the viewport and starts off-screen to the left, so only its `translate` changes
  // per frame and the hairline and the shadow keep the size they were drawn at.
  band.style.cssText =
    "position:fixed;inset:0;z-index:200;display:none;translate:-100% 0;pointer-events:none;" +
    "background:var(--bg);border-inline-end:1px solid var(--line);" +
    "box-shadow:0.25rem 0 1.5rem -0.5rem rgb(0 0 0 / 0.25)";
  const chevron = document.createElement("span");
  chevron.textContent = "\u2039";
  // Rides the band's leading edge, at the height of the finger.
  chevron.style.cssText =
    "position:absolute;right:0.875rem;translate:0 -50%;font:400 1.5rem/1 var(--font-sans);color:var(--fg-muted)";
  band.append(chevron);
  document.body.append(band);

  const hide = () => {
    for (const animation of band.getAnimations()) animation.cancel();
    band.style.display = "none";
  };
  const place = (width: number, y: number) => {
    band.style.translate = `${width - window.innerWidth}px 0`;
    chevron.style.top = `${y}px`;
  };

  return {
    /** The drag has started. y is the height of the finger. */
    start(y: number) {
      hide();
      place(0, y);
      band.style.display = "block";
    },
    /** dx is how far the finger has come, y is where it is now. */
    draw(dx: number, y: number) {
      place(Math.min(dx, COMMIT) + Math.max(0, dx - COMMIT) * RESIST, y);
      chevron.style.color = dx >= COMMIT ? "var(--fg)" : "var(--fg-muted)";
    },
    /**
     * The finger is up. On the way back the band covers the page while the page behind it paints underneath;
     * otherwise the lifted edge slides back out.
     */
    leave(go: boolean) {
      const slide = band.animate(
        { translate: [band.style.translate, go ? "0px 0" : "-100% 0"] },
        // The curve of the --ease-out token, which the rest of the shop moves on.
        { duration: go ? 240 : 160, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
      );
      slide.finished.then(hide, () => {});
    },
    hide,
    remove() {
      hide();
      band.remove();
    },
  };
}

export interface SwipeBackOptions {
  /** Where a committed drag goes. The Next router's back(), so the gesture lands where the in-page back links land. */
  back: () => void;
  /** Run off iOS too. For tests. */
  force?: boolean;
}

/** Starts the gesture and returns the call that takes it back off again. */
export function enableSwipeBack({ back, force = false }: SwipeBackOptions) {
  if (!force && !isIOS()) return () => {};

  const peel = createEdgePeel();

  /** The URL where back() did nothing. Any other URL is worth a try. */
  let deadEnd: string | null = null;
  let probe = 0;

  /**
   * Whether there is a page behind this one. It matches Safari: where there is none, a drag does nothing.
   *
   * The Navigation API answers outright. Where it is missing, the tab's own list is counted, and counted when
   * the finger lands rather than when the page loaded, because every page the router pushes afterwards is a
   * page behind this one. A list of two or more is taken as a yes; it can still be wrong, when the reader has
   * gone back and the rest of the list sits ahead of this page, so a back() that does not move is remembered
   * and that URL is left to Safari from then on.
   */
  const canGoBack = () => {
    const known = navigationCanGoBack();
    if (known !== null) return known;
    if (deadEnd === location.href) return false;
    return window.history.length > 1;
  };
  const goBack = () => {
    const from = location.href;
    clearTimeout(probe);
    probe = window.setTimeout(() => {
      if (location.href === from) deadEnd = from;
    }, 500);
    back();
  };

  /**
   * watch: sideways or scroll is still open. drag: going back. scroll: scrolling the page under a touch we
   * took, by hand. pan: scrolling the row under a touch we took sideways, by hand.
   */
  let phase: "idle" | "watch" | "drag" | "scroll" | "pan" = "idle";
  /** Whether this touch was taken the moment it landed, in which case its taps and scrolls are ours to deal with. */
  let captured = false;
  let target: EventTarget | null = null;
  /** The row that scrolls sideways under the finger, if there is one. */
  let row: HTMLElement | null = null;
  /** The id of the finger being followed. */
  let finger = -1;
  let lastY = 0;
  /** The speed of a hand-rolled scroll (px/ms) and the frame that keeps it rolling after the finger lifts. */
  let glideSpeed = 0;
  let gliding = 0;
  let start = { x: 0, y: 0 };
  /** Where the touch landed on the device, which is how the page sliding as a whole shows up. */
  let startScreenX = 0;
  let dx = 0;
  let speed = 0;
  let last = { x: 0, t: 0 };

  const glide = (since: number) => {
    gliding = requestAnimationFrame((now) => {
      const dt = Math.min(now - since, 32);
      glideSpeed *= GLIDE ** dt;
      if (Math.abs(glideSpeed) < 0.02) return;
      window.scrollBy(0, glideSpeed * dt);
      glide(now);
    });
  };

  const atEdge = (touch: Touch) => touch.clientX <= EDGE;
  /** Picks out the finger being followed, so a second one on the glass does not confuse it. */
  const mine = (event: TouchEvent) => Array.from(event.touches).find((t) => t.identifier === finger);

  const onStart = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    // Something else landed while a finger is already being followed; a stretched thumb puts its base on the
    // edge. Keep following the first one, and only keep Safari from starting its gesture on the new touch.
    if (phase !== "idle" || event.touches.length !== 1) {
      if (canGoBack() && atEdge(touch)) event.preventDefault();
      return;
    }
    cancelAnimationFrame(gliding);
    if (!canGoBack()) return;
    if (ownsTouch(event.target)) return;
    // A touch that starts at the edge has to be blocked here, or Safari starts its own gesture on it. That
    // holds over a photo in a row that scrolls sideways too: the edge belongs to going back, as it does in
    // Safari, and the row is scrolled by hand when the finger goes left instead.
    const edge = atEdge(touch);
    const scroller = sidewaysScroller(event.target);
    // Away from the edge, a row that can still scroll back toward its start keeps the touch, since a drag to
    // the right there scrolls it. A row already at its start has nothing to do with that drag, so it goes back.
    if (!edge && scroller && scroller.scrollLeft > 0) return;
    finger = touch.identifier;
    captured = edge;
    row = scroller;
    if (captured) event.preventDefault();
    target = event.target;
    lastY = touch.clientY;
    glideSpeed = 0;
    phase = "watch";
    start = { x: touch.clientX, y: touch.clientY };
    startScreenX = touch.screenX;
    dx = 0;
    speed = 0;
    last = { x: touch.clientX, t: event.timeStamp };
  };

  const onMove = (event: TouchEvent) => {
    const touch = phase === "idle" ? undefined : mine(event);
    if (!touch) return;
    const { clientX: x, clientY: y } = touch;
    if (phase === "scroll") {
      const dt = event.timeStamp - last.t;
      if (dt > 0) glideSpeed = (lastY - y) / dt;
      window.scrollBy(0, lastY - y);
      lastY = y;
      last = { x, t: event.timeStamp };
      return;
    }
    if (phase === "pan" && row) {
      const dt = event.timeStamp - last.t;
      if (dt > 0) glideSpeed = (last.x - x) / dt;
      // Instant, so a row that scrolls smoothly for its buttons still keeps up with the finger.
      row.scrollTo({ left: row.scrollLeft + last.x - x, behavior: "instant" });
      last = { x, t: event.timeStamp };
      return;
    }
    if (phase === "watch") {
      const moved = { x: Math.abs(x - start.x), y: Math.abs(y - start.y) };
      if (moved.x < SLOP && moved.y < SLOP) return;
      // Sideways to the left over a row, on a touch we took: the row would have scrolled, so it scrolls by hand.
      if (captured && row && x < start.x && moved.x > moved.y * 1.2) {
        phase = "pan";
        glideSpeed = 0;
        row.style.scrollSnapType = "none";
        row.scrollTo({ left: row.scrollLeft + start.x - x, behavior: "instant" });
        last = { x, t: event.timeStamp };
        return;
      }
      // Mostly vertical, or sideways the other way, is not a back gesture. A touch we took is scrolled by
      // hand from here on; one the browser still owns is handed back and left alone.
      if (moved.x <= moved.y * 1.2 || x <= start.x) {
        phase = captured ? "scroll" : "idle";
        lastY = y;
        last = { x, t: event.timeStamp };
        return;
      }
      phase = "drag";
      peel.start(start.y);
    }
    // A very fast drag from the edge sometimes beats our answer and Safari starts its gesture anyway (on an
    // iPhone the answer took 24-34ms, by which time the finger had passed 10px). The page then slides with
    // the finger, so the touch has moved on the device while standing still on the page. Safari is already
    // going back, so the band comes off and the finger is let go; moving too would go back twice.
    if (touch.screenX - startScreenX - (x - start.x) > TAKEN) {
      phase = "idle";
      peel.hide();
      return;
    }
    // Keep the page from scrolling under the drag.
    if (event.cancelable) event.preventDefault();
    const dt = event.timeStamp - last.t;
    if (dt > 0) speed = (x - last.x) / dt;
    last = { x, t: event.timeStamp };
    dx = Math.max(0, x - start.x);
    peel.draw(dx, y);
  };

  const onEnd = (event: TouchEvent) => {
    // Some other finger came off. Keep following this one.
    if (mine(event)) return;
    const was = phase;
    phase = "idle";
    if (was === "pan" && row) {
      // A finger held still before lifting means no flick.
      settle(row, event.timeStamp - last.t < 80 ? glideSpeed : 0);
      return;
    }
    if (was === "scroll") {
      // A finger held still before lifting means no glide.
      if (event.timeStamp - last.t < 80) glide(performance.now());
      return;
    }
    // A touch we took that ended where it started is a tap, and the browser makes no press out of it, so we
    // press it ourselves. An icon (svg) cannot be pressed, so the button or link around it is pressed instead.
    if (was === "watch" && captured && target instanceof Element) {
      let el: Element | null = target;
      while (el && !(el instanceof HTMLElement)) el = el.parentElement;
      el?.click();
    }
    if (was !== "drag") return;
    const go = dx >= COMMIT || (dx >= FLICK.distance && speed >= FLICK.speed);
    // Asked each time, so a reader who turns motion off part way through is taken at their word. The drag
    // itself still follows the finger: that is the page answering a touch, not motion of its own.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) peel.hide();
    else peel.leave(go);
    if (go) goBack();
  };

  const onCancel = (event: TouchEvent) => {
    if (mine(event)) return;
    const was = phase;
    phase = "idle";
    if (was === "drag") peel.leave(false);
    if (was === "pan" && row) settle(row, 0);
  };

  // A late answer loses the gesture to Safari, so this listens before anyone else: capture, or React and a
  // link's prefetching run first.
  window.addEventListener("touchstart", onStart, { passive: false, capture: true });
  window.addEventListener("touchmove", onMove, { passive: false });
  window.addEventListener("touchend", onEnd);
  window.addEventListener("touchcancel", onCancel);
  return () => {
    window.removeEventListener("touchstart", onStart, { capture: true });
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onEnd);
    window.removeEventListener("touchcancel", onCancel);
    clearTimeout(probe);
    cancelAnimationFrame(gliding);
    peel.remove();
  };
}
