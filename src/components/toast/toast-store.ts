import { announce } from "@/components/announce";

export type ToastTone = "success" | "info" | "error";

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
  action?: { href: string; label: string };
  returnFocusTo: Element | null;
  /** False once the timer ran out or the user closed it. The Toaster then plays the exit and calls removeToast. */
  open: boolean;
  /** How long it stays, in ms, or null when it stays until closed. The progress bar runs this long. */
  duration: number | null;
  /** True while the timer is held (pointer, focus or a hidden page); the progress bar holds with it. */
  paused: boolean;
}

/** What pauses a running timer: the pointer or focus is in the toast region, or the page is hidden. */
export type ToastHold = "pointer" | "focus" | "hidden";

/**
 * How long a toast stays: 1 s to notice it plus 200 ms per visible character (5 characters a second,
 * a slow reading pace), and never less than 5 s. Error toasts stay until the user closes them.
 */
export function toastDuration(tone: ToastTone, visibleText: string): number | null {
  if (tone === "error") return null;
  const characters = visibleText.replace(/\s/g, "").length;
  return Math.max(5_000, 1_000 + characters * 200);
}

interface Timer {
  toastId: number;
  remaining: number;
  startedAt: number;
  handle: ReturnType<typeof setTimeout> | undefined;
  holds: Set<ToastHold>;
}

const NONE: readonly Toast[] = [];
let toasts: readonly Toast[] = NONE;
let timer: Timer | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentToasts = () => toasts;
export const noToasts = () => NONE;

function run(running: Timer) {
  running.startedAt = Date.now();
  running.handle = setTimeout(() => closeToast(running.toastId, false), running.remaining);
}

function stopTimer() {
  clearTimeout(timer?.handle);
  timer = null;
}

/** Shows one confirmation, replacing any older one. Success and info toasts close on a timer; errors stay. */
export function showToast(message: string, options: { tone?: ToastTone; action?: Toast["action"] } = {}) {
  const { tone = "success", action } = options;
  const duration = toastDuration(tone, action ? `${message} ${action.label}` : message);
  const hidden = document.visibilityState === "hidden";
  const toast: Toast = {
    id: nextId++,
    tone,
    message,
    action,
    returnFocusTo: document.activeElement,
    open: true,
    duration,
    paused: duration !== null && hidden,
  };
  stopTimer();
  toasts = [toast];
  if (duration !== null) {
    timer = { toastId: toast.id, remaining: duration, startedAt: 0, handle: undefined, holds: new Set() };
    if (hidden) timer.holds.add("hidden");
    else run(timer);
  }
  emit();
  const spoken = action ? `${message} 알림에 링크가 있습니다.` : message;
  const doc = document as Document & { ariaNotify?: (text: string) => void };
  if (doc.ariaNotify) doc.ariaNotify(spoken);
  else announce(spoken);
}

function setPaused(id: number, paused: boolean) {
  toasts = toasts.map((item) => (item.id === id ? { ...item, paused } : item));
  emit();
}

/** Pauses the timer and keeps the time left. Holds stack: the timer runs again once every hold is released. */
export function holdToasts(reason: ToastHold) {
  if (!timer || timer.holds.has(reason)) return;
  if (timer.holds.size === 0) {
    clearTimeout(timer.handle);
    timer.remaining -= Date.now() - timer.startedAt;
    setPaused(timer.toastId, true);
  }
  timer.holds.add(reason);
}

export function releaseToasts(reason: ToastHold) {
  if (!timer || !timer.holds.delete(reason)) return;
  if (timer.holds.size === 0) {
    run(timer);
    setPaused(timer.toastId, false);
  }
}

/** Starts the exit and stops the timer. Returns focus to the control that showed the toast when focus was inside it. */
export function closeToast(id: number, hadFocus: boolean) {
  const toast = toasts.find((item) => item.id === id);
  if (!toast?.open) return;
  if (timer?.toastId === id) stopTimer();
  toasts = toasts.map((item) => (item.id === id ? { ...item, open: false } : item));
  emit();
  if (hadFocus && toast.returnFocusTo instanceof HTMLElement && toast.returnFocusTo.isConnected) {
    toast.returnFocusTo.focus();
  }
}

/** Drops a closed toast once its exit has played. */
export function removeToast(id: number) {
  toasts = toasts.filter((item) => item.id !== id);
  emit();
}
