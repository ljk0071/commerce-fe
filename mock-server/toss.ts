// Toss Payments as the mock backend sees it. "sandbox" calls the real Toss test API with a test secret key;
// "fake" answers on its own with no network, for unit and Playwright tests.
// Docs: https://docs.tosspayments.com/reference#결제-승인, https://docs.tosspayments.com/reference#결제-취소
import { createHash } from 'node:crypto';

/** Toss's public test keys for the payment widget, from https://github.com/tosspayments/tosspayments-sample. Anyone may use them. */
export const DOCS_CLIENT_KEY = 'test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm';
export const DOCS_SECRET_KEY = 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6';
const API = 'https://api.tosspayments.com/v1/payments';
const TIMEOUT_MS = 10_000;

/** The Payment object fields the mock keeps. status is DONE for an approved card, transfer or easy pay. */
export type TossApproval = { status: string; method: string; approvedAt: Date; receiptUrl: string | null };
export type TossFailure = { code: string; message: string };
export type TossResult<T> = { ok: true; value: T } | { ok: false; error: TossFailure };
export type ConfirmRequest = { paymentKey: string; orderId: string; amount: number };

export interface TossGateway {
  readonly clientKey: string;
  confirm(request: ConfirmRequest): Promise<TossResult<TossApproval>>;
  cancel(paymentKey: string, cancelReason: string): Promise<TossResult<null>>;
}

/** Toss keeps an Idempotency-Key for 15 days per key, URL and method, so one key per paymentKey makes a retry safe. */
export const tossIdempotencyKey = (operation: 'confirm' | 'cancel', paymentKey: string) =>
  createHash('sha256').update(`${operation}:${paymentKey}`).digest('hex');

/**
 * confirm approves any paymentKey as a card payment, except one starting with "fail_", which Toss-style rejects.
 * cancel refunds any payment, except one whose paymentKey starts with "refund_fail_", which Toss-style fails.
 */
export function createFakeToss(now: () => Date = () => new Date()): TossGateway {
  return {
    clientKey: DOCS_CLIENT_KEY,
    async confirm({ paymentKey }) {
      if (paymentKey.startsWith('fail_')) return { ok: false, error: { code: 'REJECT_CARD_PAYMENT', message: '한도초과 혹은 잔액부족으로 결제에 실패했습니다.' } };
      return { ok: true, value: { status: 'DONE', method: '카드', approvedAt: now(), receiptUrl: `https://example.com/fake-toss/receipts/${encodeURIComponent(paymentKey)}` } };
    },
    async cancel(paymentKey) {
      if (paymentKey.startsWith('refund_fail_')) return { ok: false, error: { code: 'FAILED_INTERNAL_SYSTEM_PROCESSING', message: '내부 시스템 처리 작업이 실패했습니다.' } };
      return { ok: true, value: null };
    },
  };
}

type SandboxOptions = { clientKey: string; secretKey: string; fetch?: typeof fetch };

export function createSandboxToss({ clientKey, secretKey, fetch: send = fetch }: SandboxOptions): TossGateway {
  const authorization = `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;

  async function post(path: string, idempotencyKey: string, body: object): Promise<TossResult<Record<string, unknown>>> {
    const response = await send(`${API}${path}`, {
      method: 'POST',
      headers: { Authorization: authorization, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (response.ok) return { ok: true, value: json };
    // A Toss 5xx does not say whether the payment went through, so it is no rejection: the mock answers 500.
    if (response.status >= 500) throw new Error(`Toss answered ${response.status} ${String(json.code)}`);
    const code = typeof json.code === 'string' ? json.code : `HTTP_${response.status}`;
    const message = typeof json.message === 'string' ? json.message : '토스페이먼츠가 요청을 처리하지 못했습니다.';
    return { ok: false, error: { code, message } };
  }

  return {
    clientKey,
    async confirm(request) {
      const result = await post('/confirm', tossIdempotencyKey('confirm', request.paymentKey), request);
      if (!result.ok) return result;
      const payment = result.value;
      const receipt = payment.receipt as { url?: unknown } | null | undefined;
      return {
        ok: true,
        value: {
          status: String(payment.status),
          method: typeof payment.method === 'string' ? payment.method : '알 수 없음',
          approvedAt: typeof payment.approvedAt === 'string' ? new Date(payment.approvedAt) : new Date(),
          receiptUrl: typeof receipt?.url === 'string' ? receipt.url : null,
        },
      };
    },
    async cancel(paymentKey, cancelReason) {
      const result = await post(`/${encodeURIComponent(paymentKey)}/cancel`, tossIdempotencyKey('cancel', paymentKey), { cancelReason });
      return result.ok ? { ok: true, value: null } : result;
    },
  };
}
