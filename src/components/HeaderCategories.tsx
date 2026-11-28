"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import { usePathname, useSearchParams } from "next/navigation";
import { SORTS } from "@/features/products/query";
import type { Category } from "@/lib/api/types";
import { LinkPending } from "./LinkPending";
import styles from "./SiteHeader.module.css";

/**
 * The shop's category menu: plain text links on a desktop, a row that scrolls sideways on a phone. It keeps the
 * sort already in the URL and drops the search and the page, the way a shop's menu starts a fresh list.
 */
export function HeaderCategories({ categories }: { categories: Category[] }) {
  const params = useSearchParams();
  const onList = usePathname() === "/";
  const current = onList ? params.get("category") : null;
  const sort = onList ? SORTS.find((option) => option.value === params.get("sort"))?.value : undefined;

  function hrefFor(slug?: string) {
    const next = new URLSearchParams();
    if (slug) next.set("category", slug);
    if (sort && sort !== "NEWEST") next.set("sort", sort);
    const search = next.toString();
    return search ? `/?${search}` : "/";
  }

  if (categories.length === 0) return null;

  return (
    <nav aria-label="카테고리" className={styles.categories}>
      <ul role="list">
        <li>
          <Link href={hrefFor()} className={styles.category} aria-current={onList && !current ? "page" : undefined}>
            전체
            <LinkPending />
          </Link>
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              href={hrefFor(category.slug)}
              className={styles.category}
              aria-current={current === category.slug ? "page" : undefined}
            >
              {category.name}
              <LinkPending />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
