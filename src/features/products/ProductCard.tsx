import Link from "next/link";
import { LinkPending } from "@/components/LinkPending";
import { ProductImage } from "@/components/ProductImage";
import type { ProductSummary } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { StockBadge } from "./StockBadge";
import styles from "./ProductCard.module.css";

export function ProductCard({ product, priority }: { product: ProductSummary; priority: boolean }) {
  return (
    <article className={styles.card}>
      <ProductImage
        image={product.thumbnail}
        alt=""
        sizes="(min-width: 48em) 18rem, 50vw"
        priority={priority}
        className={styles.media}
      />
      <h2 className={styles.title}>
        <Link href={`/products/${product.id}`} className={styles.link}>
          {product.name}
          <LinkPending />
        </Link>
      </h2>
      <div className={styles.meta}>
        <p className={styles.price}>{formatPrice(product.price)}</p>
        <StockBadge status={product.stockStatus} inCard />
      </div>
    </article>
  );
}
