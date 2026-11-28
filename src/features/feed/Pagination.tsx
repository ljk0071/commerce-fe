import { IntentLink as Link } from "@/components/IntentLink";
import { LinkPending } from "@/components/LinkPending";
import { pageWindow } from "./pageWindow";
import styles from "./Pagination.module.css";

interface PaginationProps {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="페이지" className={styles.pagination}>
      <ul>
        {page > 1 ? (
          <li>
            <Link href={hrefFor(page - 1)} rel="prev" className={styles.step}>
              이전<span className="visually-hidden"> 페이지</span>
              <LinkPending />
            </Link>
          </li>
        ) : null}
        {pageWindow(page, totalPages).map((slot, index) =>
          slot === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className={styles.gap}>
              …
            </li>
          ) : (
            <li key={slot}>
              <Link href={hrefFor(slot)} aria-current={slot === page ? "page" : undefined} className={styles.page}>
                {slot}
                <span className="visually-hidden">페이지</span>
                <LinkPending />
              </Link>
            </li>
          ),
        )}
        {page < totalPages ? (
          <li>
            <Link href={hrefFor(page + 1)} rel="next" className={styles.step}>
              다음<span className="visually-hidden"> 페이지</span>
              <LinkPending />
            </Link>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
