import { IntentLink as Link } from "@/components/IntentLink";
import type { ReactNode } from "react";
import buttonStyles from "./button.module.css";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  children: ReactNode;
  /** The one way out of the empty screen. */
  action: { href: string; label: string };
}

/** An empty list or cart: what is missing, and the single action that fills it. */
export function EmptyState({ children, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <p className={styles.message}>{children}</p>
      <Link href={action.href} className={`${buttonStyles.button} ${buttonStyles.primary}`}>
        {action.label}
      </Link>
    </div>
  );
}
