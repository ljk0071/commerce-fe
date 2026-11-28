import { IntentLink as Link } from "@/components/IntentLink";
import buttonStyles from "@/components/button.module.css";
import { PageHeading } from "@/components/PageHeading";
import styles from "./status-page.module.css";

export default function NotFound() {
  return (
    <div className={styles.status}>
      <PageHeading>페이지를 찾을 수 없습니다</PageHeading>
      <p className={styles.lead}>주소가 바뀌었거나 없는 페이지입니다.</p>
      <div className={styles.actions}>
        <Link href="/" className={`${buttonStyles.button} ${buttonStyles.primary}`}>
          상품 목록으로
        </Link>
      </div>
    </div>
  );
}
