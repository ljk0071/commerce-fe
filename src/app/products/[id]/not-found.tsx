import { IntentLink as Link } from "@/components/IntentLink";
import buttonStyles from "@/components/button.module.css";
import { PageHeading } from "@/components/PageHeading";
import styles from "../../status-page.module.css";

export default function ProductNotFound() {
  return (
    <div className={styles.status}>
      <PageHeading>상품을 찾을 수 없습니다</PageHeading>
      <p className={styles.lead}>판매가 끝났거나 주소가 잘못되었습니다.</p>
      <div className={styles.actions}>
        <Link href="/" className={`${buttonStyles.button} ${buttonStyles.primary}`}>
          다른 상품 보기
        </Link>
      </div>
    </div>
  );
}
