"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronIcon } from "@/components/icons";
import styles from "./home.module.css";

/** How close to an end counts as being at it, in CSS pixels. Fractional scroll positions never reach 0 exactly. */
const EDGE = 2;

/** Where each card starts, measured from the track's own scroll origin. */
function cardStarts(track: HTMLElement): number[] {
  const origin = track.getBoundingClientRect().left - track.scrollLeft;
  return Array.from(track.children, (card) => Math.round(card.getBoundingClientRect().left - origin));
}

/**
 * Scrolls one screenful and lands on a card start, so the row never stops mid-card. The scroll follows the
 * track's own `scroll-behavior`, which is smooth only where motion is welcome.
 */
function step(track: HTMLElement, direction: 1 | -1) {
  const starts = cardStarts(track);
  const first = starts[0];
  if (first === undefined) return;
  const wanted = track.scrollLeft + direction * track.clientWidth;
  const nearest = starts.reduce((best, start) => (Math.abs(start - wanted) < Math.abs(best - wanted) ? start : best), first);
  const beyond =
    direction > 0
      ? starts.find((start) => start > track.scrollLeft + EDGE)
      : starts.findLast((start) => start < track.scrollLeft - EDGE);
  // A screenful that lands back where we are (a card wider than the track) still has to move one card.
  track.scrollTo({ left: Math.abs(nearest - track.scrollLeft) < EDGE ? (beyond ?? track.scrollLeft) : nearest });
}

/**
 * The row's previous and next buttons, shown from 48em up. They only start a scroll; the ends are read back
 * from the track's real scroll position, so a swipe and a click leave the buttons saying the same thing.
 */
export function ShelfControls({ trackId, title }: { trackId: string; title: string }) {
  // null until the track has been measured. The buttons are drawn from the first render but kept invisible
  // until then, so a reader without JavaScript never sees two dead buttons, and their arrival does not make the
  // title row taller: that pushed the page down after a restored scroll, a little more on every back.
  const [ends, setEnds] = useState<{ start: boolean; end: boolean } | null>(null);
  const previous = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const track = document.getElementById(trackId);
    if (!track) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      setEnds({
        start: track.scrollLeft <= EDGE,
        end: track.scrollLeft >= track.scrollWidth - track.clientWidth - EDGE,
      });
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(read);
    };
    read();
    track.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(read);
    observer.observe(track);
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [trackId]);

  // A button that goes disabled under the finger would drop focus out of the row, so focus moves to its pair.
  useEffect(() => {
    if (!ends) return;
    if (ends.start && document.activeElement === previous.current) next.current?.focus();
    if (ends.end && document.activeElement === next.current) previous.current?.focus();
  }, [ends]);

  const scroll = (direction: 1 | -1) => {
    const track = document.getElementById(trackId);
    if (track) step(track, direction);
  };

  return (
    <div className={styles.controls} data-unmeasured={ends ? undefined : ""}>
      <button
        ref={previous}
        type="button"
        className={styles.control}
        disabled={ends?.start ?? true}
        aria-label={`${title} 이전 상품`}
        onClick={() => scroll(-1)}
      >
        <ChevronIcon towards="start" />
      </button>
      <button
        ref={next}
        type="button"
        className={styles.control}
        disabled={ends?.end ?? true}
        aria-label={`${title} 다음 상품`}
        onClick={() => scroll(1)}
      >
        <ChevronIcon towards="end" />
      </button>
    </div>
  );
}
