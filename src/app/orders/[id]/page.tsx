import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeading } from "@/components/PageHeading";
import { ProductImage } from "@/components/ProductImage";
import { OrderActions } from "@/features/orders/OrderActions";
import { OrderStatusBadge } from "@/features/orders/OrderStatusBadge";
import { getOrder } from "@/lib/api/orders";
import { formatDateTime, formatPrice } from "@/lib/format";
import { parseId } from "@/lib/ids";
import { withSession } from "@/lib/session";
import styles from "./page.module.css";

const METHOD_LABEL = { CARD: "신용·체크카드", BANK_TRANSFER: "계좌이체" } as const;

export const metadata: Metadata = { title: "주문 상세" };

export default async function OrderPage({ params }: PageProps<"/orders/[id]">) {
  const orderId = parseId((await params).id);
  if (orderId === null) notFound();
  const order = await withSession(`/orders/${orderId}`, (token) => getOrder(token, orderId));
  if (!order) notFound();
  const address = order.shippingAddress;

  return (
    <div className={styles.page}>
      <Breadcrumbs
        items={[
          { href: "/orders", label: "주문 내역" },
          { href: `/orders/${order.id}`, label: `주문 ${order.orderNumber}` },
        ]}
      />
      <header className={styles.header}>
        <PageHeading>주문 {order.orderNumber}</PageHeading>
        <p className={styles.status}>
          <span className="visually-hidden">주문 상태 </span>
          <OrderStatusBadge status={order.status} />
        </p>
        <p className={styles.dates}>
          <span>
            주문 <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
          </span>
          {order.paymentDueAt ? (
            <span>
              <time dateTime={order.paymentDueAt}>{formatDateTime(order.paymentDueAt)}</time>까지 결제해 주세요.
            </span>
          ) : null}
          {order.paidAt ? (
            <span>
              결제 <time dateTime={order.paidAt}>{formatDateTime(order.paidAt)}</time>
              {order.paymentMethod ? ` · ${METHOD_LABEL[order.paymentMethod]}` : ""}
            </span>
          ) : null}
          {order.cancelledAt ? (
            <span>
              취소 <time dateTime={order.cancelledAt}>{formatDateTime(order.cancelledAt)}</time>
            </span>
          ) : null}
        </p>
      </header>

      <div className={styles.layout}>
        <div className={styles.main}>
          <section aria-labelledby="order-lines-heading">
            <h2 id="order-lines-heading">주문 상품</h2>
            <ul role="list" className={styles.lines}>
              {order.lines.map((line) => (
                <li key={line.productId} className={styles.line}>
                  <ProductImage image={line.thumbnail} alt="" sizes="4.5rem" className={styles.thumb} />
                  <div>
                    <p className={styles.lineName}>{line.name}</p>
                    <p className={styles.lineMeta}>
                      {formatPrice(line.unitPrice)} × {line.quantity}개
                    </p>
                  </div>
                  <p className={styles.lineTotal}>{formatPrice(line.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="order-address-heading" className={styles.box}>
            <h2 id="order-address-heading">배송지</h2>
            <address className={styles.address}>
              {address.recipient} · {address.phone}
              <br />({address.postalCode}) {address.address1} {address.address2}
              {address.memo ? (
                <>
                  <br />
                  메모: {address.memo}
                </>
              ) : null}
            </address>
          </section>
        </div>

        <div className={styles.side}>
          <section aria-labelledby="order-total-heading" className={styles.box}>
            <h2 id="order-total-heading">결제 금액</h2>
            <dl className={styles.totals}>
              <div>
                <dt>상품 금액</dt>
                <dd>{formatPrice(order.subtotal)}</dd>
              </div>
              <div>
                <dt>배송비</dt>
                <dd>{order.shippingFee.amount === 0 ? "무료" : formatPrice(order.shippingFee)}</dd>
              </div>
              <div className={styles.grand}>
                <dt>합계</dt>
                <dd>{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </section>
          <OrderActions
            orderId={order.id}
            allowedActions={order.allowedActions}
            idempotencyKey={randomUUID()}
          />
        </div>
      </div>
    </div>
  );
}
