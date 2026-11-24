"use client";

import { useActionState, useId } from "react";
import buttonStyles from "@/components/button.module.css";
import { Spinner } from "@/components/Spinner";
import { showToast } from "@/components/toast/toast-store";
import { IDLE, type FormState } from "@/lib/form-state";
import { addToCart } from "./actions";
import styles from "./AddToCartForm.module.css";

interface AddToCartFormProps {
  productId: number;
  maxQuantity: number;
  inCart: number;
}

async function addAndConfirm(previous: FormState, formData: FormData): Promise<FormState> {
  const result = await addToCart(previous, formData);
  if (result.status === "success") showToast(result.message, { action: { href: "/cart", label: "장바구니 보기" } });
  return result;
}

export function AddToCartForm({ productId, maxQuantity, inCart }: AddToCartFormProps) {
  const [state, formAction, pending] = useActionState(addAndConfirm, IDLE);
  const quantityId = useId();
  const hintId = useId();
  const errorId = useId();
  const choices = Array.from({ length: maxQuantity }, (_, index) => index + 1);
  const failed = state.status === "error";

  return (
    <form
      action={formAction}
      className={styles.form}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <input type="hidden" name="productId" value={productId} />
      <div className={styles.field}>
        <label htmlFor={quantityId}>수량</label>
        <select
          id={quantityId}
          name="quantity"
          className={styles.select}
          defaultValue={Math.min(Math.max(inCart, 1), maxQuantity)}
          aria-describedby={[inCart > 0 ? hintId : "", failed ? errorId : ""].filter(Boolean).join(" ") || undefined}
        >
          {choices.map((count) => (
            <option key={count} value={count}>
              {count}개
            </option>
          ))}
        </select>
      </div>
      {inCart > 0 ? (
        <p id={hintId} className={styles.hint}>
          장바구니에 {inCart}개가 있습니다. 담으면 선택한 수량으로 바뀝니다.
        </p>
      ) : null}
      <button
        type="submit"
        className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
        aria-disabled={pending ? true : undefined}
      >
        {pending ? <Spinner label="담는 중" /> : null}
        장바구니 담기
      </button>
      {failed ? (
        <p id={errorId} role="alert" className={styles.error}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
