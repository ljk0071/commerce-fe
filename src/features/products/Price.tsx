import type { Money } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import styles from "./Price.module.css";

interface PriceProps {
  /** What the shopper pays. While the product is on sale this is the sale price. */
  price: Money;
  /** 정가, sent only while the product is on sale. */
  listPrice?: Money;
  /** The rate the backend computed. This component never recomputes it. */
  discountRate?: number;
  /** The product page's own price, set larger than a card's. */
  large?: boolean;
}

/**
 * The price block: the discount rate in the one accent, then the price, then the 정가 struck through on the line
 * below. The hidden words name each figure, so a screen reader hears 할인율 and 정가 rather than a bare number.
 */
export function Price({ price, listPrice, discountRate, large = false }: PriceProps) {
  return (
    <p className={`${styles.price} ${large ? styles.large : ""}`}>
      {discountRate === undefined ? null : (
        <span className={styles.rate}>
          <span className="visually-hidden">할인율 </span>
          {discountRate}%
        </span>
      )}
      <span className={styles.now}>{formatPrice(price)}</span>
      {listPrice ? (
        <span className={styles.list}>
          <span className="visually-hidden">정가 </span>
          <del>{formatPrice(listPrice)}</del>
        </span>
      ) : null}
    </p>
  );
}
