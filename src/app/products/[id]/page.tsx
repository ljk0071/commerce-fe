import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import notice from "@/components/notice.module.css";
import { PageHeading } from "@/components/PageHeading";
import { ProductImage } from "@/components/ProductImage";
import { AddToCartForm } from "@/features/cart/AddToCartForm";
import { Price } from "@/features/products/Price";
import { productListHref } from "@/features/products/query";
import { getCart } from "@/lib/api/cart";
import { getProduct } from "@/lib/api/catalog";
import { parseId } from "@/lib/ids";
import { getSessionToken } from "@/lib/session";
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
  const [inCart, signedIn] = await Promise.all([
    quantityInCart(product.id),
    getSessionToken().then(Boolean),
  ]);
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
            <div className={styles.frame}>
              <ProductImage image={mainImage} sizes="(min-width: 48em) 640px, 100vw" priority className={styles.image} />
            </div>
          ) : null}
          {moreImages.map((image) => (
            <div key={image.url} className={styles.frame}>
              <ProductImage image={image} sizes="(min-width: 48em) 640px, 100vw" className={styles.image} />
            </div>
          ))}
        </div>

        <div className={styles.buy}>
          <p className={styles.brand}>{product.brand}</p>
          <PageHeading>{product.name}</PageHeading>
          <Price price={product.price} listPrice={product.listPrice} discountRate={product.discountRate} large />
          <dl className={styles.facts}>
            <div>
              <dt>배송비</dt>
              <dd>주문 금액에 따라 장바구니에서 계산됩니다.</dd>
            </div>
            <div>
              <dt>구매 수량</dt>
              <dd>한 번에 최대 {product.maxPerOrder}개까지 주문할 수 있습니다.</dd>
            </div>
            {product.stockStatus === "LOW_STOCK" ? (
              <div>
                <dt>재고</dt>
                <dd>{product.stockQuantity}개 남았습니다.</dd>
              </div>
            ) : null}
          </dl>
          {orderable > 0 ? (
            <AddToCartForm productId={product.id} maxQuantity={orderable} inCart={inCart} signedIn={signedIn} />
          ) : (
            <p className={notice.notice}>품절되어 지금은 담을 수 없습니다.</p>
          )}
        </div>
      </div>

      <section aria-labelledby="product-description-heading" className={styles.description}>
        <h2 id="product-description-heading">상품 설명</h2>
        <p>{product.description}</p>
      </section>
    </div>
  );
}
