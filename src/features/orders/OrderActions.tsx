"use client";

import { useActionState, useId, useRef } from "react";
import buttonStyles from "@/components/button.module.css";
import { announce } from "@/components/announce";
import { Spinner } from "@/components/Spinner";
import type { OrderAction } from "@/lib/api/types";
import { IDLE, type FormState } from "@/lib/form-state";
import { uuidV4 } from "@/lib/uuid";
import { cancelAction, payAction } from "./actions";
import styles from "./OrderActions.module.css";

function announced(action: (previous: FormState, formData: FormData) => Promise<FormState>) {
  return async (previous: FormState, formData: FormData) => {
    const result = await action(previous, formData);
    if (result.status === "success") {
      announce(result.message);
      document.getElementById("content")?.focus();
    }
    return result;
  };
}

const cancel = announced(cancelAction);

interface OrderActionsProps {
  orderId: number;
  allowedActions: readonly OrderAction[];
}

/** Renders exactly the actions the backend allows. It never derives buttons from the order status. */
export function OrderActions({ orderId, allowedActions }: OrderActionsProps) {
  const payKey = useRef<string | null>(null);
  const [payState, payFormAction, paying] = useActionState(async (previous: FormState, formData: FormData) => {
    payKey.current ??= uuidV4();
    formData.set("idempotencyKey", payKey.current);
    return announced(payAction)(previous, formData);
  }, IDLE);
  const [cancelState, cancelFormAction, cancelling] = useActionState(cancel, IDLE);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const error = [payState, cancelState].find((state) => state.status === "error");

  if (allowedActions.length === 0 && !error) return null;

  return (
    <section aria-labelledby="order-actions-heading" className={styles.actions}>
      <h2 id="order-actions-heading">주문 처리</h2>
      {error?.status === "error" ? (
        <p role="alert" className={styles.error}>
          {error.message}
        </p>
      ) : null}

      {allowedActions.includes("PAY") ? (
        <form
          action={payFormAction}
          className={styles.pay}
          onSubmit={(event) => {
            if (paying) event.preventDefault();
          }}
        >
          <input type="hidden" name="orderId" value={orderId} />
          <fieldset className={styles.methods}>
            <legend>결제 수단</legend>
            <label className={styles.method}>
              <input type="radio" name="method" value="CARD" defaultChecked />
              신용·체크카드
            </label>
            <label className={styles.method}>
              <input type="radio" name="method" value="BANK_TRANSFER" />
              계좌이체
            </label>
          </fieldset>
          <button
            type="submit"
            className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
            aria-disabled={paying || undefined}
          >
            {paying ? <Spinner label="결제하는 중" /> : null}
            결제하기
          </button>
        </form>
      ) : null}

      {allowedActions.includes("CANCEL") ? (
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.block}`}
            onClick={() => dialogRef.current?.showModal()}
          >
            주문 취소
          </button>
          <dialog ref={dialogRef} aria-labelledby={dialogTitleId} className={styles.dialog} {...{ closedby: "any" }}>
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
                  {cancelling ? <Spinner label="취소하는 중" /> : null}
                  주문 취소하기
                </button>
              </div>
            </form>
          </dialog>
        </>
      ) : null}
    </section>
  );
}
