import { IntentLink as Link } from "@/components/IntentLink";
import type { OrderSummary } from "@/lib/api/types";
import { formatDateTime, formatPrice } from "@/lib/format";
import { OrderStatusBadge } from "./OrderStatusBadge";
import styles from "./OrderCard.module.css";

export function OrderCard({ order }: { order: OrderSummary }) {
  const others = order.lineCount - 1;
  return (
    <article className={styles.card}>
      <h2 className={styles.title}>
        <Link href={`/orders/${order.id}`} className={styles.link}>
          {order.firstLineName}
          {others > 0 ? ` 외 ${others}건` : ""}
        </Link>
      </h2>
      <p className={styles.meta}>
        <span>주문번호 {order.orderNumber}</span>
        <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
      </p>
      <div className={styles.footer}>
        <OrderStatusBadge status={order.status} />
        <p className={styles.total}>{formatPrice(order.total)}</p>
      </div>
    </article>
  );
}
