import { IntentLink as Link } from "@/components/IntentLink";
import { LinkPending } from "@/components/LinkPending";
import { ProductImage } from "@/components/ProductImage";
import type { ProductSummary } from "@/lib/api/types";
import { Price } from "./Price";
import styles from "./ProductCard.module.css";

/** Four across at 1280px, three from 48em, two on a phone. */
const GRID_SIZES = "(min-width: 64em) 19rem, (min-width: 48em) 31vw, 46vw";

interface ProductCardProps {
  product: ProductSummary;
  priority: boolean;
  /** The widths the card takes in its own layout. The default is the product grid's. */
  sizes?: string;
}

/** A photo in a 4:5 frame, then the brand, the name and the price. No border, no shadow, no badges. */
export function ProductCard({ product, priority, sizes = GRID_SIZES }: ProductCardProps) {
  const soldOut = product.stockStatus === "SOLD_OUT";
  return (
    <article className={styles.card}>
      <div className={styles.frame}>
        <ProductImage
          image={product.thumbnail}
          alt=""
          sizes={sizes}
          priority={priority}
          className={soldOut ? `${styles.media} ${styles.faded}` : styles.media}
        />
        {soldOut ? <p className={styles.soldOut}>품절</p> : null}
      </div>
      <p className={styles.brand}>{product.brand}</p>
      <h2 className={styles.title}>
        <Link href={`/products/${product.id}`} className={styles.link}>
          {product.name}
          <LinkPending />
        </Link>
      </h2>
      <Price price={product.price} listPrice={product.listPrice} discountRate={product.discountRate} />
      {product.stockStatus === "LOW_STOCK" ? <p className={styles.low}>품절 임박</p> : null}
    </article>
  );
}
