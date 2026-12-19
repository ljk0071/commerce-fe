"use client";

import { loadTossPayments, type TossPaymentsWidgets } from "@tosspayments/tosspayments-sdk";
import { useEffect, useRef, useState } from "react";
import { announce } from "@/components/announce";
import buttonStyles from "@/components/button.module.css";
import { AlertIcon } from "@/components/icons";
import noticeStyles from "@/components/notice.module.css";
import { BusyLabel } from "@/components/BusyLabel";
import { Spinner } from "@/components/Spinner";
import type { PaymentCheckout } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import styles from "./PaymentWidget.module.css";

/** Toss renders into these ids. One page holds one payment UI and one agreement UI, so the ids are fixed. */
const METHODS_ID = "payment-methods";
const AGREEMENT_ID = "payment-agreement";
const CANCEL_CODES: ReadonlySet<string> = new Set(["USER_CANCEL", "PAY_PROCESS_CANCELED"]);

type Phase = "loading" | "ready" | "requesting" | "failed";
type Notice = { kind: "error" | "info"; text: string } | null;

/** Why the pay button is disabled, read out as its description. */
const BLOCKED_HINT: Record<Phase, string | null> = {
  loading: "결제 수단을 불러오는 중입니다.",
  failed: "결제 수단을 불러오지 못해 결제할 수 없습니다.",
  requesting: null,
  ready: null,
};
const TERMS_HINT = "필수 약관에 동의해야 결제할 수 있습니다.";
const EXPIRED_HINT = "결제 기한이 지나 결제할 수 없습니다. 주문 상세에서 주문 상태를 확인해 주세요.";

/**
 * Whether the payment deadline has passed. Past it the backend refuses the confirm with 409 ORDER_NOT_PAYABLE, but
 * only after the card was authenticated at Toss, so the button stops before that.
 */
function usePastDue(dueAt: string): boolean {
  const [pastDue, setPastDue] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPastDue(true), Math.max(0, new Date(dueAt).getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [dueAt]);
  return pastDue;
}

function sdkError(error: unknown): { code: string | undefined; message: string | undefined } {
  const record = typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    message: typeof record.message === "string" ? record.message : undefined,
  };
}

/**
 * Loads the SDK and renders both widgets with the server's amount. A new attempt re-renders after a failure.
 * Mounts and unmounts run one after another, because Toss allows one widget per selector at a time.
 */
