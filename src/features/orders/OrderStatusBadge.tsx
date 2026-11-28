import type { OrderStatus } from "@/lib/api/types";
import styles from "./OrderStatusBadge.module.css";

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "결제 대기",
  PAID: "결제 완료",
  SHIPPED: "배송 중",
  DELIVERED: "배송 완료",
  CANCELLED: "주문 취소",
};

interface OrderStatusBadgeProps {
  status: OrderStatus;
  /** The order page's own status, set one step larger than a chip in a list. */
  large?: boolean;
}

/**
 * The status as a word on a quiet ground. The word carries it; a cancelled order is also set in crimson, which
 * adds to the word and never stands in for it.
 */
export function OrderStatusBadge({ status, large = false }: OrderStatusBadgeProps) {
  return (
    <span className={large ? `${styles.chip} ${styles.large}` : styles.chip} data-status={status}>
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
