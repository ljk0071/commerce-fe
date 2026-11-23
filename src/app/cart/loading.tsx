import { Spinner } from "@/components/Spinner";
import styles from "../status-page.module.css";

export default function Loading() {
  return (
    <div className={styles.loading}>
      <Spinner label="불러오는 중" />
    </div>
  );
}
