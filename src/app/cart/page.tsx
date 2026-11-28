import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/PageHeading";
import { CartLines } from "@/features/cart/CartLines";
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
        <EmptyState action={{ href: "/", label: "상품 보러 가기" }}>장바구니가 비어 있습니다.</EmptyState>
      ) : (
        <div className={styles.layout}>
          <CartLines items={cart.items} listClassName={styles.lines} />
          <CartSummary cart={cart} checkoutHref="/checkout" />
        </div>
      )}
    </div>
  );
}
