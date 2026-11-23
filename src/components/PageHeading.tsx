import type { ReactNode } from "react";
import styles from "./PageHeading.module.css";

/** The page's single h1. The skip link targets its id. */
export function PageHeading({ children }: { children: ReactNode }) {
  return (
    <h1 id="content" tabIndex={-1} className={styles.heading}>
      {children}
    </h1>
  );
}
