import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/PageHeading";
import { Pagination } from "@/features/feed/Pagination";
import { FeaturedBanner } from "@/features/home/FeaturedBanner";
import { isFrontPage } from "@/features/home/curation";
import { loadHomeFeature } from "@/features/home/loadHomeFeature";
import { ProductShelf } from "@/features/home/ProductShelf";
import { ListToolbar } from "@/features/products/ListToolbar";
import { ProductFeed } from "@/features/products/ProductFeed";
import { parseProductQuery, productListHref, productSearchParams } from "@/features/products/query";
import { listCategories, listProducts } from "@/lib/api/catalog";
import type { Category, ProductQuery } from "@/lib/api/types";
import type { UiPage } from "@/lib/paging";
import styles from "./page.module.css";

function headingFor(query: ProductQuery, categories: Category[]) {
  const category = categories.find((item) => item.slug === query.category);
  if (query.q) return `‘${query.q}’ 검색 결과`;
  if (query.category && !category) return "없는 카테고리";
  return category ? category.name : "전체 상품";
}

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const query = parseProductQuery(await searchParams);
  const title = headingFor(query, await listCategories());
  return { title: query.page > 1 ? `${title} ${query.page}페이지` : title };
}

export default async function ProductListPage({ searchParams }: PageProps<"/">) {
  const query = parseProductQuery(await searchParams);
  const { page, ...filter } = query;
  // The banner and the curated rows belong to the shop's own front page. A category, a search or a sort turns
  // "/" into a filtered list, and a filtered list shows nothing but the list.
  const [categories, products, feature] = await Promise.all([
    listCategories(),
    listProducts(query),
    isFrontPage(query) ? loadHomeFeature() : null,
  ]);
  const filterParams = productSearchParams(filter);
  const beyondLastPage = products.totalPages > 0 && page > products.totalPages;
  const heading = headingFor(query, categories);
  // The banner's headline is the front page's h1, so the list below it is a section with its own h2.
  const listTitleId = feature?.banner ? "all-products-title" : "content";

  return (
    <div className={styles.page}>
      {feature?.banner ? <FeaturedBanner banner={feature.banner} /> : null}
      {feature?.shelves.map((shelf) => (
        <ProductShelf key={shelf.id} shelf={shelf} />
      ))}
      <section id="all-products" aria-labelledby={listTitleId} className={styles.list}>
        {feature?.banner ? (
          <h2 id={listTitleId} className={styles.listTitle}>
            {heading}
          </h2>
        ) : (
          <PageHeading>{heading}</PageHeading>
        )}
        <ListToolbar filter={filter} total={products.totalElements} />
        <ProductFeed
          listKey={`products?${productSearchParams(filter, page)}`}
          endpoint={`/bff/products?${filterParams}`}
          firstPage={products}
          pagination={
            <Pagination
              page={page}
              totalPages={products.totalPages}
              hrefFor={(target) => productListHref(filter, target as UiPage)}
            />
          }
          empty={
            beyondLastPage ? (
              <EmptyState action={{ href: productListHref(filter), label: "첫 페이지로 가기" }}>이 페이지에는 상품이 없습니다.</EmptyState>
            ) : (
              <EmptyState action={{ href: "/", label: "전체 상품 보기" }}>조건에 맞는 상품이 없습니다.</EmptyState>
            )
          }
        />
      </section>
    </div>
  );
}
