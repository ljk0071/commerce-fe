import { IntentLink as Link } from "@/components/IntentLink";
import { PageJump } from "./PageJump";
import { pageWindow } from "./pageWindow";
import styles from "./Pagination.module.css";

interface PaginationProps {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}

/**
 * The page-number form's target, read from hrefFor(2): its path, the query it keeps, and the parameter whose
 * value is the page. So the form works for any list whose hrefFor builds a query-string URL.
 */
function jumpTarget(hrefFor: (page: number) => string) {
  const url = new URL(hrefFor(2), "http://shop.invalid");
  const pageParam = [...url.searchParams].find(([, value]) => value === "2")?.[0] ?? "page";
  url.searchParams.delete(pageParam);
  return { action: url.pathname, hidden: [...url.searchParams], pageParam };
}

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="페이지" className={styles.pagination}>
      <ul>
        {page > 1 ? (
          <>
            <li>
              <Link href={hrefFor(1)} className={styles.step}>
                처음<span className="visually-hidden"> 페이지</span>
              </Link>
            </li>
            <li>
              <Link href={hrefFor(page - 1)} rel="prev" className={styles.step}>
                이전<span className="visually-hidden"> 페이지</span>
              </Link>
            </li>
          </>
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
              </Link>
            </li>
          ),
        )}
        {page < totalPages ? (
          <>
            <li>
              <Link href={hrefFor(page + 1)} rel="next" className={styles.step}>
                다음<span className="visually-hidden"> 페이지</span>
              </Link>
            </li>
            <li>
              <Link href={hrefFor(totalPages)} className={styles.step}>
                끝<span className="visually-hidden"> 페이지</span>
              </Link>
            </li>
          </>
        ) : null}
      </ul>
      <PageJump {...jumpTarget(hrefFor)} page={page} totalPages={totalPages} />
    </nav>
  );
}
