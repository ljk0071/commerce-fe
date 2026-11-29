"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import buttonStyles from "@/components/button.module.css";
import { useInModalSlot } from "@/components/ModalSlot";
import { PageHeading } from "@/components/PageHeading";
import styles from "./status-page.module.css";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  // The page column already shows this; the copy Next also gives the @modal slot stays empty.
  if (useInModalSlot()) return null;
  return (
    <div className={`${styles.status} ${styles.centered}`}>
      <PageHeading>페이지를 불러오지 못했습니다</PageHeading>
      <p role="alert" className={styles.lead}>
        서버와 연결하는 중에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.
      </p>
      <div className={styles.actions}>
        <button type="button" className={`${buttonStyles.button} ${buttonStyles.primary}`} onClick={() => retry()}>
          다시 시도
        </button>
        <Link href="/" className={buttonStyles.button}>
          상품 목록으로
        </Link>
      </div>
    </div>
  );
}
