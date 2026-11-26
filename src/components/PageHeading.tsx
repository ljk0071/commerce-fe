import type { ReactNode } from "react";
import styles from "./PageHeading.module.css";

/** The page's single h1. The skip link targets its id, so it is the first thing in the main content. */
export function PageHeading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1 id="content" tabIndex={-1} className={className ? `${styles.heading} ${className}` : styles.heading}>
      {children}
    </h1>
  );
}
