import { IntentLink as Link } from "@/components/IntentLink";
import styles from "./Breadcrumbs.module.css";

export interface Crumb {
  href: string;
  label: string;
}

/** The last crumb is the current page. */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="이동 경로" className={styles.breadcrumbs}>
      <ol>
        {items.map((item, index) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={index === items.length - 1 ? "page" : undefined}>
              {item.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
