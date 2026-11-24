import Form from "next/form";
import Link from "next/link";
import buttonStyles from "@/components/button.module.css";
import { LinkPending } from "@/components/LinkPending";
import type { Category } from "@/lib/api/types";
import { productListHref, SORTS, type ProductFilter } from "./query";
import styles from "./ProductFilters.module.css";

/** Search, category and sort controls. Every control is a link or a GET form, so the URL is the state. */
export function ProductFilters({ filter, categories }: { filter: ProductFilter; categories: Category[] }) {
  return (
    <search className={styles.filters}>
      <Form action="/" className={styles.search}>
        <label htmlFor="product-search" className="visually-hidden">
          상품 검색
        </label>
        <input
          key={filter.q ?? ""}
          id="product-search"
          className={styles.searchInput}
          type="search"
          name="q"
          defaultValue={filter.q}
          maxLength={100}
          placeholder="상품명 검색…"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        {filter.category ? <input type="hidden" name="category" value={filter.category} /> : null}
        {filter.sort === "NEWEST" ? null : <input type="hidden" name="sort" value={filter.sort} />}
        <button type="submit" className={`${buttonStyles.button} ${buttonStyles.primary}`}>
          검색
        </button>
      </Form>

      <nav aria-label="카테고리">
        <ul role="list" className={styles.chips}>
          <li>
            <Link
              href={productListHref({ ...filter, category: undefined })}
              className={styles.chip}
              aria-current={filter.category ? undefined : "page"}
            >
              전체
              <LinkPending />
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={productListHref({ ...filter, category: category.slug })}
                className={styles.chip}
                aria-current={filter.category === category.slug ? "page" : undefined}
              >
                {category.name}
                <LinkPending />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="정렬">
        <ul role="list" className={styles.sorts}>
          {SORTS.map((sort) => (
            <li key={sort.value}>
              <Link
                href={productListHref({ ...filter, sort: sort.value })}
                className={styles.sort}
                aria-current={filter.sort === sort.value ? "page" : undefined}
              >
                {sort.label}
                <LinkPending />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </search>
  );
}
