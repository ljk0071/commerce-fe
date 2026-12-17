"use client";

import { useRefreshingActionState } from "@/components/form/useRefreshingActionState";
import { useId, useOptimistic, useState } from "react";
import { announce } from "@/components/announce";
import { BusyLabel } from "@/components/BusyLabel";
import buttonStyles from "@/components/button.module.css";
import { AlertIcon } from "@/components/icons";
import notice from "@/components/notice.module.css";
import type { CartItem } from "@/lib/api/types";
import { IDLE, type FormState } from "@/lib/form-state";
import { removeSelectedFromCart } from "./actions";
import { CartLine } from "./CartLine";
import styles from "./CartLines.module.css";
import { whileFading } from "./fade";

/**
 * The cart's lines with a tick box each, and the bar above them that ticks them all and removes the ticked ones
 * in one removeCartItems call. The ticks only pick lines to remove: checkout still orders the whole cart, so they
 * start unticked.
 */
export function CartLines({ items, listClassName }: { items: CartItem[]; listClassName?: string }) {
  const formId = useId();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  // A line another tab removed leaves its id behind; count only the lines still on screen.
  const selected = items.filter((item) => ticked.has(item.productId)).map((item) => item.productId);
  const all = selected.length === items.length;
  const none = selected.length === 0;

  const [leaving, markLeaving] = useOptimistic<ReadonlySet<string>>(new Set());
  const [state, removeAction, pending] = useRefreshingActionState(async (previous: FormState, formData: FormData) => {
    markLeaving(new Set(formData.getAll("productId").map(String)));
    const result = await whileFading(removeSelectedFromCart(previous, formData));
    if (result.status === "success") {
      setTicked(new Set());
      announce(result.message);
      document.getElementById("content")?.focus();
    }
    return result;
  }, IDLE);

  function tick(productId: string, on: boolean) {
    setTicked((current) => {
      const next = new Set(current);
      if (on) next.add(productId);
      else next.delete(productId);
      return next;
    });
  }

  return (
    <div className={styles.group}>
      <div className={styles.bar}>
        <div className={styles.pick}>
          <button
            type="button"
            className={`${buttonStyles.button} ${styles.action}`}
            onClick={() => setTicked(all ? new Set() : new Set(items.map((item) => item.productId)))}
          >
            {all ? "전체 해제" : "전체 선택"}
          </button>
          <span className={styles.count}>
            {items.length}개 중 {selected.length}개 선택
          </span>
        </div>
        <form id={formId} action={removeAction}>
          <button
            type="submit"
            className={`${buttonStyles.button} ${styles.action}`}
            aria-disabled={none || pending || undefined}
            onClick={(event) => {
              if (none || pending) event.preventDefault();
            }}
          >
            <BusyLabel busy={pending} busyLabel="선택한 상품을 삭제하는 중">
              선택 삭제
            </BusyLabel>
          </button>
        </form>
      </div>
      {state.status === "error" ? (
        <p role="alert" className={`${notice.notice} ${notice.error}`}>
          <AlertIcon />
          <span>{state.message}</span>
        </p>
      ) : null}
      <ul role="list" className={listClassName} aria-busy={pending || undefined}>
        {items.map((item) => (
          <li key={item.productId}>
            <CartLine
              item={item}
              selectFormId={formId}
              selected={ticked.has(item.productId)}
              onSelect={(on) => tick(item.productId, on)}
              leaving={leaving.has(String(item.productId))}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
