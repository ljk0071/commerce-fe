import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/IntentLink";
import { notFound, redirect } from "next/navigation";
import buttonStyles from "@/components/button.module.css";
import { PageHeading } from "@/components/PageHeading";
import { restoreToCart } from "@/features/orders/actions";
import { OrderStatusBadge } from "@/features/orders/OrderStatusBadge";
import { parseFailQuery, parseRetry } from "@/features/payment/toss-return";
import { getOrder } from "@/lib/api/orders";
import { formatDateTime } from "@/lib/format";
import { parseId } from "@/lib/ids";
import { withSession } from "@/lib/session";
import styles from "../../../../status-page.module.css";

export const metadata: Metadata = { title: "결제 결과" };

/** Toss's failUrl, and where the success handler sends a refused confirm. Retry shows only while the backend allows PAY. */
export default async function PaymentFailPage({ params, searchParams }: PageProps<"/orders/[id]/payment/fail">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const orderId = parseId(id);
  if (orderId === null) notFound();
  const order = await withSession(`/orders/${orderId}`, (session) => getOrder(session, orderId));
  if (!order) notFound();
  if (order.payment) redirect(`/orders/${orderId}`);

  const failure = parseFailQuery(query.code, query.message);
  const retryConfirm = parseRetry(orderId, query.retry);
  const canPay = order.allowedActions.includes("PAY");

  return (
    <div className={styles.status}>
      <PageHeading>{failure.title}</PageHeading>
      <p>
        <span className="visually-hidden">주문 상태 </span>
        <OrderStatusBadge status={order.status} large />
      </p>
      <p className={styles.lead}>{failure.message}</p>
      {failure.code && !failure.cancelled ? <p className={styles.muted}>오류 코드 {failure.code}</p> : null}
      {canPay && order.paymentDueAt ? (
        <p>
          주문은 결제 대기 상태로 남아 있습니다. <time dateTime={order.paymentDueAt}>{formatDateTime(order.paymentDueAt)}</time>
          까지 다시 결제할 수 있습니다.
        </p>
      ) : (
        <p>이 주문은 지금 결제할 수 없습니다. 주문 상세에서 상태를 확인해 주세요.</p>
      )}
      <div className={styles.actions}>
        {retryConfirm ? (
          <a href={retryConfirm} className={`${buttonStyles.button} ${buttonStyles.primary}`}>
            결제 승인 다시 요청
          </a>
        ) : canPay ? (
          <Link href={`/orders/${orderId}/payment`} className={`${buttonStyles.button} ${buttonStyles.primary}`}>
            다시 결제하기
          </Link>
        ) : order.status === "CANCELLED" ? (
          <form action={restoreToCart}>
            <input type="hidden" name="orderId" value={orderId} />
            <button type="submit" className={`${buttonStyles.button} ${buttonStyles.primary}`}>
              주문 상품 다시 담기
            </button>
          </form>
        ) : null}
        <Link href={`/orders/${orderId}`} className={buttonStyles.button}>
          주문 상세로
        </Link>
      </div>
    </div>
  );
}
