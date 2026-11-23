import Link from "next/link";
import buttonStyles from "@/components/button.module.css";
import type { Cart } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD } from "./shipping";
import styles from "./CartSummary.module.css";

/** Totals for a cart. With checkoutHref it also offers the next step. */
export function CartSummary({ cart, checkoutHref }: { cart: Cart; checkoutHref?: string }) {
  const remaining = FREE_SHIPPING_THRESHOLD - cart.subtotal.amount;
  return (
    <section aria-labelledby="cart-summary-heading" className={styles.summary}>
      <h2 id="cart-summary-heading">결제 예정 금액</h2>
      <dl className={styles.rows}>
        <div>
          <dt>상품 금액</dt>
          <dd>{formatPrice(cart.subtotal)}</dd>
        </div>
        <div>
          <dt>배송비</dt>
          <dd>{cart.shippingFee.amount === 0 ? "무료" : formatPrice(cart.shippingFee)}</dd>
        </div>
        <div className={styles.total}>
          <dt>합계</dt>
          <dd>{formatPrice(cart.total)}</dd>
        </div>
      </dl>
      <p className={styles.hint}>
        {cart.shippingFee.amount > 0 && remaining > 0
          ? `${formatPrice({ amount: remaining, currency: "KRW" })}만 더 담으면 배송비가 무료입니다.`
          : "배송비 무료 조건을 채웠습니다."}
      </p>
      {checkoutHref ? (
        <Link href={checkoutHref} className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}>
          주문하기 ({cart.itemCount}개)
        </Link>
      ) : null}
    </section>
  );
}
