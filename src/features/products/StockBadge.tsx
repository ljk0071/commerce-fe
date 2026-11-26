import type { StockStatus } from "@/lib/api/types";
import stamp from "@/components/stamp.module.css";

const LABEL: Record<StockStatus, string> = {
  IN_STOCK: "재고 있음",
  LOW_STOCK: "품절 임박",
  SOLD_OUT: "품절",
};

const TONE: Record<StockStatus, string | undefined> = {
  IN_STOCK: stamp.confirmed,
  LOW_STOCK: stamp.waiting,
  SOLD_OUT: stamp.stopped,
};

/** Stock as a stamped word, never color alone. In a card only the statuses worth a glance are shown, on the picture. */
export function StockBadge({ status, inCard = false }: { status: StockStatus; inCard?: boolean }) {
  if (inCard && status === "IN_STOCK") return null;
  return (
    <span
      className={[stamp.stamp, TONE[status], inCard ? stamp.onPicture : "", inCard && status === "SOLD_OUT" ? stamp.large : ""].join(" ")}
      data-status={status}
    >
      {LABEL[status]}
    </span>
  );
}
