"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { announce } from "@/components/LiveRegion";
import styles from "./Toaster.module.css";

interface Toast {
  id: number;
  message: string;
  action?: { href: string; label: string };
  returnFocusTo: Element | null;
}

const NONE: readonly Toast[] = [];
let toasts: readonly Toast[] = NONE;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows one persistent confirmation. It stays until the user closes it or a newer one replaces it. */
export function showToast(message: string, action?: Toast["action"]) {
  toasts = [{ id: nextId++, message, action, returnFocusTo: document.activeElement }];
  emit();
  const spoken = action ? `${message} ${action.label} 링크가 있습니다.` : message;
  const doc = document as Document & { ariaNotify?: (text: string) => void };
  if (doc.ariaNotify) doc.ariaNotify(spoken);
  else announce(spoken);
}

function dismiss(toast: Toast, hadFocus: boolean) {
  toasts = toasts.filter((item) => item.id !== toast.id);
  emit();
  if (hadFocus && toast.returnFocusTo instanceof HTMLElement && toast.returnFocusTo.isConnected) {
    toast.returnFocusTo.focus();
  }
}

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts, () => NONE);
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
        if (event.newState === "closed") dismiss(toast, event.currentTarget.contains(document.activeElement));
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
