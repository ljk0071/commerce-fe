"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import styles from "./LoginDialog.module.css";

interface LoginDialogProps {
  /** The id of the dialog's heading, which names it. */
  titleId: string;
  children: ReactNode;
}

/**
 * The login form over the page the reader was on, opened when a link to /login is followed inside the shop
 * (the intercepted route in app/@modal). Closing it goes back to that page; logging in moves on to the page
 * the reader was headed for, and the dialog leaves with the /login URL.
 */
export function LoginDialog({ titleId, children }: LoginDialogProps) {
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const showing = pathname === "/login";

  useEffect(() => {
    const dialog = ref.current;
    if (showing && dialog && !dialog.open) dialog.showModal();
  }, [showing]);

  // A soft navigation away (after logging in, or to 회원가입) keeps this slot mounted, so the dialog goes by the URL.
  if (!showing) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={styles.dialog}
      // The email field takes focus as the dialog opens; its ring waits for the first key, as in the cancel confirm.
      data-quiet-focus=""
      onKeyDown={(event) => event.currentTarget.removeAttribute("data-quiet-focus")}
      // Esc, the back gesture or a click outside: back to the page underneath, unless a login already moved on.
      onClose={() => {
        if (window.location.pathname === "/login") router.back();
      }}
      {...{ closedby: "any" }}
    >
      {children}
      <button type="button" className={styles.close} onClick={() => ref.current?.close()}>
        <CloseIcon />
        <span className="visually-hidden">닫기</span>
      </button>
    </dialog>
  );
}
