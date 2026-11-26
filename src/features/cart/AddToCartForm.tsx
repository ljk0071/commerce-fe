"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import buttonStyles from "@/components/button.module.css";
import { AlertIcon } from "@/components/icons";
import slip from "@/components/slip.module.css";
import { Spinner } from "@/components/Spinner";
import stamp from "@/components/stamp.module.css";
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
  const statusId = useId();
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
          key={inCart}
          id={quantityId}
          name="quantity"
          className={styles.select}
          defaultValue={Math.min(Math.max(inCart, 1), maxQuantity)}
          aria-describedby={[inCart > 0 ? statusId : "", failed ? errorId : ""].filter(Boolean).join(" ") || undefined}
        >
          {choices.map((count) => (
            <option key={count} value={count}>
              {count}개
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
        aria-disabled={pending ? true : undefined}
      >
        {pending ? <Spinner label="담는 중" /> : null}
        장바구니 담기
      </button>
      {inCart > 0 ? (
        <p className={`${slip.slip} ${slip.confirmed} ${styles.inCart}`}>
          <span id={statusId}>
            장바구니에{" "}
            <span
              key={inCart}
              className={[stamp.stamp, stamp.inline, stamp.confirmed, state.status === "success" ? stamp.landed : ""].join(" ")}
            >
              {inCart}개
            </span>{" "}
            담겨 있습니다. 다시 담으면 선택한 수량으로 바뀝니다.
          </span>{" "}
          <Link href="/cart" className={styles.cartLink}>
            장바구니 보기
          </Link>
        </p>
      ) : null}
      {failed ? (
        <p id={errorId} role="alert" className={`${slip.slip} ${slip.error}`}>
          <AlertIcon />
          <span>{state.message}</span>
        </p>
      ) : null}
    </form>
  );
}
