// What the sandbox gateway sends to the Toss API and how it reads the answers, with fetch replaced.
import { describe, expect, it } from 'vitest';
import { createFakeToss, createSandboxToss } from './toss.ts';

type Sent = { url: string; init: RequestInit };

type Reply = { status: number; body: unknown } | 'no answer';

/** Answers each request with the next reply, and every later one with the last. */
function tossReplying(...replies: Reply[]) {
  const sent: Sent[] = [];
  const fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const reply = replies[Math.min(sent.length, replies.length - 1)]!;
    sent.push({ url: String(url), init: init! });
    if (reply === 'no answer') throw new TypeError('fetch failed');
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': 'application/json' } });
  }) as typeof globalThis.fetch;
  return { toss: createSandboxToss({ clientKey: 'test_gck_x', secretKey: 'test_gsk_secret', fetch, processingBackoffMs: 0 }), sent };
}
const tossAnswering = (status: number, body: unknown) => tossReplying({ status, body });

const FAILED: Reply = { status: 500, body: { code: 'FAILED_INTERNAL_SYSTEM_PROCESSING', message: '내부 시스템 처리 작업이 실패했습니다.' } };
const PROCESSING: Reply = { status: 409, body: { code: 'IDEMPOTENT_REQUEST_PROCESSING', message: '이전 멱등 요청이 처리중입니다.' } };
const REFUSED: Reply = { status: 403, body: { code: 'NOT_CANCELABLE_PAYMENT', message: '취소 할 수 없는 결제 입니다.' } };
const REQUEST = { paymentKey: 'tgen_1', orderId: 'order-1', amount: 1000 };
const payment = (status: string): Reply => ({ status: 200, body: { status, orderId: 'order-1', totalAmount: 1000, method: '카드' } });
const methods = (sent: Sent[]) => sent.map(({ init }) => init.method);

const header = (sent: Sent, name: string) => new Headers(sent.init.headers).get(name);

