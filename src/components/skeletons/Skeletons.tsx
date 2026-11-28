import type { CSSProperties, ReactNode } from "react";
import listPage from "@/app/page.module.css";
import detail from "@/app/products/[id]/page.module.css";
import addToCart from "@/features/cart/AddToCartForm.module.css";
import home from "@/features/home/home.module.css";
import card from "@/features/products/ProductCard.module.css";
import feed from "@/features/products/ProductFeed.module.css";
import toolbar from "@/features/products/ListToolbar.module.css";
import styles from "./skeleton.module.css";

/**
 * The page shapes shown while a page loads. The product list, the front page and the product page are drawn
 * with those pages' own layout classes, and each line of type is a bar one line-height tall in that line's own
 * type size, so every block lands where the real one will and nothing jumps when the page arrives. One line in a
 * live region tells a screen reader the page is loading.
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

function Cards({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className={feed.grid}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={card.card}>
          <Block className={card.frame} />
          <Line className={card.brand} width="40%" />
          <Line className={card.title} width="85%" />
          <Line className={styles.price} width="45%" />
        </div>
      ))}
    </div>
  );
}

/** A filtered list (a category, a search, a sort): its title, the count and sorts, then the grid. */
export function ListSkeleton() {
  return (
    <Loading className={listPage.list}>
      <Line className={styles.h1} width="8rem" />
      <div aria-hidden="true" className={toolbar.toolbar}>
        <Line className={toolbar.count} width="4rem" />
        <Line className={toolbar.count} width="12rem" />
      </div>
      <Cards count={8} />
    </Loading>
  );
}

/** The shop's own front page: the banner's text and photo grid, which is all the first screen holds. */
export function HomeSkeleton() {
  return (
    <Loading>
      <div aria-hidden="true" className={home.banner}>
        <div className={home.bannerText}>
          <Line className={home.eyebrow} width="3rem" />
          <Line className={home.headline} width="10rem" />
          <Line className={home.blurb} width="min(24rem, 90%)" />
          <div className={cx(home.cta, styles.ctaRoom)}>
            <Line width="6rem" />
          </div>
        </div>
        <div className={home.photos}>
          <Block className={cx(home.frame, home.lead)} />
          <Block className={home.frame} />
          <Block className={home.frame} />
        </div>
      </div>
    </Loading>
  );
}

/** A product: the trail, the photo, and the buying column line by line. */
export function ProductSkeleton() {
  return (
    <Loading className={detail.page}>
      <div aria-hidden="true" className={styles.crumbs}>
        <Line className={styles.small} width="11rem" />
      </div>
      <div aria-hidden="true" className={detail.layout}>
        <div className={detail.gallery}>
          <Block className={detail.frame} />
        </div>
        <div className={detail.buy}>
          <Line className={detail.brand} width="4rem" />
          <Line className={styles.productName} width="12rem" />
          <Line className={styles.bigPrice} width="9rem" />
          {/* The 정가 line under a sale price; most of the catalog's first screen is on sale. */}
          <Line className={styles.price} width="5rem" />
          <div className={detail.facts}>
            <div>
              <Line width="16rem" />
            </div>
            <div>
              <Line width="14rem" />
            </div>
          </div>
          <div className={addToCart.form}>
            <div className={addToCart.field}>
              <Line width="2rem" />
              <Block className={cx(addToCart.select, styles.field)} />
            </div>
            <Block className={styles.decision} />
          </div>
        </div>
      </div>
    </Loading>
  );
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
