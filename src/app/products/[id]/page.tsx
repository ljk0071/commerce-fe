import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeading } from "@/components/PageHeading";
import { ProductImage } from "@/components/ProductImage";
import { AddToCartForm } from "@/features/cart/AddToCartForm";
import { StockBadge } from "@/features/products/StockBadge";
import { productListHref } from "@/features/products/query";
import { getCart } from "@/lib/api/cart";
import { getProduct } from "@/lib/api/catalog";
import { formatPrice } from "@/lib/format";
import { parseId } from "@/lib/ids";
import { getSessionToken } from "@/lib/session";
import slip from "@/components/slip.module.css";
import styles from "./page.module.css";

async function findProduct(params: PageProps<"/products/[id]">["params"]) {
  const productId = parseId((await params).id);
  return productId === null ? null : getProduct(productId);
}

async function quantityInCart(productId: number): Promise<number> {
  const token = await getSessionToken();
  if (!token) return 0;
  const cart = await getCart(token).catch(() => null);
  return cart?.items.find((item) => item.productId === productId)?.quantity ?? 0;
}

export async function generateMetadata({ params }: PageProps<"/products/[id]">): Promise<Metadata> {
  const product = await findProduct(params);
  return { title: product ? product.name : "상품을 찾을 수 없습니다" };
}

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const product = await findProduct(params);
  if (!product) notFound();
  const inCart = await quantityInCart(product.id);
  const [mainImage, ...moreImages] = product.images;
  const orderable = Math.min(product.maxPerOrder, product.stockQuantity);

  return (
    <div className={styles.page}>
      <Breadcrumbs
        items={[
          { href: "/", label: "홈" },
          {
            href: productListHref({ category: product.category.slug, q: undefined, sort: "NEWEST" }),
            label: product.category.name,
          },
          { href: `/products/${product.id}`, label: product.name },
        ]}
      />
      <div className={styles.layout}>
        <div
          className={styles.gallery}
          {...(moreImages.length > 0 ? { role: "region", "aria-label": "상품 사진", tabIndex: 0 } : {})}
        >
          {mainImage ? (
            <ProductImage image={mainImage} sizes="(min-width: 48em) 36rem, 100vw" priority className={styles.image} />
          ) : null}
          {moreImages.map((image) => (
            <ProductImage key={image.url} image={image} sizes="(min-width: 48em) 36rem, 100vw" className={styles.image} />
          ))}
        </div>
        <div className={styles.info}>
          <PageHeading>{product.name}</PageHeading>
          <div className={styles.priceRow}>
            <p className={styles.price}>{formatPrice(product.price)}</p>
            <p className={styles.stock}>
              <StockBadge status={product.stockStatus} />
              {product.stockStatus === "LOW_STOCK" ? <span>{product.stockQuantity}개 남았습니다.</span> : null}
            </p>
          </div>
          <div className={styles.purchase}>
            <p className={styles.note}>한 번에 최대 {product.maxPerOrder}개까지 주문할 수 있습니다.</p>
            {orderable > 0 ? (
              <AddToCartForm productId={product.id} maxQuantity={orderable} inCart={inCart} />
            ) : (
              <p className={`${slip.slip} ${slip.error}`}>품절되어 지금은 담을 수 없습니다.</p>
            )}
          </div>
          <p className={styles.description}>{product.description}</p>
        </div>
      </div>
    </div>
  );
}
