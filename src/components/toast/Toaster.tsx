"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import { useEffect, useSyncExternalStore } from "react";
import {
  closeToast,
  currentToasts,
  holdToasts,
  noToasts,
  releaseToasts,
  removeToast,
  subscribe,
  type Toast,
} from "./toast-store";
import styles from "./Toaster.module.css";

/** The one toast region. Pointer, focus or a hidden page pauses the timer of the toast inside it. */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, currentToasts, noToasts);

  useEffect(() => {
    const syncVisibility = () => (document.hidden ? holdToasts("hidden") : releaseToasts("hidden"));
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  return (
    <div
      role="region"
      aria-label="알림"
      className={styles.region}
      onPointerEnter={() => holdToasts("pointer")}
      onPointerLeave={() => releaseToasts("pointer")}
      onFocus={() => holdToasts("focus")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) releaseToasts("focus");
      }}
    >
      {list.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const id = `toast-${toast.id}`;
  return (
    <div
      id={id}
      popover="manual"
      className={styles.toast}
      ref={(node) => {
        if (!node) return;
        const shown = node.matches(":popover-open");
        if (toast.open && !shown) {
          node.showPopover();
          const opener = toast.returnFocusTo;
          if (opener instanceof HTMLElement && opener !== document.body) opener.scrollIntoView({ block: "nearest" });
        }
        if (!toast.open && shown) node.hidePopover();
      }}
      onToggle={async (event) => {
        if (event.newState !== "closed") return;
        const node = event.currentTarget;
        closeToast(toast.id, node.contains(document.activeElement));
        await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
        removeToast(toast.id);
      }}
    >
      <p className={styles.message}>{toast.message}</p>
      {toast.action ? (
        <Link href={toast.action.href} className={styles.action}>
          {toast.action.label}
        </Link>
      ) : null}
      <button type="button" className={styles.close} popoverTarget={id} popoverTargetAction="hide">
        닫기
      </button>
      {/* The time left, as a line along the bottom edge that runs out with the timer and stops when it stops. */}
      {toast.duration !== null ? (
        <span
          aria-hidden="true"
          className={styles.progress}
          data-paused={toast.paused || undefined}
          style={{ animationDuration: `${toast.duration}ms` }}
        />
      ) : null}
    </div>
  );
}
