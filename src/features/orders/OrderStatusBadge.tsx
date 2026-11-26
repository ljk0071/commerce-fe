import type { OrderStatus } from "@/lib/api/types";
import stamp from "@/components/stamp.module.css";

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "결제 대기",
  PAID: "결제 완료",
  SHIPPED: "배송 중",
  DELIVERED: "배송 완료",
  CANCELLED: "주문 취소",
};

const TONE: Record<OrderStatus, string | undefined> = {
  PENDING_PAYMENT: stamp.waiting,
  PAID: stamp.confirmed,
  SHIPPED: stamp.confirmed,
  DELIVERED: stamp.confirmed,
  CANCELLED: stamp.stopped,
};

interface OrderStatusBadgeProps {
  status: OrderStatus;
  /** The order page's own status, set larger than the stamps in a list. */
  large?: boolean;
  /** Pressed onto the page because the shopper's action just produced this status. */
  landed?: boolean;
}

export function OrderStatusBadge({ status, large = false, landed = false }: OrderStatusBadgeProps) {
  return (
    <span
      className={[stamp.stamp, TONE[status], large ? stamp.large : "", landed ? stamp.landed : ""].join(" ")}
      data-status={status}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
