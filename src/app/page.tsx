import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import { Pagination } from "@/features/feed/Pagination";
import { ProductFeed } from "@/features/products/ProductFeed";
import { ProductFilters } from "@/features/products/ProductFilters";
import { parseProductQuery, productListHref, productSearchParams } from "@/features/products/query";
import { listCategories, listProducts } from "@/lib/api/catalog";
import type { Category, ProductQuery } from "@/lib/api/types";
import { formatCount } from "@/lib/format";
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
  const [categories, products] = await Promise.all([listCategories(), listProducts(query)]);
  const filterParams = productSearchParams(filter);
  const beyondLastPage = products.totalPages > 0 && page > products.totalPages;

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <PageHeading>{headingFor(query, categories)}</PageHeading>
        <p className={styles.count}>상품 {formatCount(products.totalElements)}개</p>
      </div>
      <ProductFilters filter={filter} categories={categories} />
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
            <>
              <p>이 페이지에는 상품이 없습니다.</p>
              <Link href={productListHref(filter)}>첫 페이지로 가기</Link>
            </>
          ) : (
            <>
              <p>조건에 맞는 상품이 없습니다.</p>
              <Link href="/">전체 상품 보기</Link>
            </>
          )
        }
      />
    </div>
  );
}
