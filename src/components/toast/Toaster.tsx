"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { currentToasts, dismissToast, noToasts, subscribe, type Toast } from "./toast-store";
import styles from "./Toaster.module.css";

export function Toaster() {
  const list = useSyncExternalStore(subscribe, currentToasts, noToasts);
  return (
    <div role="region" aria-label="알림" className={styles.region}>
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
        if (node && !node.matches(":popover-open")) node.showPopover();
      }}
      onToggle={(event) => {
        if (event.newState === "closed") dismissToast(toast, event.currentTarget.contains(document.activeElement));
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
    </div>
  );
}
