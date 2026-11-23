import { announce } from "@/components/announce";

export interface Toast {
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

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentToasts = () => toasts;
export const noToasts = () => NONE;

/** Shows one persistent confirmation. It stays until the user closes it or a newer one replaces it. */
export function showToast(message: string, action?: Toast["action"]) {
  toasts = [{ id: nextId++, message, action, returnFocusTo: document.activeElement }];
  emit();
  const spoken = action ? `${message} ${action.label} 링크가 있습니다.` : message;
  const doc = document as Document & { ariaNotify?: (text: string) => void };
  if (doc.ariaNotify) doc.ariaNotify(spoken);
  else announce(spoken);
}

export function dismissToast(toast: Toast, hadFocus: boolean) {
  toasts = toasts.filter((item) => item.id !== toast.id);
  emit();
  if (hadFocus && toast.returnFocusTo instanceof HTMLElement && toast.returnFocusTo.isConnected) {
    toast.returnFocusTo.focus();
  }
}
