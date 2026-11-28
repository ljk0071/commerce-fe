"use client";

import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import buttonStyles from "./button.module.css";
import { formNavigationStarted } from "./navigation-progress";
import styles from "./SiteHeader.module.css";

/**
 * A GET form, so a search is a URL and the back button works. On the list page it carries the category and sort
 * already in the URL, so searching narrows the list the shopper is looking at instead of resetting it.
 */
export function HeaderSearch() {
  const params = useSearchParams();
  const onList = usePathname() === "/";
  const q = (onList && params.get("q")) || "";
  const category = onList ? params.get("category") : null;
  const sort = onList ? params.get("sort") : null;

  return (
    <search className={styles.search}>
      <Form action="/" className={styles.searchForm} onSubmit={formNavigationStarted}>
        <label htmlFor="product-search" className="visually-hidden">
          상품 검색
        </label>
        <input
          key={q}
          id="product-search"
          className={styles.searchInput}
          type="search"
          name="q"
          defaultValue={q}
          maxLength={100}
          placeholder="상품명 검색"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        {category ? <input type="hidden" name="category" value={category} /> : null}
        {sort ? <input type="hidden" name="sort" value={sort} /> : null}
        <button type="submit" className={`${buttonStyles.button} ${styles.searchButton}`}>
          검색
        </button>
      </Form>
    </search>
  );
}
