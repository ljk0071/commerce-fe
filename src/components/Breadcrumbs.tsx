import { IntentLink as Link } from "@/components/IntentLink";
import styles from "./Breadcrumbs.module.css";
import { ReturnLink } from "./ReturnLink";

export interface Crumb {
  href: string;
  label: string;
}

/** The last crumb is the current page. The others may lead back to the list just left (see ReturnLink). */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="이동 경로" className={styles.breadcrumbs}>
      <ol>
        {items.map((item, index) => (
          <li key={item.href}>
            {index === items.length - 1 ? (
              <Link href={item.href} aria-current="page">
                {item.label}
              </Link>
            ) : (
              <ReturnLink href={item.href}>{item.label}</ReturnLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
