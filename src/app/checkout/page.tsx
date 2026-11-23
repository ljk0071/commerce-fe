import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import buttonStyles from "@/components/button.module.css";
import { PageHeading } from "@/components/PageHeading";
import { CartSummary } from "@/features/cart/CartSummary";
import { CheckoutForm } from "@/features/checkout/CheckoutForm";
import { getCart } from "@/lib/api/cart";
import { formatPrice } from "@/lib/format";
import { withSession } from "@/lib/session";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "주문서" };

export default async function CheckoutPage() {
  const cart = await withSession("/checkout", getCart);
  if (cart.items.length === 0) {
    return (
      <div className={styles.page}>
        <PageHeading>주문서</PageHeading>
        <div className={styles.empty}>
          <p>장바구니가 비어 있어 주문할 수 없습니다.</p>
          <Link href="/" className={`${buttonStyles.button} ${buttonStyles.primary}`}>
            상품 보러 가기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeading>주문서</PageHeading>
      <div className={styles.layout}>
        <CheckoutForm idempotencyKey={randomUUID()} />
        <div className={styles.side}>
          <section aria-labelledby="checkout-items-heading" className={styles.items}>
            <h2 id="checkout-items-heading">주문 상품 {cart.itemCount}개</h2>
            <ul role="list">
              {cart.items.map((item) => (
                <li key={item.productId}>
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <span>{formatPrice(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <Link href="/cart">장바구니에서 바꾸기</Link>
          </section>
          <CartSummary cart={cart} />
        </div>
      </div>
    </div>
  );
}
