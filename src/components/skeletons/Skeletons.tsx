import feed from "@/features/products/ProductFeed.module.css";
import styles from "./skeleton.module.css";

/**
 * The page shapes shown while a page loads: the product list, a product, the cart, the order form, the order
 * list and an order. They are drawings only; one line in a live region tells a screen reader the page is loading.
 */

function Loading({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <p role="status" className="visually-hidden">
        불러오는 중
      </p>
      <div aria-hidden="true" className={styles.page}>
        {children}
      </div>
    </div>
  );
}

const bone = (...names: string[]) => [styles.bone, ...names.map((name) => styles[name])].join(" ");

function CardBones({ count }: { count: number }) {
  return (
    <div className={feed.grid}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.card}>
          <div className={bone("photo")} />
          <div className={bone("line", "short")} />
          <div className={bone("line", "medium")} />
          <div className={bone("line", "short")} />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton() {
  return (
    <Loading>
      <div className={bone("title")} />
      <div className={styles.toolbar}>
        <div className={bone("line")} />
        <div className={bone("line")} />
      </div>
      <CardBones count={8} />
    </Loading>
  );
}

export function ProductSkeleton() {
  return (
    <Loading>
      <div className={styles.detail}>
        <div className={bone("square")} />
        <div className={styles.column}>
          <div className={bone("line", "short")} />
          <div className={bone("title")} />
          <div className={bone("line", "short")} />
          <div className={bone("line", "medium")} />
          <div className={bone("line", "medium")} />
          <div className={bone("button")} />
        </div>
      </div>
    </Loading>
  );
}

function RowBones({ count, thumbs }: { count: number; thumbs: boolean }) {
  return (
    <div className={styles.rows}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={thumbs ? styles.row : `${styles.row} ${styles.plain}`}>
          {thumbs ? <div className={bone("thumb")} /> : null}
          <div className={styles.rowText}>
            <div className={bone("line", "medium")} />
            <div className={bone("line", "short")} />
            <div className={bone("line", "short")} />
          </div>
        </div>
      ))}
    </div>
  );
}

function BoxBones() {
  return (
    <div className={styles.box}>
      <div className={bone("line", "short")} />
      <div className={bone("line")} />
      <div className={bone("line")} />
      <div className={bone("button")} />
    </div>
  );
}

/** The cart and the order form: lines on the left, the money box on the right. */
export function SplitSkeleton() {
  return (
    <Loading>
      <div className={bone("title")} />
      <div className={styles.split}>
        <RowBones count={3} thumbs />
        <BoxBones />
      </div>
    </Loading>
  );
}

export function OrdersSkeleton() {
  return (
    <Loading>
      <div className={bone("title")} />
      <RowBones count={5} thumbs={false} />
    </Loading>
  );
}