function useTossWidgets({ clientKey, customerKey, amount }: PaymentCheckout, attempt: number) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [agreed, setAgreed] = useState(true);
  const widgets = useRef<TossPaymentsWidgets | null>(null);
  const lifecycle = useRef<Promise<void> | null>(null);
  const value = amount.amount;

  useEffect(() => {
    let active = true;
    let rendered: { destroy(): Promise<void> }[] = [];
    const destroyAll = async () => {
      await Promise.allSettled(rendered.map((widget) => widget.destroy()));
      rendered = [];
    };
    const mount = async () => {
      if (!active) return;
      try {
        const instance = (await loadTossPayments(clientKey)).widgets({ customerKey });
        await instance.setAmount({ currency: "KRW", value });
        const [methods, agreement] = await Promise.allSettled([
          instance.renderPaymentMethods({ selector: `#${METHODS_ID}`, variantKey: "DEFAULT" }),
          instance.renderAgreement({ selector: `#${AGREEMENT_ID}`, variantKey: "AGREEMENT" }),
        ]);
        rendered = [methods, agreement].flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
        if (methods.status === "rejected" || agreement.status === "rejected") throw new Error("widget render failed");
        if (!active) return;
        agreement.value.on("agreementStatusChange", (status) => setAgreed(status.agreedRequiredTerms));
        widgets.current = instance;
        setPhase("ready");
      } catch {
        await destroyAll();
        if (active) setPhase("failed");
      }
    };
    lifecycle.current = (lifecycle.current ?? Promise.resolve()).then(mount);
    return () => {
      active = false;
      widgets.current = null;
      lifecycle.current = (lifecycle.current ?? Promise.resolve()).then(destroyAll);
    };
  }, [clientKey, customerKey, value, attempt]);

  useEffect(() => {
    // Back from the Toss window restores this page from the bfcache with the button still busy.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPhase((current) => (current === "requesting" ? "ready" : current));
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  return { phase, setPhase, agreed, widgets };
}

/**
 * The Toss payment widget (SDK v2): payment methods, terms, and a pay button that stays disabled until both render.
 * requestPayment sends the browser to Toss, which returns to successUrl or failUrl on this origin.
 */
export function PaymentWidget({ orderId, checkout }: { orderId: string; checkout: PaymentCheckout }) {
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<Notice>(null);
  const { phase, setPhase, agreed, widgets } = useTossWidgets(checkout, attempt);
  const pastDue = usePastDue(checkout.paymentDueAt);
  const hint = pastDue ? EXPIRED_HINT : (BLOCKED_HINT[phase] ?? (agreed ? null : TERMS_HINT));

  async function pay() {
    const instance = widgets.current;
    if (pastDue || phase !== "ready" || !agreed || !instance) return;
    setPhase("requesting");
    setNotice(null);
    const base = `${window.location.origin}/orders/${orderId}/payment`;
    try {
      await instance.requestPayment({
        orderId: checkout.tossOrderId,
        orderName: checkout.orderName,
        successUrl: `${base}/success`,
        failUrl: `${base}/fail`,
        customerEmail: checkout.customerEmail,
        customerName: checkout.customerName,
      });
    } catch (error) {
      const { code, message } = sdkError(error);
      setPhase("ready");
      if (code !== undefined && CANCEL_CODES.has(code)) {
        const text = "결제를 취소했습니다. 다시 결제하려면 결제하기를 눌러 주세요.";
        setNotice({ kind: "info", text });
        announce(text);
      } else {
        setNotice({ kind: "error", text: message ?? "결제창을 열지 못했습니다. 다시 시도해 주세요." });
      }
    }
  }

  return (
    <section aria-labelledby="payment-method-heading" className={styles.widget}>
      <h2 id="payment-method-heading">결제 수단</h2>
      {phase === "loading" ? (
        <div className={styles.placeholder}>
          <Spinner label="결제 수단을 불러오는 중" />
        </div>
      ) : null}
      {phase === "failed" ? (
        <div role="alert" className={`${noticeStyles.notice} ${noticeStyles.error}`}>
          <AlertIcon />
          <div className={styles.failed}>
            <p>결제 화면을 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 불러와 주세요.</p>
            <button
              type="button"
              className={buttonStyles.button}
              onClick={() => {
                setPhase("loading");
                setAttempt((count) => count + 1);
              }}
            >
              다시 불러오기
            </button>
          </div>
        </div>
      ) : null}
      <div id={METHODS_ID} className={styles.slot} />
      <div id={AGREEMENT_ID} className={styles.slot} />
      {notice ? (
        <p
          role={notice.kind === "error" ? "alert" : undefined}
          className={notice.kind === "error" ? `${noticeStyles.notice} ${noticeStyles.error}` : noticeStyles.notice}
        >
          {notice.kind === "error" ? <AlertIcon /> : null}
          <span>{notice.text}</span>
        </p>
      ) : null}
      <button
        type="button"
        className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
        aria-disabled={hint !== null || phase === "requesting" || undefined}
        aria-describedby={hint ? "payment-button-hint" : undefined}
        onClick={pay}
      >
        <BusyLabel busy={phase === "requesting"} busyLabel="결제창을 여는 중">
          {formatPrice(checkout.amount)} 결제하기
        </BusyLabel>
      </button>
      {hint ? (
        <p id="payment-button-hint" className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </section>
  );
}
