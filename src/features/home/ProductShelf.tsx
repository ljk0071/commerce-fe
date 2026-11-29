import { IntentLink as Link } from "@/components/IntentLink";
import { ProductCard } from "@/features/products/ProductCard";
import type { HomeShelf } from "./curation";
import { ShelfControls } from "./ShelfControls";
import styles from "./home.module.css";

/** The widths a shelf card takes: a little under half a phone, 224px on a desktop. */
const SHELF_SIZES = "(min-width: 64em) 224px, (min-width: 48em) 208px, 42vw";

/**
 * One curated row. The row itself is a native scroller with scroll snap, so touch, the scroll wheel and the
 * Tab key all move it without script; the previous and next buttons are an extra on wider screens.
 */
export function ProductShelf({ shelf }: { shelf: HomeShelf }) {
  const headingId = `shelf-${shelf.id}`;
  const trackId = `shelf-track-${shelf.id}`;
  return (
    <section aria-labelledby={headingId} className={styles.shelf}>
      <div className={styles.shelfHead}>
        <h2 id={headingId} className={styles.shelfTitle}>
          {shelf.title}
        </h2>
        <div className={styles.shelfActions}>
          {shelf.link ? (
            <Link href={shelf.link.href} className={styles.shelfLink}>
              {shelf.link.label}
            </Link>
          ) : null}
          <ShelfControls trackId={trackId} title={shelf.title} />
        </div>
      </div>
      <ul role="list" id={trackId} className={styles.track}>
        {shelf.products.map((product) => (
          <li key={product.id} className={styles.slot}>
            <ProductCard product={product} priority={false} sizes={SHELF_SIZES} />
          </li>
        ))}
      </ul>
    </section>
  );
}
