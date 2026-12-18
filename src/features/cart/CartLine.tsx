"use client";

import { useRefreshingActionState } from "@/components/form/useRefreshingActionState";
import { IntentLink as Link } from "@/components/IntentLink";
import { useId, useOptimistic } from "react";
import buttonStyles from "@/components/button.module.css";
import { announce } from "@/components/announce";
import { BusyLabel } from "@/components/BusyLabel";
import { AlertIcon, MinusIcon, PlusIcon } from "@/components/icons";
import { ProductImage } from "@/components/ProductImage";
import notice from "@/components/notice.module.css";
import type { CartItem } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { IDLE, type FormState } from "@/lib/form-state";
import { removeFromCart, updateCartQuantity } from "./actions";
import styles from "./CartLine.module.css";
import selectStyles from "./CartLines.module.css";
import { whileFading } from "./fade";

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

/** Why the + button stops. maxQuantity is min(stock, maxPerOrder) when the cart was read. */
function limitNote({ quantity, maxQuantity }: CartItem): string | null {
  if (maxQuantity === 0) return "품절된 상품입니다. 삭제한 뒤 주문해 주세요.";
  if (quantity > maxQuantity) return `지금은 최대 ${maxQuantity}개까지 주문할 수 있습니다. 수량을 줄여 주세요.`;
  if (quantity === maxQuantity) return `최대 ${maxQuantity}개까지 담을 수 있습니다.`;
  return null;
}

type Selection = {
  /** The "선택 삭제" form this line's tick box belongs to, so the ticked ids are that form's productId fields. */
  selectFormId: string;
  selected: boolean;
  onSelect: (selected: boolean) => void;
  /** True while "선택 삭제" is removing this line, so it fades with the others. */
  leaving?: boolean;
};

export function CartLine({ item, selectFormId, selected, onSelect, leaving = false }: { item: CartItem } & Selection) {
  const [quantityState, quantityAction, quantityPending] = useRefreshingActionState(changeQuantity, IDLE);
  const [removing, markRemoving] = useOptimistic(false);
  const [removeState, removeAction, removePending] = useRefreshingActionState(async (previous: FormState, formData: FormData) => {
    markRemoving(true);
    return whileFading(removeAndRefocus(previous, formData));
  }, IDLE);
  const error = [quantityState, removeState].find((state) => state.status === "error");
  const atMin = item.quantity <= 1;
  const atMax = item.quantity >= item.maxQuantity;
  const lower = Math.min(item.quantity - 1, Math.max(item.maxQuantity, 1));
  const limit = limitNote(item);
  const limitId = useId();
  const busy = quantityPending || removePending;

  return (
    <article className={styles.line} aria-busy={busy || undefined} data-leaving={removing || leaving || undefined}>
      <span className={`${selectStyles.box} ${styles.select}`}>
        <input
          type="checkbox"
          name="productId"
          value={item.productId}
          form={selectFormId}
          checked={selected}
          onChange={(event) => onSelect(event.target.checked)}
          aria-label={`${item.name} 선택`}
        />
      </span>
      <div className={styles.frame}>
        <ProductImage image={item.thumbnail} alt="" sizes="88px" className={styles.image} />
      </div>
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
              value={lower}
              className={styles.step}
              aria-label={`${item.name} 수량 줄이기`}
              aria-disabled={atMin || undefined}
              onClick={(event) => {
                if (atMin) event.preventDefault();
              }}
            >
              <MinusIcon />
            </button>
            <span className={styles.quantity}>
              <BusyLabel busy={quantityPending} busyLabel="수량을 바꾸는 중">
                <span className="visually-hidden">수량 </span>
                {item.quantity}
                <span className="visually-hidden">개</span>
              </BusyLabel>
            </span>
            <button
              type="submit"
              name="quantity"
              value={item.quantity + 1}
              className={styles.step}
              aria-label={`${item.name} 수량 늘리기`}
              aria-disabled={atMax || undefined}
              aria-describedby={limit ? limitId : undefined}
              onClick={(event) => {
                if (atMax) event.preventDefault();
              }}
            >
              <PlusIcon />
            </button>
          </form>
          <form action={removeAction}>
            <input type="hidden" name="productId" value={item.productId} />
            <button type="submit" className={`${buttonStyles.button} ${styles.remove}`}>
              삭제<span className="visually-hidden"> {item.name}</span>
            </button>
          </form>
        </div>
        {limit ? (
          <p id={limitId} className={styles.limit}>
            {limit}
          </p>
        ) : null}
        {error?.status === "error" ? (
          <p role="alert" className={`${notice.notice} ${notice.error}`}>
            <AlertIcon />
            <span>{error.message}</span>
          </p>
        ) : null}
      </div>
      <p className={styles.total}>{formatPrice(item.lineTotal)}</p>
    </article>
  );
}
