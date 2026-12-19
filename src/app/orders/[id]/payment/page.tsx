import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/IntentLink";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import buttonStyles from "@/components/button.module.css";
import { PageHeading } from "@/components/PageHeading";
import { PaymentWidget } from "@/features/payment/PaymentWidget";
import { ApiError } from "@/lib/api/errors";
import { startPaymentCheckout } from "@/lib/api/orders";
import type { PaymentCheckout } from "@/lib/api/types";
import { formatDateTime, formatPrice } from "@/lib/format";
import { parseId } from "@/lib/ids";
import { withSession } from "@/lib/session";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "결제" };

type Checkout = { ok: true; checkout: PaymentCheckout } | { ok: false; error: ApiError };

export default async function PaymentPage({ params }: PageProps<"/orders/[id]/payment">) {
  const orderId = parseId((await params).id);
  if (orderId === null) notFound();
  const result = await withSession(`/orders/${orderId}/payment`, async (session): Promise<Checkout> => {
    try {
      return { ok: true, checkout: await startPaymentCheckout(session, orderId) };
    } catch (error) {
      if (error instanceof ApiError && (error.code === "ORDER_NOT_PAYABLE" || error.code === "NOT_FOUND")) return { ok: false, error };
      throw error;
    }
  });
  if (!result.ok && result.error.code === "NOT_FOUND") notFound();

  return (
    <div className={styles.page}>
      <Breadcrumbs
        items={[
          { href: "/orders", label: "주문 내역" },
          { href: `/orders/${orderId}`, label: "주문 상세" },
          { href: `/orders/${orderId}/payment`, label: "결제" },
        ]}
      />
      <PageHeading>결제</PageHeading>
      {result.ok ? (
        <div className={styles.layout}>
          <section aria-labelledby="payment-order-heading" className={styles.summary}>
            <h2 id="payment-order-heading">주문 내용</h2>
            <dl className={styles.totals}>
              <div>
                <dt>상품</dt>
                <dd>{result.checkout.orderName}</dd>
              </div>
              <div>
                <dt>결제 기한</dt>
                <dd>
                  <time dateTime={result.checkout.paymentDueAt}>{formatDateTime(result.checkout.paymentDueAt)}</time>까지
                </dd>
              </div>
              <div className={styles.grand}>
                <dt>결제할 금액</dt>
                <dd>{formatPrice(result.checkout.amount)}</dd>
              </div>
            </dl>
            <Link href={`/orders/${orderId}`}>주문 상세 보기</Link>
          </section>
          <PaymentWidget orderId={orderId} checkout={result.checkout} />
        </div>
      ) : (
        <div className={styles.unpayable}>
          <p>{result.error.message}</p>
          <p>주문 상세에서 지금 상태를 확인해 주세요.</p>
          <Link href={`/orders/${orderId}`} className={`${buttonStyles.button} ${buttonStyles.primary}`}>
            주문 상세로
          </Link>
        </div>
      )}
    </div>
  );
}
