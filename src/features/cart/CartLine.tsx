"use client";

import Link from "next/link";
import { useActionState } from "react";
import buttonStyles from "@/components/button.module.css";
import { announce } from "@/components/LiveRegion";
import { ProductImage } from "@/components/ProductImage";
import type { CartItem } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { IDLE, type FormState } from "@/lib/form-state";
import { removeFromCart, updateCartQuantity } from "./actions";
import styles from "./CartLine.module.css";

function announced(action: (previous: FormState, formData: FormData) => Promise<FormState>) {
  return async (previous: FormState, formData: FormData) => {
    const result = await action(previous, formData);
    if (result.status === "success") announce(result.message);
    return result;
  };
}

const changeQuantity = announced(updateCartQuantity);

async function removeAndRefocus(previous: FormState, formData: FormData): Promise<FormState> {
  const result = await announced(removeFromCart)(previous, formData);
  if (result.status === "success") document.getElementById("content")?.focus();
  return result;
}

export function CartLine({ item }: { item: CartItem }) {
  const [quantityState, quantityAction, quantityPending] = useActionState(changeQuantity, IDLE);
  const [removeState, removeAction, removePending] = useActionState(removeAndRefocus, IDLE);
  const error = [quantityState, removeState].find((state) => state.status === "error");
  const atMin = item.quantity <= 1;
  const atMax = item.quantity >= item.maxPerOrder;
  const busy = quantityPending || removePending;

  return (
    <article className={styles.line} aria-busy={busy || undefined}>
      <ProductImage image={item.thumbnail} alt="" sizes="6rem" className={styles.image} />
      <div className={styles.body}>
        <h2 className={styles.name}>
          <Link href={`/products/${item.productId}`}>{item.name}</Link>
        </h2>
        <p className={styles.unit}>{formatPrice(item.unitPrice)}</p>
        <div className={styles.controls}>
          <form action={quantityAction} className={styles.stepper}>
            <input type="hidden" name="productId" value={item.productId} />
            <button
              type="submit"
              name="quantity"
              value={item.quantity - 1}
              className={styles.step}
              aria-label={`${item.name} 수량 줄이기`}
              aria-disabled={atMin || undefined}
              onClick={(event) => {
                if (atMin) event.preventDefault();
              }}
            >
              <span aria-hidden="true">−</span>
            </button>
            <span className={styles.quantity}>
              <span className="visually-hidden">수량 </span>
              {item.quantity}
              <span className="visually-hidden">개</span>
            </span>
            <button
              type="submit"
              name="quantity"
              value={item.quantity + 1}
              className={styles.step}
              aria-label={`${item.name} 수량 늘리기`}
              aria-disabled={atMax || undefined}
              onClick={(event) => {
                if (atMax) event.preventDefault();
              }}
            >
              <span aria-hidden="true">+</span>
            </button>
          </form>
          <form action={removeAction}>
            <input type="hidden" name="productId" value={item.productId} />
            <button type="submit" className={`${buttonStyles.button} ${styles.remove}`}>
              삭제<span className="visually-hidden"> {item.name}</span>
            </button>
          </form>
        </div>
        {error?.status === "error" ? (
          <p role="alert" className={styles.error}>
            {error.message}
          </p>
        ) : null}
      </div>
      <p className={styles.total}>{formatPrice(item.lineTotal)}</p>
    </article>
  );
}
