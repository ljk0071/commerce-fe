"use client";

import { useRefreshingActionState } from "@/components/form/useRefreshingActionState";
import { IntentLink as Link } from "@/components/IntentLink";
import { useId, useRef } from "react";
import buttonStyles from "@/components/button.module.css";
import { announce } from "@/components/announce";
import { AlertIcon } from "@/components/icons";
import notice from "@/components/notice.module.css";
import { BusyLabel } from "@/components/BusyLabel";
import type { OrderAction } from "@/lib/api/types";
import { IDLE } from "@/lib/form-state";
import { cancelAction } from "./actions";
import styles from "./OrderActions.module.css";

const cancel: typeof cancelAction = async (previous, formData) => {
  const result = await cancelAction(previous, formData);
  if (result.status === "success") {
    announce(result.message);
    document.getElementById("content")?.focus();
  }
  return result;
};

interface OrderActionsProps {
  orderId: string;
  allowedActions: readonly OrderAction[];
}

/** Renders exactly the actions the backend allows. It never derives buttons from the order status. */
export function OrderActions({ orderId, allowedActions }: OrderActionsProps) {
  const [cancelState, cancelFormAction, cancelling] = useRefreshingActionState(cancel, IDLE);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const error = cancelState.status === "error" ? cancelState : undefined;

  if (allowedActions.length === 0 && !error) return null;

  return (
    // No heading and no name: 결제하기 and 주문 취소 say what they do, and a landmark around two buttons would
    // only add a stop to the screen reader's list of regions.
    <div className={styles.actions}>
      {error ? (
        <p role="alert" className={`${notice.notice} ${notice.error}`}>
          <AlertIcon />
          <span>{error.message}</span>
        </p>
      ) : null}

      {allowedActions.includes("PAY") ? (
        <Link
          href={`/orders/${orderId}/payment`}
          className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
        >
          결제하기
        </Link>
      ) : null}

      {allowedActions.includes("CANCEL") ? (
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.block}`}
            aria-disabled={cancelling || undefined}
            onClick={(event) => {
              const dialog = dialogRef.current;
              if (!dialog || cancelling) return;
              // Opened by a pointer, the ring on 돌아가기 stays hidden until a key is pressed in the dialog.
              // Opened from the keyboard (no clicks counted), it shows as usual.
              dialog.toggleAttribute("data-quiet-focus", event.detail > 0);
              dialog.showModal();
            }}
          >
            {/* The dialog closes as soon as 주문 취소하기 is pressed, so the wait for the refund shows here. */}
            <BusyLabel busy={cancelling} busyLabel="주문을 취소하는 중">
              주문 취소
            </BusyLabel>
          </button>
          <dialog
            ref={dialogRef}
            aria-labelledby={dialogTitleId}
            className={styles.dialog}
            onKeyDown={(event) => event.currentTarget.removeAttribute("data-quiet-focus")}
            {...{ closedby: "any" }}
          >
            <form
              action={cancelFormAction}
              onSubmit={() => dialogRef.current?.close()}
              className={styles.dialogBody}
            >
              <h3 id={dialogTitleId}>주문을 취소할까요?</h3>
              <p>결제했다면 환불됩니다. 취소한 주문은 되돌릴 수 없습니다.</p>
              <input type="hidden" name="orderId" value={orderId} />
              <div className={styles.dialogButtons}>
                <button type="button" className={buttonStyles.button} onClick={() => dialogRef.current?.close()}>
                  돌아가기
                </button>
                <button type="submit" className={`${buttonStyles.button} ${buttonStyles.danger}`}>
                  주문 취소하기
                </button>
              </div>
            </form>
          </dialog>
        </>
      ) : null}
    </div>
  );
}
