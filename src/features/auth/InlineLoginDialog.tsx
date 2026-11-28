"use client";

import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "@/components/icons";
import { LoginSheet } from "./LoginSheet";
import styles from "./LoginDialog.module.css";

interface InlineLoginDialogProps {
  open: boolean;
  onClose: () => void;
  /** Where the login goes afterwards: the page it was opened on. */
  next: string;
}

/**
 * The login dialog opened by a control on the page rather than by a link: 장바구니 담기 while logged out. It does
 * not touch the URL or the history, so after the login the shopper is on the same page with nothing extra to go
 * back through. The look and the focus handling are those of the route-opened LoginDialog.
 */
export function InlineLoginDialog({ open, onClose, next }: InlineLoginDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.setAttribute("data-quiet-focus", "");
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={styles.dialog}
      onKeyDown={(event) => event.currentTarget.removeAttribute("data-quiet-focus")}
      onClose={onClose}
      {...{ closedby: "any" }}
    >
      {open ? <LoginSheet titleId={titleId} next={next} /> : null}
      <button type="button" className={styles.close} onClick={() => ref.current?.close()}>
        <CloseIcon />
        <span className="visually-hidden">닫기</span>
      </button>
    </dialog>
  );
}
