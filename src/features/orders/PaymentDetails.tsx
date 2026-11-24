import type { PaymentSummary } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import styles from "./PaymentDetails.module.css";

/** Toss sends the receipt address; only an https URL becomes a link. */
function receiptHref(receiptUrl: string | null): string | null {
  if (receiptUrl === null || !URL.canParse(receiptUrl)) return null;
  return new URL(receiptUrl).protocol === "https:" ? receiptUrl : null;
}

export function PaymentDetails({ payment }: { payment: PaymentSummary }) {
  const receipt = receiptHref(payment.receiptUrl);
  return (
    <section aria-labelledby="order-payment-heading" className={styles.payment}>
      <h2 id="order-payment-heading">결제 정보</h2>
      <dl className={styles.list}>
        <div>
          <dt>결제 수단</dt>
          <dd>{payment.method}</dd>
        </div>
        <div>
          <dt>승인 시각</dt>
          <dd>
            <time dateTime={payment.approvedAt}>{formatDateTime(payment.approvedAt)}</time>
          </dd>
        </div>
      </dl>
      {receipt ? (
        <a href={receipt} className={styles.receipt}>
          토스페이먼츠 영수증 보기
        </a>
      ) : null}
    </section>
  );
}
