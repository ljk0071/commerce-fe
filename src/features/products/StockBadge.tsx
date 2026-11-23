import type { StockStatus } from "@/lib/api/types";
import styles from "./StockBadge.module.css";

const LABEL: Record<StockStatus, string> = {
  IN_STOCK: "재고 있음",
  LOW_STOCK: "품절 임박",
  SOLD_OUT: "품절",
};

/** Stock as text, never color alone. In a card only the statuses worth a glance are shown. */
export function StockBadge({ status, inCard = false }: { status: StockStatus; inCard?: boolean }) {
  if (inCard && status === "IN_STOCK") return null;
  return (
    <span className={styles.badge} data-status={status}>
      {LABEL[status]}
    </span>
  );
}