describe('sandbox Toss gateway', () => {
  it('confirms with Basic auth of the secret key and a colon, and one Idempotency-Key per paymentKey', async () => {
    const { toss, sent } = tossAnswering(200, {
      status: 'DONE',
      method: '간편결제',
      approvedAt: '2026-11-24T10:03:00+09:00',
      receipt: { url: 'https://dashboard.tosspayments.com/receipt/redirection?transactionId=t1' },
    });
    const request = { paymentKey: 'tgen_1', orderId: '20261124-000031-abc', amount: 32_700 };

    const first = await toss.confirm(request);
    await toss.confirm(request);
    await toss.confirm({ ...request, paymentKey: 'tgen_2' });

    expect(first).toEqual({
      ok: true,
      value: { status: 'DONE', method: '간편결제', approvedAt: new Date('2026-11-24T10:03:00+09:00'), receiptUrl: 'https://dashboard.tosspayments.com/receipt/redirection?transactionId=t1' },
    });
    expect(sent[0]!.url).toBe('https://api.tosspayments.com/v1/payments/confirm');
    expect(sent[0]!.init.method).toBe('POST');
    expect(header(sent[0]!, 'authorization')).toBe(`Basic ${btoa('test_gsk_secret:')}`);
    expect(JSON.parse(String(sent[0]!.init.body))).toEqual(request);
    expect(header(sent[1]!, 'idempotency-key')).toBe(header(sent[0]!, 'idempotency-key'));
    expect(header(sent[2]!, 'idempotency-key')).not.toBe(header(sent[0]!, 'idempotency-key'));
  });

  it('passes on the code and message of a Toss error', async () => {
    const { toss } = tossAnswering(404, { code: 'NOT_FOUND_PAYMENT_SESSION', message: '결제 시간이 만료되어 결제 진행 데이터가 존재하지 않습니다.' });

    expect(await toss.confirm({ paymentKey: 'tgen_old', orderId: 'order-1', amount: 1000 })).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND_PAYMENT_SESSION', message: '결제 시간이 만료되어 결제 진행 데이터가 존재하지 않습니다.' },
    });
  });

  it('throws on a Toss 5xx instead of reporting a rejection, since the outcome is unknown', async () => {
    const { toss } = tossAnswering(500, { code: 'FAILED_INTERNAL_SYSTEM_PROCESSING', message: '내부 시스템 처리 작업이 실패했습니다.' });

    await expect(toss.confirm({ paymentKey: 'tgen_1', orderId: 'order-1', amount: 1000 })).rejects.toThrow('Toss answered 500');
  });

  it('sends an unanswered confirm again with the same key, waits while Toss works on it, and looks the payment up at last', async () => {
    const resent = tossReplying('no answer', payment('DONE'));
    expect(await resent.toss.confirm(REQUEST)).toMatchObject({ ok: true, value: { status: 'DONE' } });
    expect(header(resent.sent[1]!, 'idempotency-key')).toBe(header(resent.sent[0]!, 'idempotency-key'));

    const busy = tossReplying(PROCESSING, payment('DONE'));
    expect(await busy.toss.confirm(REQUEST)).toMatchObject({ ok: true });

    const lookedUp = tossReplying(FAILED, FAILED, payment('DONE'));
    expect(await lookedUp.toss.confirm(REQUEST)).toMatchObject({ ok: true, value: { status: 'DONE' } });
    expect(methods(lookedUp.sent)).toEqual(['POST', 'POST', 'GET']);

    const refusedLater = tossReplying('no answer', REFUSED, payment('ABORTED'));
    expect(await refusedLater.toss.confirm(REQUEST)).toMatchObject({ ok: true, value: { status: 'ABORTED' } });
  });

  it('retries a failed refund with a new key after checking that the payment is not cancelled yet', async () => {
    const retried = tossReplying(REFUSED, payment('DONE'), { status: 200, body: { status: 'CANCELED' } });
    expect(await retried.toss.cancel('tgen_1', '취소')).toEqual({ ok: true, value: null });
    expect(methods(retried.sent)).toEqual(['POST', 'GET', 'POST']);
    expect(header(retried.sent[2]!, 'idempotency-key')).not.toBe(header(retried.sent[0]!, 'idempotency-key'));

    const already = tossReplying(FAILED, FAILED, payment('CANCELED'));
    expect(await already.toss.cancel('tgen_1', '취소')).toEqual({ ok: true, value: null });

    const refused = tossReplying(REFUSED, payment('DONE'), REFUSED, payment('DONE'));
    expect(await refused.toss.cancel('tgen_1', '취소')).toMatchObject({ ok: false, error: { code: 'NOT_CANCELABLE_PAYMENT' } });
  });

  it('throws when a refund gets no answer or Toss keeps working on it, without using a new key', async () => {
    const silent = tossReplying('no answer');
    await expect(silent.toss.cancel('tgen_1', '취소')).rejects.toThrow('fetch failed');
    expect(silent.sent).toHaveLength(2);
    const busy = tossReplying(PROCESSING);
    await expect(busy.toss.cancel('tgen_1', '취소')).rejects.toThrow('Toss answered 409');
    expect(busy.sent).toHaveLength(4);
  });

  it('cancels at /v1/payments/{paymentKey}/cancel with a reason and a fixed Idempotency-Key', async () => {
    const { toss, sent } = tossAnswering(200, { status: 'CANCELED' });

    expect(await toss.cancel('tgen_1', '구매자가 주문을 취소했습니다.')).toEqual({ ok: true, value: null });
    await toss.cancel('tgen_1', '구매자가 주문을 취소했습니다.');

    expect(sent[0]!.url).toBe('https://api.tosspayments.com/v1/payments/tgen_1/cancel');
    expect(JSON.parse(String(sent[0]!.init.body))).toEqual({ cancelReason: '구매자가 주문을 취소했습니다.' });
    expect(header(sent[1]!, 'idempotency-key')).toBe(header(sent[0]!, 'idempotency-key'));
  });
});

describe('fake Toss gateway', () => {
  it('rejects a confirm for a fail_ paymentKey and a refund for a refund_fail_ one, and allows the rest', async () => {
    const toss = createFakeToss();
    expect(await toss.confirm({ paymentKey: 'fail_card', orderId: 'o', amount: 1000 })).toMatchObject({ ok: false, error: { code: 'REJECT_CARD_PAYMENT' } });
    expect(await toss.confirm({ paymentKey: 'refund_fail_x', orderId: 'o', amount: 1000 })).toMatchObject({ ok: true });
    expect(await toss.cancel('refund_fail_x', '취소')).toMatchObject({ ok: false, error: { code: 'NOT_CANCELABLE_PAYMENT' } });
    expect(await toss.cancel('tgen_ok', '취소')).toEqual({ ok: true, value: null });
  });
});
