// Toss Payments as the mock backend sees it. "sandbox" calls the real Toss test API with a test secret key;
// "fake" answers on its own with no network, for unit and Playwright tests.
// Docs: https://docs.tosspayments.com/reference#결제-승인, https://docs.tosspayments.com/reference#결제-취소
import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

/** Toss's public test keys for the payment widget, from https://github.com/tosspayments/tosspayments-sample. Anyone may use them. */
export const DOCS_CLIENT_KEY = 'test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm';
export const DOCS_SECRET_KEY = 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6';
const API = 'https://api.tosspayments.com/v1/payments';
const TIMEOUT_MS = 10_000;
/** How often the backend sends a request again: toss.processing-retries covers a first request Toss is still working on. */
const ATTEMPTS = 2;
const PROCESSING_RETRIES = 3;

/** The Payment object fields the mock keeps. status is DONE for an approved card, transfer or easy pay. */
export type TossApproval = { status: string; method: string; approvedAt: Date; receiptUrl: string | null };
export type TossFailure = { code: string; message: string };
export type TossResult<T> = { ok: true; value: T } | { ok: false; error: TossFailure };
export type ConfirmRequest = { paymentKey: string; orderId: string; amount: number };

/** Both calls reject when Toss gave no answer that tells the outcome, so the caller must not treat it as a refusal. */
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
 * cancel refunds any payment, except one whose paymentKey starts with "refund_fail_", which Toss-style refuses.
 */
export function createFakeToss(now: () => Date = () => new Date()): TossGateway {
  return {
    clientKey: DOCS_CLIENT_KEY,
    async confirm({ paymentKey }) {
      if (paymentKey.startsWith('fail_')) return { ok: false, error: { code: 'REJECT_CARD_PAYMENT', message: '한도초과 혹은 잔액부족으로 결제에 실패했습니다.' } };
      return { ok: true, value: { status: 'DONE', method: '카드', approvedAt: now(), receiptUrl: `https://example.com/fake-toss/receipts/${encodeURIComponent(paymentKey)}` } };
    },
    async cancel(paymentKey) {
      if (paymentKey.startsWith('refund_fail_')) return { ok: false, error: { code: 'NOT_CANCELABLE_PAYMENT', message: '취소 할 수 없는 결제 입니다.' } };
      return { ok: true, value: null };
    },
  };
}

type SandboxOptions = { clientKey: string; secretKey: string; fetch?: typeof fetch; processingBackoffMs?: number };
type Answer = { status: number; json: Record<string, unknown> };

const isProcessing = ({ status, json }: Answer) => status === 409 && json.code === 'IDEMPOTENT_REQUEST_PROCESSING';
const failureOf = ({ status, json }: Answer): TossFailure => ({
  code: typeof json.code === 'string' ? json.code : `HTTP_${status}`,
  message: typeof json.message === 'string' ? json.message : '토스페이먼츠가 요청을 처리하지 못했습니다.',
});
const unknownOutcome = ({ status, json }: Answer) => new Error(`Toss answered ${status} ${String(json.code)}`);

function approvalOf({ json: payment }: Answer): TossResult<TossApproval> {
  const receipt = payment.receipt as { url?: unknown } | null | undefined;
  return {
    ok: true,
    value: {
      status: String(payment.status),
      method: typeof payment.method === 'string' ? payment.method : '기타',
      approvedAt: typeof payment.approvedAt === 'string' ? new Date(payment.approvedAt) : new Date(),
      receiptUrl: typeof receipt?.url === 'string' ? receipt.url : null,
    },
  };
}

/** Sends, repeats and looks up in the order of the backend's TossPayments. */
export function createSandboxToss({ clientKey, secretKey, fetch: send = fetch, processingBackoffMs = 1_000 }: SandboxOptions): TossGateway {
  const authorization = `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;

  /** Rejects when no answer came. */
  async function call(method: 'GET' | 'POST', path: string, idempotencyKey?: string, body?: object): Promise<Answer> {
    const response = await send(`${API}${path}`, {
      method,
      headers: { Authorization: authorization, ...(body && { 'Content-Type': 'application/json' }), ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { status: response.status, json: (await response.json().catch(() => ({}))) as Record<string, unknown> };
  }

  async function lookUp({ paymentKey, orderId, amount }: ConfirmRequest): Promise<TossResult<TossApproval>> {
    const found = await call('GET', `/${encodeURIComponent(paymentKey)}`);
    if (found.status === 404) return { ok: false, error: failureOf(found) };
    if (found.status !== 200 || found.json.orderId !== orderId || found.json.totalAmount !== amount) throw unknownOutcome(found);
    return approvalOf(found);
  }

  /** Sends one cancel again with the same key after a 5xx or no answer, and while Toss still works on the first. */
  async function requestCancel(path: string, idempotencyKey: string, body: object): Promise<Answer> {
    for (let failures = 0, processing = 0; ; ) {
      const answer = await call('POST', path, idempotencyKey, body).catch((error: unknown) => {
        if (++failures === ATTEMPTS) throw error;
      });
      if (!answer) continue;
      if (isProcessing(answer)) {
        if (processing++ === PROCESSING_RETRIES) throw unknownOutcome(answer);
        await sleep(processingBackoffMs);
      } else if (answer.status < 500 || ++failures === ATTEMPTS) return answer;
    }
  }

  return {
    clientKey,
    async confirm(request) {
      let unknown = false;
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const answer = await call('POST', '/confirm', tossIdempotencyKey('confirm', request.paymentKey), request).catch(() => undefined);
        if (!answer || answer.status >= 500) unknown = true;
        else if (answer.status < 400) return approvalOf(answer);
        else if (isProcessing(answer)) await sleep(processingBackoffMs);
        // After an attempt with no outcome, a refusal alone does not mean the payment was not approved.
        else if (!unknown) return { ok: false, error: failureOf(answer) };
      }
      return lookUp(request);
    },
    async cancel(paymentKey, cancelReason) {
      const path = `/${encodeURIComponent(paymentKey)}`;
      let answer: Answer | undefined;
      // Toss replays the first answer to a key, errors too, so a failed refund only goes through with a new key.
      for (const key of [tossIdempotencyKey('cancel', paymentKey), randomUUID()]) {
        answer = await requestCancel(`${path}/cancel`, key, { cancelReason });
        if (answer.status < 400 || answer.json.code === 'ALREADY_CANCELED_PAYMENT') return { ok: true, value: null };
        const found = await call('GET', path);
        if (found.json.status === 'CANCELED') return { ok: true, value: null };
        if (found.status !== 200 && found.status !== 404) throw unknownOutcome(found);
      }
      if (answer!.status >= 500) throw unknownOutcome(answer!);
      return { ok: false, error: failureOf(answer!) };
    },
  };
}
