import { IntentLink as Link } from "@/components/IntentLink";
import { LinkPending } from "@/components/LinkPending";
import { formatCount } from "@/lib/format";
import { productListHref, SORTS, type ProductFilter } from "./query";
import styles from "./ListToolbar.module.css";

/** How many products the filter found, and the sort. Every sort is a link, so the URL stays the state. */
export function ListToolbar({ filter, total }: { filter: ProductFilter; total: number }) {
  return (
    <div className={styles.toolbar}>
      <p className={styles.count}>총 {formatCount(total)}개</p>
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
    </div>
  );
}
