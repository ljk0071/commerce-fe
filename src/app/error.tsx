"use client";

import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useEffect } from "react";
import { IntentLink as Link } from "@/components/IntentLink";
import buttonStyles from "@/components/button.module.css";
import { useInModalSlot } from "@/components/ModalSlot";
import { PageHeading } from "@/components/PageHeading";
import styles from "./status-page.module.css";

const RELOADED_KEY = "reloaded-for-new-deployment";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const newDeployment = unstable_isUnrecognizedActionError(error);
  useEffect(() => {
    // A form sent from a page loaded before a deploy names a Server Action the new server does not have. Loading
    // the page again gets the new one. Once a minute at most, so a server that keeps refusing shows this page.
    if (!newDeployment) return;
    const last = Number(sessionStorage.getItem(RELOADED_KEY));
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    location.reload();
  }, [newDeployment]);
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
