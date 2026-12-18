"use client";

import { useRefreshingActionState } from "@/components/form/useRefreshingActionState";
import { IntentLink as Link } from "@/components/IntentLink";
import { startTransition, useId, useState } from "react";
import buttonStyles from "@/components/button.module.css";
import { AlertIcon } from "@/components/icons";
import notice from "@/components/notice.module.css";
import { BusyLabel } from "@/components/BusyLabel";
import { showToast } from "@/components/toast/toast-store";
import { InlineLoginDialog } from "@/features/auth/InlineLoginDialog";
import { IDLE } from "@/lib/form-state";
import { addToCart, type AddToCartState } from "./actions";
import styles from "./AddToCartForm.module.css";

interface AddToCartFormProps {
  productId: string;
  maxQuantity: number;
  inCart: number;
  /** Whether a session cookie came with the page. A login finishing on this page turns it on, and the dialog closes. */
  signedIn: boolean;
}

export function AddToCartForm({ productId, maxQuantity, inCart, signedIn }: AddToCartFormProps) {
  // Logged out, the add waits on the server and the login dialog opens over this page. The login makes the add,
  // comes back to this same page, and the same toast as a logged-in add confirms it (CartFlash).
  const [loginOpen, setLoginOpen] = useState(false);
  // Close on the login turning signedIn on, not on signedIn itself: an add with a session the backend ended opens
  // the dialog while the page may still show the old signedIn until the logged-out page arrives.
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  if (signedIn !== wasSignedIn) {
    setWasSignedIn(signedIn);
    if (signedIn) setLoginOpen(false);
  }
  const [state, formAction, pending] = useRefreshingActionState(async (previous: AddToCartState, formData: FormData) => {
    const result = await addToCart(previous, formData);
    if (result.status === "success") showToast(result.message, { action: { href: "/cart", label: "장바구니 보기" } });
    // In a transition, so the dialog opens together with the refreshed page and not before it. A social login pressed
    // during the refresh would cancel it, which Safari and Firefox report as a failed fetch, and Next.js would then
    // load this page again over the login.
    if (result.status === "login") startTransition(() => setLoginOpen(true));
    return result;
  }, IDLE);
  const quantityId = useId();
  const statusId = useId();
  const errorId = useId();
  const choices = Array.from({ length: maxQuantity }, (_, index) => index + 1);
  const failed = state.status === "error";

  return (
    <>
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
      {inCart > 0 ? (
        <p className={styles.inCart}>
          <span id={statusId}>
            장바구니에 <strong>{inCart}개</strong> 담겨 있습니다. 다시 담으면 선택한 수량으로 바뀝니다.
          </span>{" "}
          <Link href="/cart" className={styles.cartLink}>
            장바구니 보기
          </Link>
        </p>
      ) : null}
      {failed ? (
        <p id={errorId} role="alert" className={`${notice.notice} ${notice.error}`}>
          <AlertIcon />
          <span>{state.message}</span>
        </p>
      ) : null}
      {/* On a phone this row leaves the flow and sits on the bottom edge of the screen, the way a shop app does. */}
      <div className={styles.submit}>
        <button
          type="submit"
          className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
          aria-disabled={pending ? true : undefined}
        >
          <BusyLabel busy={pending} busyLabel="담는 중">
            장바구니 담기
          </BusyLabel>
        </button>
      </div>
    </form>
    {/* Outside the form: the dialog holds the login form, and forms do not nest. */}
    <InlineLoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} next={`/products/${productId}`} />
    </>
  );
}
