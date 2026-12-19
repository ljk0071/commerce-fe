import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/IntentLink";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/PageHeading";
import { CartSummary } from "@/features/cart/CartSummary";
import { CheckoutForm } from "@/features/checkout/CheckoutForm";
import { getMe } from "@/lib/api/auth";
import { getCart } from "@/lib/api/cart";
import { formatPrice } from "@/lib/format";
import { withSession } from "@/lib/session";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "주문서" };

export default async function CheckoutPage() {
  const [cart, buyer] = await withSession("/checkout", (session) => Promise.all([getCart(session), getMe(session)]));
  if (cart.items.length === 0) {
    return (
      <div className={styles.page}>
        <PageHeading>주문서</PageHeading>
        <EmptyState action={{ href: "/", label: "상품 보러 가기" }}>장바구니가 비어 있어 주문할 수 없습니다.</EmptyState>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeading>주문서</PageHeading>
      <CheckoutForm
        buyer={buyer}
        items={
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
        }
        summary={<CartSummary cart={cart} />}
        expectedItems={cart.items.map(({ productId, quantity }) => ({ productId, quantity }))}
      />
    </div>
  );
}
