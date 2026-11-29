import type { CSSProperties, ReactNode } from "react";
import styles from "./skeleton.module.css";

/**
 * The page shapes the cart, the order form and the orders show from their loading.tsx while they load. Each
 * line of type is a bar one line-height tall in that line's own type size. One line in a live region tells a
 * screen reader the page is loading. The product list and the product page have none: a slow move to them keeps
 * the page being left, dimmed (see NavigationProgress).
 */

function Loading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p role="status" className="visually-hidden">
        불러오는 중
      </p>
      {children}
    </div>
  );
}

const cx = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(" ");

/** A line of type: as tall as the line it stands for, with a bar the height of the letters in its middle. */
function Line({ className, width }: { className?: string; width: string }) {
  return <div aria-hidden="true" className={cx(styles.bone, styles.text, className)} style={{ inlineSize: width } as CSSProperties} />;
}

/** A block that is all bone: a photo frame, a field, a button. */
function Block({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx(styles.bone, className)} />;
}

function RowBones({ count, thumbs }: { count: number; thumbs: boolean }) {
  return (
    <div className={styles.rows}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={thumbs ? styles.row : cx(styles.row, styles.plain)}>
          {thumbs ? <Block className={styles.thumb} /> : null}
          <div className={styles.rowText}>
            <Line width="70%" />
            <Line className={styles.small} width="40%" />
            <Line className={styles.small} width="30%" />
          </div>
        </div>
      ))}
    </div>
  );
}

function BoxBones() {
  return (
    <div className={styles.box}>
      <Line width="40%" />
      <Line width="100%" />
      <Line width="100%" />
      <Block className={styles.button} />
    </div>
  );
}

/** The cart and the order form: lines on the left, the money box on the right. */
export function SplitSkeleton() {
  return (
    <Loading className={styles.page}>
      <div aria-hidden="true" className={styles.page}>
        <Line className={styles.h1} width="8rem" />
        <div className={styles.split}>
          <RowBones count={3} thumbs />
          <BoxBones />
        </div>
      </div>
    </Loading>
  );
}

export function OrdersSkeleton() {
  return (
    <Loading className={styles.page}>
      <div aria-hidden="true" className={styles.page}>
        <Line className={styles.h1} width="8rem" />
        <RowBones count={5} thumbs={false} />
      </div>
    </Loading>
  );
}
