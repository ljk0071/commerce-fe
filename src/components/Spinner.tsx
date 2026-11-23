import styles from "./Spinner.module.css";

export function Spinner({ label = "불러오는 중" }: { label?: string }) {
  return <progress className={styles.spinner} aria-label={label} />;
}
