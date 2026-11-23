import type { Metadata } from "next";
import Link from "next/link";
import buttonStyles from "@/components/button.module.css";
import { PageHeading } from "@/components/PageHeading";
import { CartLine } from "@/features/cart/CartLine";
import { CartSummary } from "@/features/cart/CartSummary";
import { getCart } from "@/lib/api/cart";
import { withSession } from "@/lib/session";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "장바구니" };

export default async function CartPage() {
  const cart = await withSession("/cart", getCart);
  return (
    <div className={styles.page}>
      <PageHeading>장바구니</PageHeading>
      {cart.items.length === 0 ? (
        <div className={styles.empty}>
          <p>장바구니가 비어 있습니다.</p>
          <Link href="/" className={`${buttonStyles.button} ${buttonStyles.primary}`}>
            상품 보러 가기
          </Link>
        </div>
      ) : (
        <div className={styles.layout}>
          <ul role="list" className={styles.lines}>
            {cart.items.map((item) => (
              <li key={item.productId}>
                <CartLine item={item} />
              </li>
            ))}
          </ul>
          <CartSummary cart={cart} checkoutHref="/checkout" />
        </div>
      )}
    </div>
  );
}
