"use client";

import { useEffect, useId, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react";
import buttonStyles from "@/components/button.module.css";
import { announce } from "@/components/announce";
import { AlertIcon } from "@/components/icons";
import notice from "@/components/notice.module.css";
import { BusyLabel } from "@/components/BusyLabel";
import { formatCount } from "@/lib/format";
import { sessionEndedHref } from "@/lib/safe-next";
import { feedReducer, startFeed, type FeedPage, type FeedStatus } from "./feedReducer";
import { forgetTraversal, readSnapshot, saveSnapshot } from "./feedSnapshot";
import styles from "./ResponsiveList.module.css";

interface Identified {
  id: string;
}

export interface ResponsiveListProps<T extends Identified> {
  /** Identifies the list and its start page. A new key resets the feed. */
  listKey: string;
  /** A /bff URL; the feed adds ?page=N (1-based). */
  endpoint: string;
  firstPage: FeedPage<T>;
  renderItem: (item: T, index: number) => ReactNode;
  /** Server-rendered page links, shown from 48em up. */
  pagination: ReactNode;
  /** The item noun used in announcements, for example "상품". */
  noun: string;
  empty: ReactNode;
  listClassName?: string;
}

async function fetchPage<T>(endpoint: string, page: number, signal: AbortSignal): Promise<FeedPage<T>> {
  const url = new URL(endpoint, location.href);
  url.searchParams.set("page", String(page));
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  // The session ended while the list was open (the order list): retrying cannot help, logging in can.
  if (response.status === 401) {
    location.assign(sessionEndedHref(`${location.pathname}${location.search}`));
    return new Promise<never>(() => {});
  }
  if (!response.ok) throw new Error(`GET ${url.pathname} answered ${response.status}`);
  return (await response.json()) as FeedPage<T>;
}

/**
 * One list for desktop and mobile. CSS decides which controls show: page links from 48em,
 * otherwise an IntersectionObserver sentinel plus a "더 보기" button that append the next page.
 */
export function ResponsiveList<T extends Identified>({
  listKey,
  endpoint,
  firstPage,
  renderItem,
  pagination,
  noun,
  empty,
  listClassName,
}: ResponsiveListProps<T>) {
  const [restored] = useState(() => readSnapshot<T>(listKey));
  const [state, dispatch] = useReducer(feedReducer<T>, undefined, () => restored?.state ?? startFeed(listKey, firstPage));
  if (state.query !== listKey) dispatch({ type: "RESET", query: listKey, firstPage });

  const { status, generation, lastPage, items, totalElements } = state;
  const endId = useId();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const moreButtonFocused = useRef(false);
  const shownBefore = useRef(items.length);

  useLayoutEffect(() => {
    forgetTraversal();
    if (restored) window.scrollTo(0, restored.scrollY);
  }, [restored]);

  // Save on any click on the page, not only inside the list: a shelf card, the banner or the header also leave
  // the page, and a snapshot left from an earlier visit would otherwise bring the list back to that old spot.
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });
  useEffect(() => {
    const save = () => saveSnapshot(latest.current, window.scrollY);
    document.addEventListener("click", save, { capture: true });
    return () => document.removeEventListener("click", save, { capture: true });
  }, []);

  useEffect(() => {
    if (status !== "loading") return;
    const controller = new AbortController();
    fetchPage<T>(endpoint, lastPage + 1, controller.signal)
      .then((page) => dispatch({ type: "LOADED", generation, ...page }))
      .catch(() => {
        if (!controller.signal.aborted) dispatch({ type: "FAILED", generation });
      });
    return () => controller.abort();
  }, [status, generation, lastPage, endpoint]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (status !== "idle" || !sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) dispatch({ type: "LOAD_MORE" });
      },
      { rootMargin: "0px 0px 400px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [status, lastPage]);

  useEffect(() => {
    const shown = items.length;
    if (shown > shownBefore.current) {
      announce(
        status === "exhausted"
          ? `${noun} ${formatCount(shown)}개를 모두 표시했습니다.`
          : `${noun} ${formatCount(shown)}개 표시 중, 전체 ${formatCount(totalElements)}개.`,
      );
    }
    shownBefore.current = shown;
    if (status === "exhausted" && moreButtonFocused.current) {
      moreButtonFocused.current = false;
      endRef.current?.focus();
    }
  }, [items.length, status, totalElements, noun]);

  if (items.length === 0) return <>{empty}</>;

  return (
    <div className={styles.root}>
      <a href={`#${endId}`} className={`visually-hidden ${styles.skip}`}>
        {noun} 목록 건너뛰기
      </a>
      <ul role="list" className={listClassName}>
        {items.map((item, index) => (
          <li key={item.id}>{renderItem(item, index)}</li>
        ))}
      </ul>

      <div className={styles.pagination}>{pagination}</div>

      <div className={styles.feedControls}>
        {status === "idle" ? <div ref={sentinelRef} className={styles.sentinel} /> : null}
        {status === "error" ? (
          <p role="alert" className={`${notice.notice} ${notice.error}`}>
            <AlertIcon />
            <span>{noun}을 더 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</span>
          </p>
        ) : null}
        {status === "exhausted" ? (
          <p ref={endRef} tabIndex={-1} className={styles.end}>
            마지막 {noun}입니다. 전체 {formatCount(totalElements)}개를 모두 봤습니다.
          </p>
        ) : (
          <button
            type="button"
            className={MORE_BUTTON[status].className}
            aria-disabled={status === "loading" ? true : undefined}
            onFocus={() => (moreButtonFocused.current = true)}
            onBlur={() => (moreButtonFocused.current = false)}
            onClick={() => dispatch({ type: status === "error" ? "RETRY" : "LOAD_MORE" })}
          >
            <BusyLabel busy={status === "loading"} busyLabel="불러오는 중">
              {MORE_BUTTON[status].label}
            </BusyLabel>
          </button>
        )}
      </div>
      <span id={endId} tabIndex={-1} />
    </div>
  );
}

const moreButton = `${buttonStyles.button} ${buttonStyles.block}`;

/** The "더 보기" button in each state that shows it. After a failed load it is the page's one recovery action. */
const MORE_BUTTON = {
  idle: { className: moreButton, label: "더 보기" },
  loading: { className: moreButton, label: "불러오는 중…" },
  error: { className: `${moreButton} ${buttonStyles.primary}`, label: "다시 시도" },
} satisfies Record<Exclude<FeedStatus, "exhausted">, { className: string; label: string }>;
