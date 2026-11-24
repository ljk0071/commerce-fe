import type { ReactNode, Ref } from "react";
import styles from "./form.module.css";

export function FormAlert({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} tabIndex={-1} role="alert" className={styles.alert}>
      {children}
    </div>
  );
}
