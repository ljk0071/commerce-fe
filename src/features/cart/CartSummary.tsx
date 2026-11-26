import Link from "next/link";
import buttonStyles from "@/components/button.module.css";
import stamp from "@/components/stamp.module.css";
import type { Cart } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import styles from "./CartSummary.module.css";

/** Totals for a cart. With checkoutHref it also offers the next step. */
export function CartSummary({ cart, checkoutHref }: { cart: Cart; checkoutHref?: string }) {
  const remaining = cart.freeShippingThreshold.amount - cart.subtotal.amount;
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
          <dd>{cart.shippingFee.amount === 0 ? <span className={`${stamp.stamp} ${stamp.inline} ${stamp.confirmed}`}>무료</span> : formatPrice(cart.shippingFee)}</dd>
        </div>
        <div className={styles.total}>
          <dt>합계</dt>
          <dd>{formatPrice(cart.total)}</dd>
        </div>
      </dl>
      <p className={styles.hint}>
        {cart.shippingFee.amount > 0 && remaining > 0
          ? `${formatPrice(cart.freeShippingThreshold)} 이상 무료 배송까지 ${formatPrice({ amount: remaining, currency: "KRW" })} 남았습니다.`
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
