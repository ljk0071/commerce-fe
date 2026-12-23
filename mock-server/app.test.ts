// HTTP-level tests for the mock server: the behaviors the frontend, its e2e tests and the backend developer rely on.
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, type AppOptions } from './app.ts';
import { byIdDesc, categoryId, orderId, productId, userId } from './ids.ts';
import { seed, type Product } from './seed.ts';
import { createFakeToss, DOCS_CLIENT_KEY, type ConfirmRequest, type TossGateway } from './toss.ts';

const servers: Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

/**
 * token is the SESSION cookie. Every call also sends the CSRF token as a well-behaved client does, as the XSRF-TOKEN
 * cookie and the X-XSRF-TOKEN header; csrf: false sends neither, and xsrfHeader sends a header that does not match.
 */
type CallOptions = { token?: string; key?: string; body?: unknown; raw?: string; csrf?: false; xsrfHeader?: string; ip?: string };
const XSRF = 'test-xsrf-token';

/** The value of the named cookie in a response's Set-Cookie, or undefined. */
const setCookie = (headers: Headers, name: string) => headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
const sessionOf = (headers: Headers) => setCookie(headers, 'SESSION')!.split(';')[0]!.slice('SESSION='.length);

async function start(options: AppOptions = {}) {
  const server = createServer(createApp(options));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('server has no port');
  const origin = `http://127.0.0.1:${address.port}`;
  async function call(method: string, path: string, { token, key, body, raw, csrf, xsrfHeader, ip }: CallOptions = {}) {
    const headers: Record<string, string> = {};
    const cookies = [...(token ? [`SESSION=${token}`] : []), ...(csrf === false ? [] : [`XSRF-TOKEN=${XSRF}`])];
    if (cookies.length > 0) headers.cookie = cookies.join('; ');
    if (csrf !== false) headers['x-xsrf-token'] = xsrfHeader ?? XSRF;
    if (key) headers['idempotency-key'] = key;
    if (ip) headers['x-forwarded-for'] = ip;
    if (body !== undefined || raw !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(origin + path, { method, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
  }
  const login = async (email = 'demo@example.com', password = 'demo1234!') =>
    sessionOf((await call('POST', '/api/v1/auth/login', { body: { email, password } })).headers);
  /** The newest mail to an address, read as from Mailpit. */
  const mailText = async (email: string): Promise<string> => (await call('GET', `/view/latest.txt?query=${encodeURIComponent(`to:${email}`)}`)).body;
  const tokenIn = (text: string) => /\?token=([\w-]+)/.exec(text)?.[1];
  /** Asks for the mail of one of the two flows and returns the token in it. */
  const mailedToken = async (flow: 'signup' | 'password-reset', email: string) => {
    expect((await call('POST', `/api/v1/auth/${flow}/email`, { body: { email } })).status).toBe(202);
    return tokenIn(await mailText(email));
  };
  const signUpWith = async (email: string, password = 'password123', name = '테스터') =>
    call('POST', '/api/v1/auth/signup', { body: { token: await mailedToken('signup', email), password, name } });
  const signup = async (email: string) => sessionOf((await signUpWith(email)).headers);
  const product = async (id: string) => (await call('GET', `/api/v1/products/${id}`)).body;
  const search = async (q: string) => (await call('GET', `/api/v1/products?size=60&q=${encodeURIComponent(q)}`)).body.content;
  const putItem = (token: string, productId: string, quantity: number) => call('PUT', `/api/v1/cart/items/${productId}`, { token, body: { quantity } });
  const order = (token: string, key: string = randomUUID(), shippingAddress: object = ADDRESS) => call('POST', '/api/v1/orders', { token, key, body: { shippingAddress } });
  return { origin, call, login, signup, signUpWith, mailText, mailedToken, product, search, putItem, order };
}

const ADDRESS = { recipient: '홍길동', phone: '010-1234-5678', postalCode: '06236', address1: '서울특별시 강남구 테헤란로 1' };
const MINUTE = 60_000;
const catalog = seed().products;
/** A well-formed id that no row has: the backend answers 404, not 400. */
const MISSING = '01a05a43-fc00-7000-8900-000000000001';
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const limited = catalog.find((p) => p.name.startsWith('한정판'))!;
const plentiful = catalog.filter((p) => p.stockQuantity >= 50 && p.id !== limited.id);
const cheap = plentiful.find((p) => p.price === 9_900)!;
const other = plentiful.find((p) => p.id !== cheap.id)!;

function clock(start = '2026-11-24T10:00:00+09:00') {
  let t = new Date(start).getTime();
  return { now: () => new Date(t), advance: (ms: number) => void (t += ms) };
}

async function allIds(call: Awaited<ReturnType<typeof start>>['call'], query: string) {
  const ids: number[] = [];
  for (let page = 0; ; page++) {
    const { body } = await call('GET', `/api/v1/products?size=7&page=${page}&${query}`);
    ids.push(...body.content.map((p: { id: string }) => p.id));
    if (page + 1 >= body.page.totalPages) return ids;
  }
}

describe('catalog', () => {
  it('lists categories in display order', async () => {
    const { call } = await start();
    const { body } = await call('GET', '/api/v1/categories');
    expect(body.map((c: { slug: string }) => c.slug)).toEqual(['outer', 'top', 'bottom', 'shoes', 'bag', 'accessory']);
    expect(body[0]).toEqual({ id: categoryId(1), slug: 'outer', name: '아우터' });
  });

  it('pages with PagedModel metadata, and a page past the end is empty', async () => {
    const { call } = await start();
    const first = await call('GET', '/api/v1/products');
    expect(first.body.content).toHaveLength(20);
    expect(first.body.page).toEqual({ size: 20, number: 0, totalElements: 120, totalPages: 6 });
    const past = await call('GET', '/api/v1/products?page=6');
    expect(past.body).toEqual({ content: [], page: { size: 20, number: 6, totalElements: 120, totalPages: 6 } });
    const odd = await call('GET', '/api/v1/products?size=7&page=17');
    expect(odd.body.content).toHaveLength(1);
    expect(odd.body.page).toEqual({ size: 7, number: 17, totalElements: 120, totalPages: 18 });
  });

  it('sorts deterministically, breaks ties by id desc and never repeats an id across pages', async () => {
    const { call } = await start();
    const orders: Record<string, (a: Product, b: Product) => number> = {
      NEWEST: (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || byIdDesc(a, b),
      PRICE_ASC: (a, b) => a.price - b.price || byIdDesc(a, b),
      PRICE_DESC: (a, b) => b.price - a.price || byIdDesc(a, b),
    };
    expect(new Set(catalog.map((p) => p.createdAt.getTime())).size).toBeLessThan(catalog.length);
    expect(new Set(catalog.map((p) => p.price)).size).toBeLessThan(catalog.length);
    for (const [sort, compare] of Object.entries(orders)) {
      const ids = await allIds(call, `sort=${sort}`);
      expect(new Set(ids).size).toBe(120);
      expect(ids).toEqual([...catalog].sort(compare).map((p) => p.id));
    }
    expect(await allIds(call, '')).toEqual(await allIds(call, 'sort=NEWEST'));
  });

  it('filters by trimmed case-insensitive q and by category slug', async () => {
    const { call, search } = await start();
    const coats = await search('코트');
    expect(coats.length).toBe(catalog.filter((p) => p.name.includes('코트')).length);
    expect(coats.length).toBeGreaterThan(0);
    expect(coats.every((p: { name: string }) => p.name.includes('코트'))).toBe(true);
    expect(await search('  코트  ')).toEqual(coats);
    const jumpers = await search('ma-1');
    expect(jumpers.length).toBeGreaterThan(0);
    expect(jumpers.every((p: { name: string }) => p.name.includes('MA-1'))).toBe(true);
    expect((await call('GET', '/api/v1/products?q=%20%20')).body.page.totalElements).toBe(120);

    const shoes = await call('GET', '/api/v1/products?category=shoes&size=60');
    expect(shoes.body.page.totalElements).toBe(catalog.filter((p) => p.category.slug === 'shoes').length);
    expect(shoes.body.content.every((p: { category: { slug: string } }) => p.category.slug === 'shoes')).toBe(true);
    const sneakers = await call('GET', '/api/v1/products?category=shoes&q=스니커즈&size=60');
    expect(sneakers.body.page.totalElements).toBe(catalog.filter((p) => p.category.slug === 'shoes' && p.name.includes('스니커즈')).length);
    const unknown = await call('GET', '/api/v1/products?category=nope');
    expect(unknown.body).toEqual({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('returns product detail with a 4:5 Unsplash image hotlinked from its CDN', async () => {
    const { call } = await start();
    const { status, body } = await call('GET', `/api/v1/products/${productId(1)}`);
    expect(status).toBe(200);
    expect(body.images).toHaveLength(1);
    expect(body.images[0]).toMatchObject({ alt: `${body.name} 사진`, width: 720, height: 900 });
    const url = new URL(body.images[0].url);
    expect(url.hostname).toBe('images.unsplash.com');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ fit: 'crop', w: '720', h: '900' });
    expect(body.thumbnail).toEqual(body.images[0]);
    expect((await call('GET', `/api/v1/products/${MISSING}`)).body.code).toBe('NOT_FOUND');
  });

  it('gives every product a brand, and a backend-computed discountRate only next to a higher listPrice', async () => {
    const details = await Promise.all(catalog.map(async (p) => (await start()).product(p.id)));
    const onSale = details.filter((d) => d.listPrice);
    expect(details.every((d) => d.brand.length > 0)).toBe(true);
    expect(onSale.length).toBeGreaterThan(10);
    for (const d of details) expect('discountRate' in d).toBe('listPrice' in d);
    for (const d of onSale) {
      expect(d.listPrice.amount).toBeGreaterThan(d.price.amount);
      expect(d.discountRate).toBe(Math.floor(((d.listPrice.amount - d.price.amount) * 100) / d.listPrice.amount));
    }
  });

  it('derives stockStatus from stockQuantity and seeds the stock e2e needs', async () => {
    const { product } = await start();
    const details = await Promise.all(catalog.map((p) => product(p.id)));
    for (const d of details) {
      expect(d.stockStatus).toBe(d.stockQuantity >= 10 ? 'IN_STOCK' : d.stockQuantity >= 1 ? 'LOW_STOCK' : 'SOLD_OUT');
    }
    expect(details.filter((d) => d.stockStatus === 'SOLD_OUT').length).toBeGreaterThanOrEqual(3);
    expect(details.filter((d) => d.stockStatus === 'LOW_STOCK').length).toBeGreaterThanOrEqual(3);
    const limitedOnes = details.filter((d) => d.name.startsWith('한정판'));
    expect(limitedOnes).toHaveLength(1);
    expect(limitedOnes[0]).toMatchObject({ stockQuantity: 1, maxPerOrder: 5, stockStatus: 'LOW_STOCK' });
  });
});

describe('auth', () => {
  it('rejects protected routes without a live session', async () => {
    const { call } = await start();
    for (const [method, path] of [['GET', '/api/v1/me'], ['GET', '/api/v1/cart'], ['GET', '/api/v1/orders'], ['POST', '/api/v1/orders'], ['PUT', `/api/v1/cart/items/${productId(1)}`]]) {
      const res = await call(method!, path!);
      expect(res.status).toBe(401);
      expect(res.headers.get('content-type')).toBe('application/problem+json');
      expect(res.body.code).toBe('UNAUTHORIZED');
    }
    expect((await call('GET', '/api/v1/me', { token: 'not-a-token' })).status).toBe(401);
  });

  it('signs up with the token of the mailed link, and logs in', async () => {
    const { call, signup, signUpWith } = await start();
    const created = await signUpWith('New@example.com', 'password123', '새 사용자');
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ user: { id: expect.stringMatching(UUID_V7), email: 'new@example.com', name: '새 사용자' } });
    expect((await call('GET', '/api/v1/me', { token: sessionOf(created.headers) })).body).toEqual(created.body.user);

    expect(await signup('other@example.com')).toEqual(expect.any(String));

    const wrong = await call('POST', '/api/v1/auth/login', { body: { email: 'demo@example.com', password: 'wrong-password' } });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
    const demo = await call('POST', '/api/v1/auth/login', { body: { email: 'demo@example.com', password: 'demo1234!' } });
    expect(demo.body.user).toEqual({ id: userId(1), email: 'demo@example.com', name: '데모 사용자' });
  });

  it('answers a registered email like a new one, and tells only its mailbox', async () => {
    const { call, mailText } = await start({ frontendUrl: 'https://shop.example' });
    const ask = (email: string) => call('POST', '/api/v1/auth/signup/email', { body: { email } });
    const [fresh, registered] = [await ask('fresh@example.com'), await ask('Demo@Example.com')];

    expect([fresh.status, fresh.body]).toEqual([202, '']);
    expect([registered.status, registered.body]).toEqual([202, '']);
    expect(await mailText('fresh@example.com')).toMatch(/https:\/\/shop\.example\/signup\?token=[\w-]+/);
    expect(await mailText('demo@example.com')).toContain('https://shop.example/login');
    expect(await mailText('demo@example.com')).not.toContain('token=');
  });

  it('takes a signup token once, for 10 minutes, for signing up only, and refuses an email registered meanwhile', async () => {
    const time = clock();
    const { call, mailedToken } = await start({ now: time.now });
    const use = async (token: string | undefined) => (await call('POST', '/api/v1/auth/signup', { body: { token, password: 'password123', name: 'x' } })).body;
    const [first, second] = [await mailedToken('signup', 'once@example.com'), await mailedToken('signup', 'once@example.com')];

    expect((await use(first)).user.email).toBe('once@example.com');
    expect((await use(first)).code).toBe('SIGNUP_TOKEN_INVALID');
    expect((await use(second)).code).toBe('EMAIL_TAKEN');
    expect((await use('unknown')).code).toBe('SIGNUP_TOKEN_INVALID');
    expect((await use(await mailedToken('password-reset', 'demo@example.com'))).code).toBe('SIGNUP_TOKEN_INVALID');
    const late = await mailedToken('signup', 'late@example.com');
    time.advance(10 * MINUTE);
    expect((await use(late)).code).toBe('SIGNUP_TOKEN_INVALID');
  });

  it('tells which email a mailed token was sent to, for its own flow only, and leaves it usable', async () => {
    const time = clock();
    const { call, mailedToken } = await start({ now: time.now });
    const read = (flow: string, token: string | undefined) => call('POST', `/api/v1/auth/${flow}/token`, { body: { token } });
    const [signup, reset] = [await mailedToken('signup', 'New@example.com'), await mailedToken('password-reset', 'demo@example.com')];

    expect(await read('signup', signup)).toMatchObject({ status: 200, body: { email: 'new@example.com' } });
    expect(await read('password-reset', reset)).toMatchObject({ status: 200, body: { email: 'demo@example.com' } });
    expect(await read('signup', reset)).toMatchObject({ status: 400, body: { code: 'SIGNUP_TOKEN_INVALID' } });
    expect(await read('password-reset', signup)).toMatchObject({ status: 400, body: { code: 'PASSWORD_RESET_TOKEN_INVALID' } });
    expect((await call('POST', '/api/v1/auth/signup', { body: { token: signup, password: 'password123', name: 'x' } })).status).toBe(201);
    time.advance(10 * MINUTE);
    expect((await read('password-reset', reset)).status).toBe(400);
  });

  it('resets a password with a mailed token, ends that user\'s sessions and starts none', async () => {
    const { call, login, signup, mailedToken } = await start();
    const [demo, other] = [await login(), await signup('other@example.com')];
    const token = await mailedToken('password-reset', 'Demo@example.com');
    const reset = (password: string) => call('POST', '/api/v1/auth/password-reset', { body: { token, password } });

    // Too long for BCrypt: refused before the token is used, so the same link still works.
    expect((await reset('가'.repeat(25))).body.errors[0].field).toBe('password');
    const done = await reset('changed-password');
    expect(done.status).toBe(204);
    expect(setCookie(done.headers, 'SESSION')).toBeUndefined();
    expect((await reset('changed-again')).body.code).toBe('PASSWORD_RESET_TOKEN_INVALID');

    expect((await call('GET', '/api/v1/me', { token: demo })).status).toBe(401);
    expect((await call('GET', '/api/v1/me', { token: other })).status).toBe(200);
    expect((await call('POST', '/api/v1/auth/login', { body: { email: 'demo@example.com', password: 'demo1234!' } })).status).toBe(401);
    expect(await login('demo@example.com', 'changed-password')).toEqual(expect.any(String));
  });

  it('answers a reset for an unknown email with 202 and mails no link', async () => {
    const { mailedToken, mailText } = await start();
    expect(await mailedToken('password-reset', 'nobody@example.com')).toBeUndefined();
    expect(await mailText('nobody@example.com')).toContain('가입한 계정이 없습니다');
  });

  it('limits mails and logins per email with 429 and Retry-After, and refills them evenly', async () => {
    const time = clock();
    const { call } = await start({ now: time.now });
    const calls = (path: string, body: object, times: number) => Promise.all(Array.from({ length: times }, () => call('POST', path, { body })));
    for (const flow of ['signup', 'password-reset']) {
      const answers = await calls(`/api/v1/auth/${flow}/email`, { email: 'busy@example.com' }, 4);
      expect(answers.map((r) => r.status).sort()).toEqual([202, 202, 202, 429]);
      const refused = await call('POST', `/api/v1/auth/${flow}/email`, { body: { email: 'BUSY@example.com' } });
      expect(refused.body.code).toBe('TOO_MANY_REQUESTS');
      expect(refused.headers.get('retry-after')).toBe('201');
      expect((await call('POST', `/api/v1/auth/${flow}/email`, { body: { email: 'calm@example.com' } })).status).toBe(202);
    }
    await calls('/api/v1/auth/login', { email: 'demo@example.com', password: 'wrong-password' }, 10);
    const right = { body: { email: 'demo@example.com', password: 'demo1234!' } };
    expect((await call('POST', '/api/v1/auth/login', right)).status).toBe(429);
    time.advance(MINUTE);
    expect((await call('POST', '/api/v1/auth/login', right)).status).toBe(200);
    expect((await call('POST', '/api/v1/auth/login', right)).status).toBe(429);
  });

  it('asks for a human check after 20 mails from one IP, and lets each passed check through', async () => {
    const { call } = await start();
    let n = 0;
    const ask = (flow: string, ip: string, humanCheckToken?: string) =>
      call('POST', `/api/v1/auth/${flow}/email`, { ip, body: { email: `shared-${n++}@example.com`, humanCheckToken } });
    for (const flow of ['signup', 'password-reset']) {
      for (let i = 0; i < 20; i++) expect((await ask(flow, '203.0.113.7')).status).toBe(202);
      const refused = await ask(flow, '203.0.113.7, 2a06:98c0:3600::103');
      expect([refused.status, refused.body.code, refused.body.humanCheckSiteKey]).toEqual([429, 'HUMAN_CHECK_REQUIRED', '1x00000000000000000000AA']);
      expect((await ask(flow, '203.0.113.7', 'forged')).body.code).toBe('HUMAN_CHECK_REQUIRED');
      expect((await ask(flow, '203.0.113.7', 'XXXX.DUMMY.TOKEN.XXXX')).status).toBe(202);
      expect((await ask(flow, '203.0.113.8')).status).toBe(202);
    }
  });

  it('asks for a human check after 20 failed logins from one IP, and counts no login that works', async () => {
    const time = clock();
    const { call, signup } = await start({ now: time.now });
    let n = 0;
    const logIn = (email: string, humanCheckToken?: string, ip = '203.0.113.7') =>
      call('POST', '/api/v1/auth/login', { ip, body: { email, password: 'password123', humanCheckToken } });
    const fail = () => logIn(`nobody-${n++}@example.com`);
    await signup('member@example.com');
    for (let i = 0; i < 19; i++) expect((await fail()).status).toBe(401);
    for (let i = 0; i < 5; i++) expect((await logIn('member@example.com')).status).toBe(200);
    expect((await fail()).status).toBe(401);

    const refused = await logIn('member@example.com');
    expect([refused.status, refused.body.code, refused.body.humanCheckSiteKey]).toEqual([429, 'HUMAN_CHECK_REQUIRED', '1x00000000000000000000AA']);
    expect(refused.headers.get('retry-after')).toBe('600');
    expect((await logIn('member@example.com', 'XXXX.DUMMY.TOKEN.XXXX')).status).toBe(200);
    expect((await logIn('member@example.com', undefined, '203.0.113.8')).status).toBe(200);
    time.advance(10 * MINUTE);
    expect((await fail()).status).toBe(401);
  });

  it('ends a session 12 hours after its login, however busy it is', async () => {
    const time = clock();
    const { call, login } = await start({ now: time.now });
    const token = await login();
    for (let elapsed = 0; elapsed < 12 * 60 - 20; elapsed += 20) {
      time.advance(20 * MINUTE);
      expect((await call('GET', '/api/v1/me', { token })).status).toBe(200);
    }
    time.advance(20 * MINUTE);
    expect((await call('GET', '/api/v1/me', { token })).status).toBe(401);
  });

  it('ends a session after 30 minutes without a request, and each request starts the 30 minutes again', async () => {
    const time = clock();
    const { call, login } = await start({ now: time.now });
    const token = await login();
    time.advance(30 * MINUTE - 1);
    expect((await call('GET', '/api/v1/me', { token })).status).toBe(200);
    time.advance(30 * MINUTE - 1);
    expect((await call('GET', '/api/v1/me', { token })).status).toBe(200);
    time.advance(30 * MINUTE);
    expect((await call('GET', '/api/v1/me', { token })).status).toBe(401);
  });

  it('gives a browser without a CSRF cookie one on any API answer, readable by scripts', async () => {
    const { call } = await start();
    const first = await call('GET', '/api/v1/categories', { csrf: false });
    const xsrf = setCookie(first.headers, 'XSRF-TOKEN')!;
    expect(xsrf).toMatch(/^XSRF-TOKEN=[\w-]{43}; Path=\/; SameSite=Lax$/);
    expect(setCookie((await call('GET', '/api/v1/categories')).headers, 'XSRF-TOKEN')).toBeUndefined();
  });

  it('refuses an unsafe request without the CSRF header or with one that does not match the cookie, login included', async () => {
    const { call } = await start();
    const body = { email: 'demo@example.com', password: 'demo1234!' };
    for (const options of [{ csrf: false as const }, { xsrfHeader: 'another-token' }]) {
      const res = await call('POST', '/api/v1/auth/login', { body, ...options });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
      expect(setCookie(res.headers, 'SESSION')).toBeUndefined();
    }
    expect((await call('GET', '/api/v1/categories', { csrf: false })).status).toBe(200);
  });

  it('logs in with a new session id and a new CSRF token, and drops the session the browser had', async () => {
    const { call, login } = await start();
    const before = await login();
    const res = await call('POST', '/api/v1/auth/login', { token: before, body: { email: 'demo@example.com', password: 'demo1234!' } });
    const after = sessionOf(res.headers);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: userId(1), email: 'demo@example.com', name: '데모 사용자' } });
    expect(setCookie(res.headers, 'SESSION')).toBe(`SESSION=${after}; Path=/; HttpOnly; SameSite=Lax`);
    expect(setCookie(res.headers, 'XSRF-TOKEN')).toMatch(/^XSRF-TOKEN=[\w-]{43}; Path=\/; SameSite=Lax$/);
    expect(after).not.toBe(before);
    expect((await call('GET', '/api/v1/me', { token: before })).status).toBe(401);
    expect((await call('GET', '/api/v1/me', { token: after })).status).toBe(200);
  });

  it('logs out with 204, deletes both cookies and ends the session; logging out again is also 204', async () => {
    const { call, login } = await start();
    const token = await login();
    const res = await call('POST', '/api/v1/auth/logout', { token });

    expect(res.status).toBe(204);
    expect(res.body).toBe('');
    expect(setCookie(res.headers, 'SESSION')).toMatch(/^SESSION=; Path=\/; Max-Age=0;/);
    expect(setCookie(res.headers, 'XSRF-TOKEN')).toMatch(/^XSRF-TOKEN=; Path=\/; Max-Age=0;/);
    expect((await call('GET', '/api/v1/me', { token })).status).toBe(401);
    expect((await call('POST', '/api/v1/auth/logout', { token })).status).toBe(204);
    expect((await call('POST', '/api/v1/auth/logout')).status).toBe(204);
  });

  it('answers a method a path does not take with 405 UNSUPPORTED_REQUEST', async () => {
    const { call, login } = await start();
    expect((await call('GET', '/api/v1/auth/login')).status).toBe(401);
    const res = await call('GET', '/api/v1/auth/login', { token: await login() });
    expect(res.status).toBe(405);
    expect(res.body.code).toBe('UNSUPPORTED_REQUEST');
  });
});

describe('cart', () => {
  it('sets absolute quantities idempotently, keeps insertion order and computes totals', async () => {
    const { call, login, putItem } = await start();
    const token = await login();
    const pricey = plentiful.find((p) => p.price >= 50_000)!;
    const once = await putItem(token, cheap.id, 2);
    const twice = await putItem(token, cheap.id, 2);
    expect(twice.body).toEqual(once.body);
    expect(twice.body).toMatchObject({ itemCount: 2, subtotal: { amount: 19_800 }, shippingFee: { amount: 3_000 }, total: { amount: 22_800, currency: 'KRW' } });
    expect(twice.body.items[0]).toMatchObject({ productId: cheap.id, quantity: 2, unitPrice: { amount: 9_900 }, lineTotal: { amount: 19_800 }, stockStatus: 'IN_STOCK', maxQuantity: cheap.maxPerOrder });

    await putItem(token, pricey.id, 1);
    const updated = await putItem(token, cheap.id, 1);
    expect(updated.body.items.map((i: { productId: string }) => i.productId)).toEqual([cheap.id, pricey.id]);
    expect(updated.body).toMatchObject({ itemCount: 2, subtotal: { amount: 9_900 + pricey.price }, shippingFee: { amount: 0 } });

    const removed = await call('DELETE', `/api/v1/cart/items/${pricey.id}`, { token });
    expect((await call('DELETE', `/api/v1/cart/items/${pricey.id}`, { token })).body).toEqual(removed.body);
    expect(removed.status).toBe(200);
    await call('DELETE', `/api/v1/cart/items/${cheap.id}`, { token });
    expect((await call('GET', '/api/v1/cart', { token })).body).toEqual({
      items: [],
      itemCount: 0,
      subtotal: { amount: 0, currency: 'KRW' },
      shippingFee: { amount: 0, currency: 'KRW' },
      freeShippingThreshold: { amount: 50_000, currency: 'KRW' },
      total: { amount: 0, currency: 'KRW' },
    });
  });

  it('removes several lines at once, ignores ids not in the cart, and removes nothing on a bad id', async () => {
    const { call, login, putItem } = await start();
    const token = await login();
    const [a, b, c] = [plentiful[0]!, plentiful[1]!, plentiful[2]!];
    for (const p of [a, b, c]) await putItem(token, p.id, 1);

    const bad = await call('DELETE', `/api/v1/cart/items?productId=${a.id}&productId=1`, { token });
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ field: 'productId' }] });
    expect((await call('DELETE', '/api/v1/cart/items', { token })).status).toBe(400);
    expect((await call('GET', '/api/v1/cart', { token })).body.itemCount).toBe(3);

    const removed = await call('DELETE', `/api/v1/cart/items?productId=${a.id}&productId=${c.id}&productId=${c.id}&productId=${MISSING}`, { token });
    expect(removed.status).toBe(200);
    expect(removed.body.items.map((i: { productId: string }) => i.productId)).toEqual([b.id]);
    expect((await call('DELETE', `/api/v1/cart/items?productId=${a.id}`, { token })).body).toEqual(removed.body);
  });

  it('caps maxQuantity at the current stock and drops it when another order takes the stock', async () => {
    const { login, signup, putItem, order } = await start();
    const demo = await login();
    const rival = await signup('rival@example.com');
    const mine = await putItem(demo, limited.id, 1);
    expect(mine.body.items[0]).toMatchObject({ productId: limited.id, maxPerOrder: 5, maxQuantity: 1 });
    await putItem(rival, limited.id, 1);
    expect((await order(rival)).status).toBe(201);
    const after = await putItem(demo, cheap.id, 1);
    expect(after.body.items.find((i: { productId: string }) => i.productId === limited.id)).toMatchObject({ quantity: 1, maxQuantity: 0, stockStatus: 'SOLD_OUT' });
  });

  it('refuses unknown products, quantities over maxPerOrder and quantities over stock', async () => {
    const { login, putItem } = await start();
    const token = await login();
    expect((await putItem(token, MISSING, 1)).status).toBe(404);
    const tooMany = await putItem(token, limited.id, 6);
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.errors).toEqual([{ field: 'quantity', message: expect.stringContaining('5개') }]);
    const short = await putItem(token, limited.id, 2);
    expect(short.status).toBe(409);
    expect(short.body.code).toBe('OUT_OF_STOCK');
    expect(short.body.detail).toContain(limited.name);
    expect(short.body.detail).toContain('1개');
    const soldOut = catalog.find((p) => p.stockQuantity === 0)!;
    expect((await putItem(token, soldOut.id, 1)).body.code).toBe('OUT_OF_STOCK');
    expect((await putItem(token, limited.id, 1)).status).toBe(200);
  });
});

describe('orders', () => {
  it('creates an order from the cart, reserves stock and clears the cart', async () => {
    const time = clock('2026-11-24T23:30:00+09:00');
    const { call, login, putItem, product, order } = await start({ now: time.now });
    const token = await login();
    const before = (await product(cheap.id)).stockQuantity;
    await putItem(token, cheap.id, 3);
    const created = await order(token, randomUUID(), { ...ADDRESS, memo: '문 앞에 놓아 주세요' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      id: expect.stringMatching(UUID_V7),
      orderNumber: '20261124-000031',
      status: 'PENDING_PAYMENT',
      createdAt: '2026-11-24T23:30:00+09:00',
      paymentDueAt: '2026-11-25T00:00:00+09:00',
      paidAt: null,
      cancelledAt: null,
      payment: null,
      allowedActions: ['PAY', 'CANCEL'],
      subtotal: { amount: 29_700 },
      shippingFee: { amount: 3_000 },
      total: { amount: 32_700 },
      shippingAddress: { ...ADDRESS, memo: '문 앞에 놓아 주세요' },
    });
    expect(created.body.lines).toEqual([
      { productId: cheap.id, name: cheap.name, thumbnail: cheap.images[0], unitPrice: { amount: 9_900, currency: 'KRW' }, quantity: 3, lineTotal: { amount: 29_700, currency: 'KRW' } },
    ]);
    expect((await product(cheap.id)).stockQuantity).toBe(before - 3);
    expect((await call('GET', '/api/v1/cart', { token })).body.items).toEqual([]);
    expect((await call('GET', `/api/v1/orders/${created.body.id}`, { token })).body).toEqual(created.body);
  });

  it('replays the same Idempotency-Key with the same body and refuses it with a different body', async () => {
    const { login, putItem, product, order } = await start();
    const token = await login();
    const key = randomUUID();
    await putItem(token, cheap.id, 1);
    const created = await order(token, key);
    const stock = (await product(cheap.id)).stockQuantity;
    const replay = await order(token, key.toUpperCase(), { postalCode: ADDRESS.postalCode, address1: ADDRESS.address1, phone: ADDRESS.phone, recipient: ADDRESS.recipient });
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual(created.body);
    expect((await product(cheap.id)).stockQuantity).toBe(stock);
    const reused = await order(token, key, { ...ADDRESS, recipient: '다른 사람' });
    expect(reused.status).toBe(422);
    expect(reused.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    const empty = await order(token);
    expect(empty.status).toBe(409);
    expect(empty.body.code).toBe('CART_EMPTY');
  });

  it('fails OUT_OF_STOCK without touching the cart, the stock or the key', async () => {
    const { call, login, signup, putItem, product, order } = await start();
    const demo = await login();
    const other = await signup('rival@example.com');
    await putItem(demo, cheap.id, 2);
    await putItem(demo, limited.id, 1);
    await putItem(other, limited.id, 1);
    const rivalOrder = await order(other);
    expect(rivalOrder.status).toBe(201);

    const cartBefore = (await call('GET', '/api/v1/cart', { token: demo })).body;
    const cheapStock = (await product(cheap.id)).stockQuantity;
    const key = randomUUID();
    const failed = await order(demo, key);
    expect(failed.status).toBe(409);
    expect(failed.body.code).toBe('OUT_OF_STOCK');
    expect(failed.body.detail).toContain(limited.name);
    expect(failed.body.detail).toContain('0개');
    expect((await call('GET', '/api/v1/cart', { token: demo })).body).toEqual(cartBefore);
    expect((await product(cheap.id)).stockQuantity).toBe(cheapStock);
    expect((await product(limited.id)).stockQuantity).toBe(0);

    await call('POST', `/api/v1/orders/${rivalOrder.body.id}/cancel`, { token: other });
    expect((await order(demo, key)).status).toBe(201);
  });

  it('fails CART_CHANGED when the cart is not the one the shopper reviewed', async () => {
    const { call, login, putItem } = await start();
    const token = await login();
    await putItem(token, cheap.id, 2);
    await putItem(token, limited.id, 1);
    const send = (expectedItems: object[]) =>
      call('POST', '/api/v1/orders', { token, key: randomUUID(), body: { shippingAddress: ADDRESS, expectedItems } });

    for (const expectedItems of [
      [{ productId: cheap.id, quantity: 1 }, { productId: limited.id, quantity: 1 }],
      [{ productId: cheap.id, quantity: 2 }],
      [{ productId: cheap.id, quantity: 2 }, { productId: cheap.id, quantity: 2 }],
    ]) {
      const changed = await send(expectedItems);
      expect(changed.status).toBe(409);
      expect(changed.body.code).toBe('CART_CHANGED');
    }
    expect((await call('GET', '/api/v1/cart', { token })).body.items).toHaveLength(2);
    expect((await send([{ productId: limited.id, quantity: 1 }, { productId: cheap.id, quantity: 2 }])).status).toBe(201);
  });

  it('keeps a shopper to five unpaid orders, and takes a new one after a cancel', async () => {
    const { call, signup, putItem, product, order } = await start();
    const token = await signup('five@example.com');
    const before = (await product(cheap.id)).stockQuantity;
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      await putItem(token, cheap.id, 1);
      ids.push((await order(token)).body.id);
    }
    await putItem(token, cheap.id, 1);

    const sixth = await order(token);

    expect(sixth.status).toBe(409);
    expect(sixth.body.code).toBe('CONFLICT');
    expect(sixth.body.detail).toContain('결제하지 않은 주문이 5건');
    expect((await product(cheap.id)).stockQuantity).toBe(before - 5);
    await call('POST', `/api/v1/orders/${ids[0]}/cancel`, { token });
    expect((await order(token)).status).toBe(201);
  });

  it('cancels an order and releases its stock exactly once', async () => {
    const time = clock();
    const { call, login, putItem, product, order } = await start({ now: time.now });
    const token = await login();
    const before = (await product(cheap.id)).stockQuantity;
    await putItem(token, cheap.id, 2);
    const { body: created } = await order(token);
    expect((await product(cheap.id)).stockQuantity).toBe(before - 2);
    time.advance(MINUTE);
    const cancelled = await call('POST', `/api/v1/orders/${created.id}/cancel`, { token });
    expect(cancelled.body).toMatchObject({ status: 'CANCELLED', cancelledAt: '2026-11-24T10:01:00+09:00', allowedActions: [] });
    expect((await product(cheap.id)).stockQuantity).toBe(before);
    time.advance(MINUTE);
    const again = await call('POST', `/api/v1/orders/${created.id}/cancel`, { token });
    expect(again.status).toBe(200);
    expect(again.body).toEqual(cancelled.body);
    expect((await product(cheap.id)).stockQuantity).toBe(before);
  });

  it('cancels an unpaid order when its 30-minute payment window passes', async () => {
    const time = clock();
    const { call, login, putItem, product, order } = await start({ now: time.now });
    const token = await login();
    const before = (await product(limited.id)).stockQuantity;
    await putItem(token, limited.id, 1);
    const { body: created } = await order(token);
    expect((await product(limited.id)).stockQuantity).toBe(before - 1);
    time.advance(30 * MINUTE - 1);
    expect((await call('GET', `/api/v1/orders/${created.id}`, { token })).body.status).toBe('PENDING_PAYMENT');
    time.advance(1);
    const expired = await call('GET', `/api/v1/orders/${created.id}`, { token });
    expect(expired.body).toMatchObject({ status: 'CANCELLED', cancelledAt: created.paymentDueAt, paymentDueAt: null, allowedActions: [] });
    expect((await product(limited.id)).stockQuantity).toBe(before);
    const late = await call('POST', `/api/v1/orders/${created.id}/payment/checkout`, { token });
    expect(late.body.code).toBe('ORDER_NOT_PAYABLE');
  });

  it('expires an overdue order before listOrders, cancelOrder and confirmPayment answer', async () => {
    const time = clock();
    const { call, signup, login, putItem, order } = await start({ now: time.now });
    const token = await signup('late@example.com');
    const overdue = async () => {
      await putItem(token, cheap.id, 1);
      const { body } = await order(token);
      return body as { id: string; paymentDueAt: string };
    };
    const listed = await overdue();
    const cancelled = await overdue();
    const confirmed = await overdue();
    const { body: checkout } = await call('POST', `/api/v1/orders/${confirmed.id}/payment/checkout`, { token });
    time.advance(30 * MINUTE);
    // The session ended with the same 30 minutes of quiet; the shopper logs in again.
    const back = await login('late@example.com', 'password123');

    const list = (await call('GET', '/api/v1/orders', { token: back })).body.content as { id: string; status: string }[];
    expect(list.find((o) => o.id === listed.id)?.status).toBe('CANCELLED');
    const cancel = await call('POST', `/api/v1/orders/${cancelled.id}/cancel`, { token: back });
    expect(cancel.status).toBe(200);
    expect(cancel.body).toMatchObject({ status: 'CANCELLED', cancelledAt: cancelled.paymentDueAt, paymentDueAt: null });
    const confirm = await call('POST', `/api/v1/orders/${confirmed.id}/payment/confirm`, {
      token: back,
      key: randomUUID(),
      body: { paymentKey: 'tgen_late', tossOrderId: checkout.tossOrderId, amount: checkout.amount.amount },
    });
    expect(confirm.status).toBe(409);
    expect(confirm.body.code).toBe('ORDER_NOT_PAYABLE');
  });

  it('lists the demo history newest first in two pages with id-desc ties', async () => {
    const { call, login } = await start();
    const token = await login();
    const first = await call('GET', '/api/v1/orders', { token });
    const second = await call('GET', '/api/v1/orders?page=1', { token });
    expect(first.body.page).toEqual({ size: 20, number: 0, totalElements: 30, totalPages: 2 });
    expect(second.body.content).toHaveLength(10);
    const all = [...first.body.content, ...second.body.content];
    expect(new Set(all.map((o) => o.id)).size).toBe(30);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1], all[i]];
      expect(a.createdAt > b.createdAt || (a.createdAt === b.createdAt && a.id > b.id)).toBe(true);
    }
    expect(all.some((o, i) => i > 0 && all[i - 1].createdAt === o.createdAt)).toBe(true);
    expect(all.every((o) => o.status !== 'PENDING_PAYMENT' && /^\d{8}-\d{6}$/.test(o.orderNumber) && o.createdAt.endsWith('+09:00'))).toBe(true);
    expect(all[0]).toEqual({ id: expect.any(String), orderNumber: expect.any(String), status: expect.any(String), createdAt: expect.any(String), total: { amount: expect.any(Number), currency: 'KRW' }, firstLineName: expect.any(String), lineCount: expect.any(Number) });
  });

  it('derives allowedActions from status and refuses transitions they exclude', async () => {
    const { call, login } = await start();
    const token = await login();
    const list = (await call('GET', '/api/v1/orders?size=60', { token })).body.content as { id: string; status: string }[];
    const expected: Record<string, string[]> = { PAID: ['CANCEL'], SHIPPED: [], DELIVERED: [], CANCELLED: [] };
    for (const status of Object.keys(expected)) {
      const summary = list.find((o) => o.status === status)!;
      const detail = (await call('GET', `/api/v1/orders/${summary.id}`, { token })).body;
      expect(detail).toMatchObject({ status, allowedActions: expected[status], paymentDueAt: null });
      expect(Object.keys(detail)).toEqual(expect.arrayContaining(['paymentDueAt', 'paidAt', 'cancelledAt', 'payment']));
    }
    const shipped = list.find((o) => o.status === 'SHIPPED')!;
    const delivered = list.find((o) => o.status === 'DELIVERED')!;
    expect((await call('POST', `/api/v1/orders/${shipped.id}/cancel`, { token })).body.code).toBe('ORDER_NOT_CANCELLABLE');
    expect((await call('POST', `/api/v1/orders/${delivered.id}/cancel`, { token })).status).toBe(409);
    expect((await call('POST', `/api/v1/orders/${shipped.id}/payment/checkout`, { token })).body.code).toBe('ORDER_NOT_PAYABLE');
  });

  it("hides another user's order behind 404", async () => {
    const { call, signup } = await start();
    const stranger = await signup('stranger@example.com');
    for (const [method, path, init] of [
      ['GET', `/api/v1/orders/${orderId(1)}`, {}],
      ['POST', `/api/v1/orders/${orderId(1)}/cancel`, {}],
      ['POST', `/api/v1/orders/${orderId(1)}/payment/checkout`, {}],
      ['POST', `/api/v1/orders/${orderId(1)}/payment/confirm`, { key: randomUUID(), body: { paymentKey: 'tgen_x', tossOrderId: 'seed-order-1', amount: 1000 } }],
    ] as const) {
      const res = await call(method, path, { token: stranger, ...init });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    }
    expect((await call('GET', '/api/v1/orders', { token: stranger })).body.page.totalElements).toBe(0);
  });
});

describe('payments (Toss)', () => {
  /** A fake Toss that records what the mock sends it. */
  function recordingToss(now: () => Date, overrides: Partial<TossGateway> = {}) {
    const fake = createFakeToss(now);
    const confirms: ConfirmRequest[] = [];
    const cancels: string[] = [];
    const gateway: TossGateway = {
      clientKey: fake.clientKey,
      confirm: (request) => (confirms.push(request), (overrides.confirm ?? fake.confirm)(request)),
      cancel: (paymentKey, reason) => (cancels.push(paymentKey), (overrides.cancel ?? fake.cancel)(paymentKey, reason)),
    };
    return { gateway, confirms, cancels };
  }

  async function setup(overrides: Partial<TossGateway> = {}, options: AppOptions = {}) {
    const time = clock();
    const toss = recordingToss(time.now, overrides);
    const app = await start({ now: time.now, toss: toss.gateway, ...options });
    const token = await app.login();
    const placeOrder = async () => {
      await app.putItem(token, cheap.id, 2);
      await app.putItem(token, other.id, 1);
      return (await app.order(token)).body as { id: string; total: { amount: number } };
    };
    const checkout = async (orderId: string) => (await app.call('POST', `/api/v1/orders/${orderId}/payment/checkout`, { token })).body;
    const confirm = (orderId: string, body: object, key: string = randomUUID()) =>
      app.call('POST', `/api/v1/orders/${orderId}/payment/confirm`, { token, key, body });
    const getOrder = async (orderId: string) => (await app.call('GET', `/api/v1/orders/${orderId}`, { token })).body;
    return { ...app, time, toss, token, placeOrder, checkout, confirm, getOrder };
  }

  it('gives the widget the client key, a fixed customer key, a unique Toss order id and the server total', async () => {
    const { placeOrder, checkout, signup, call, getOrder } = await setup();
    const first = await placeOrder();
    const second = await placeOrder();
    const a = await checkout(first.id);
    const b = await checkout(second.id);

    expect(a).toEqual({
      clientKey: DOCS_CLIENT_KEY,
      customerKey: expect.stringMatching(/^[A-Za-z0-9_=.@-]{22,50}$/),
      tossOrderId: expect.stringMatching(/^[A-Za-z0-9_-]{6,64}$/),
      orderName: `${cheap.name} 외 1건`,
      amount: first.total,
      customerName: '데모 사용자',
      customerEmail: 'demo@example.com',
      paymentDueAt: (await getOrder(first.id)).paymentDueAt,
    });
    expect(b.customerKey).toBe(a.customerKey);
    expect(b.tossOrderId).not.toBe(a.tossOrderId);
    expect(await checkout(first.id)).toEqual(a);
    const stranger = await signup('other@example.com');
    expect((await call('POST', `/api/v1/orders/${first.id}/payment/checkout`, { token: stranger })).status).toBe(404);
  });

  it('confirms with Toss, stores the payment summary and turns the order PAID', async () => {
    const { placeOrder, checkout, confirm, time, toss } = await setup();
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    time.advance(3 * MINUTE);

    const paid = await confirm(placed.id, { paymentKey: 'tgen_ok', tossOrderId, amount: amount.amount });

    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({
      status: 'PAID',
      paidAt: '2026-11-24T10:03:00+09:00',
      paymentDueAt: null,
      allowedActions: ['CANCEL'],
      payment: { method: '카드', approvedAt: '2026-11-24T10:03:00+09:00', receiptUrl: 'https://example.com/fake-toss/receipts/tgen_ok' },
    });
    expect(toss.confirms).toEqual([{ paymentKey: 'tgen_ok', orderId: tossOrderId, amount: amount.amount }]);
  });

  it('refuses a tampered amount or a different Toss order id with PAYMENT_AMOUNT_MISMATCH and never calls Toss', async () => {
    const { placeOrder, checkout, confirm, getOrder, toss } = await setup();
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);

    const cheaper = await confirm(placed.id, { paymentKey: 'tgen_cheap', tossOrderId, amount: amount.amount - 1 });
    const otherOrder = await confirm(placed.id, { paymentKey: 'tgen_other', tossOrderId: 'seed-order-1', amount: amount.amount });

    for (const refused of [cheaper, otherOrder]) {
      expect(refused.status).toBe(422);
      expect(refused.body.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    }
    expect(toss.confirms).toEqual([]);
    expect((await getOrder(placed.id)).status).toBe('PENDING_PAYMENT');
  });

  it('refuses an order that is no longer payable with ORDER_NOT_PAYABLE and never calls Toss', async () => {
    const { placeOrder, checkout, confirm, call, token, toss } = await setup();
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token });

    const refused = await confirm(placed.id, { paymentKey: 'tgen_late', tossOrderId, amount: amount.amount });

    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('ORDER_NOT_PAYABLE');
    expect(toss.confirms).toEqual([]);
  });

  it('replays the same Idempotency-Key and the same paymentKey without a second Toss call', async () => {
    const slowToss: TossGateway['confirm'] = async (request) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return createFakeToss().confirm(request);
    };
    const { placeOrder, checkout, confirm, toss } = await setup({ confirm: slowToss });
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    const body = { paymentKey: 'tgen_once', tossOrderId, amount: amount.amount };
    const key = randomUUID();

    const [paid, raced] = await Promise.all([confirm(placed.id, body, key), confirm(placed.id, body, key)]);
    const replayed = await confirm(placed.id, body, key.toUpperCase());
    const sameKeyOtherBody = await confirm(placed.id, { ...body, amount: amount.amount + 1 }, key);
    const newKeySamePayment = await confirm(placed.id, body);
    const otherPayment = await confirm(placed.id, { ...body, paymentKey: 'tgen_twice' });

    expect(paid.status).toBe(200);
    expect(raced.body).toEqual(paid.body);
    expect(replayed.body).toEqual(paid.body);
    expect(sameKeyOtherBody.status).toBe(422);
    expect(sameKeyOtherBody.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(newKeySamePayment.body).toEqual(paid.body);
    expect(otherPayment.status).toBe(409);
    expect(otherPayment.body.code).toBe('ORDER_NOT_PAYABLE');
    expect(toss.confirms).toHaveLength(1);
  });

  it('answers a Toss rejection with PAYMENT_REJECTED and the Toss code, and leaves the order payable', async () => {
    const { placeOrder, checkout, confirm, getOrder } = await setup();
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    const key = randomUUID();

    const rejected = await confirm(placed.id, { paymentKey: 'fail_card', tossOrderId, amount: amount.amount }, key);

    expect(rejected.status).toBe(409);
    expect(rejected.body).toMatchObject({ code: 'PAYMENT_REJECTED', tossCode: 'REJECT_CARD_PAYMENT', detail: '한도초과 혹은 잔액부족으로 결제에 실패했습니다.' });
    expect((await getOrder(placed.id)).status).toBe('PENDING_PAYMENT');
    const retried = await confirm(placed.id, { paymentKey: 'tgen_retry', tossOrderId, amount: amount.amount }, key);
    expect(retried.body.status).toBe('PAID');
  });

  it('cancels a payment Toss approved but left waiting for a deposit, and answers PAYMENT_REJECTED', async () => {
    const waiting: TossGateway['confirm'] = async () => ({ ok: true, value: { status: 'WAITING_FOR_DEPOSIT', method: '가상계좌', approvedAt: new Date(), receiptUrl: null } });
    const { placeOrder, checkout, confirm, getOrder, toss } = await setup({ confirm: waiting });
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);

    const refused = await confirm(placed.id, { paymentKey: 'tgen_va', tossOrderId, amount: amount.amount });

    expect(refused.body.code).toBe('PAYMENT_REJECTED');
    expect(toss.cancels).toEqual(['tgen_va']);
    expect((await getOrder(placed.id)).status).toBe('PENDING_PAYMENT');
  });

  it('refunds a PAID order through Toss once when it is cancelled, and keeps it PAID when the refund fails', async () => {
    let refundWorks = false;
    const cancel: TossGateway['cancel'] = async () =>
      refundWorks ? { ok: true, value: null } : { ok: false, error: { code: 'NOT_CANCELABLE_PAYMENT', message: '취소 할 수 없는 결제 입니다.' } };
    const { placeOrder, checkout, confirm, call, token, getOrder, product, toss } = await setup({ cancel });
    const before = (await product(cheap.id)).stockQuantity;
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    await confirm(placed.id, { paymentKey: 'tgen_refund', tossOrderId, amount: amount.amount });

    const failed = await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token });
    expect(failed.status).toBe(500);
    expect(failed.body.detail).toContain('주문은 결제 완료 상태 그대로입니다');
    expect((await getOrder(placed.id)).status).toBe('PAID');
    refundWorks = true;
    const cancelled = await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token });
    const again = await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token });

    expect(cancelled.body).toMatchObject({ status: 'CANCELLED', allowedActions: [] });
    expect(again.body).toEqual(cancelled.body);
    expect(toss.cancels).toEqual(['tgen_refund', 'tgen_refund']);
    expect((await product(cheap.id)).stockQuantity).toBe(before);
  });

  it('answers 500 with its own message when Toss does not tell whether it approved or refunded, and a retry works', async () => {
    const fake = createFakeToss();
    let answers = false;
    const whenAnswering = <T,>(reply: () => Promise<T>) => (answers ? reply() : Promise.reject(new Error('timeout')));
    const { placeOrder, checkout, confirm, call, token, getOrder } = await setup({
      confirm: (request) => whenAnswering(() => fake.confirm(request)),
      cancel: (paymentKey, reason) => whenAnswering(() => fake.cancel(paymentKey, reason)),
    });
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    const body = { paymentKey: 'tgen_unknown', tossOrderId, amount: amount.amount };
    const key = randomUUID();

    const unknown = await confirm(placed.id, body, key);
    expect(unknown.status).toBe(500);
    expect(unknown.body.detail).toContain('결제 승인 결과를 확인하지 못했습니다');
    expect((await getOrder(placed.id)).status).toBe('PENDING_PAYMENT');
    answers = true;
    expect((await confirm(placed.id, body, key)).body.status).toBe('PAID');

    answers = false;
    const refund = await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token });
    expect(refund.status).toBe(500);
    expect(refund.body.detail).toContain('환불이 확인되면 주문이 취소됩니다');
    expect((await getOrder(placed.id)).status).toBe('PAID');
    answers = true;
    expect((await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token })).body.status).toBe('CANCELLED');
  });

  it('does not call a deposit payment rejected until Toss confirms its cancel', async () => {
    const { placeOrder, checkout, confirm } = await setup({
      confirm: async () => ({ ok: true, value: { status: 'WAITING_FOR_DEPOSIT', method: '가상계좌', approvedAt: new Date(), receiptUrl: null } }),
      cancel: async () => ({ ok: false, error: { code: 'NOT_CANCELABLE_PAYMENT', message: '취소 할 수 없는 결제 입니다.' } }),
    });
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);

    expect((await confirm(placed.id, { paymentKey: 'tgen_va', tossOrderId, amount: amount.amount })).status).toBe(500);
  });

  it('refuses a paymentKey that another order already used, without calling Toss', async () => {
    const { placeOrder, checkout, confirm, toss } = await setup();
    const first = await placeOrder();
    const second = await placeOrder();
    const a = await checkout(first.id);
    const b = await checkout(second.id);
    await confirm(first.id, { paymentKey: 'tgen_shared', tossOrderId: a.tossOrderId, amount: a.amount.amount });

    const reused = await confirm(second.id, { paymentKey: 'tgen_shared', tossOrderId: b.tossOrderId, amount: b.amount.amount });

    expect(reused.status).toBe(422);
    expect(reused.body.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    expect(toss.confirms).toHaveLength(1);
  });

  it('answers 409 CONFLICT to a request that waited too long for an order, and does not expire an order being paid', async () => {
    let approve = () => {};
    const approved = new Promise<void>((resolve) => (approve = resolve));
    const { placeOrder, checkout, confirm, call, token, time, product } = await setup(
      { confirm: async (request) => (await approved, createFakeToss().confirm(request)) },
      { orderWaitMs: 0 },
    );
    const placed = await placeOrder();
    const { tossOrderId, amount } = await checkout(placed.id);
    const reserved = (await product(cheap.id)).stockQuantity;
    const paying = confirm(placed.id, { paymentKey: 'tgen_slow', tossOrderId, amount: amount.amount });
    await vi.waitFor(async () => {
      const busy = await call('POST', `/api/v1/orders/${placed.id}/cancel`, { token });
      expect(busy.status).toBe(409);
      expect(busy.body.code).toBe('CONFLICT');
    });

    time.advance(31 * MINUTE);
    expect((await product(cheap.id)).stockQuantity).toBe(reserved);
    approve();
    // The session idles out after 30 minutes too, but this request was authenticated before that.
    expect((await paying).body).toMatchObject({ status: 'PAID', cancelledAt: null });
    expect((await product(cheap.id)).stockQuantity).toBe(reserved);
  });

  it('cancels a seeded PAID order without calling Toss, since Toss never saw it', async () => {
    const { call, token, toss } = await setup();
    const list = (await call('GET', '/api/v1/orders?size=60', { token })).body.content as { id: string; status: string }[];
    const paid = list.find((o) => o.status === 'PAID')!;

    expect((await call('POST', `/api/v1/orders/${paid.id}/cancel`, { token })).body.status).toBe('CANCELLED');
    expect(toss.cancels).toEqual([]);
  });
});

describe('social login', () => {
  type Browse = { headers?: Record<string, string>; form?: Record<string, string> };
  // What the frontend's /auth/oauth/{provider} sends: 32 random bytes as base64url.
  const BINDING = 'b'.repeat(43);
  const OTHER_BINDING = 'o'.repeat(43);

  async function browser(options: AppOptions = {}) {
    const { origin, call, login, mailedToken, mailText } = await start(options);
    async function go(method: 'GET' | 'POST', path: string, { headers = {}, form }: Browse = {}) {
      const res = await fetch(origin + path, {
        method,
        redirect: 'manual',
        headers: form ? { ...headers, 'content-type': 'application/x-www-form-urlencoded' } : headers,
        body: form ? new URLSearchParams(form).toString() : undefined,
      });
      return { status: res.status, type: res.headers.get('content-type'), location: res.headers.get('location'), setCookie: res.headers.get('set-cookie') ?? '', html: await res.text() };
    }
    /** Opens the consent page and answers it the way the page's form would, returning the callback's redirect. */
    async function consent(provider: string, answer: Record<string, string>, { tamper }: { tamper?: (state: string) => { cookie: string; state: string } } = {}) {
      const page = await go('GET', `/oauth2/authorization/${provider}?binding=${BINDING}`);
      const state = /mock_oauth2_state=([^;]+)/.exec(page.setCookie)![1]!;
      const sent = tamper ? tamper(state) : { cookie: `mock_oauth2_state=${state}`, state };
      const params = { state: sent.state, ...answer };
      const headers = { cookie: sent.cookie };
      return provider === 'apple'
        ? go('POST', `/login/oauth2/code/${provider}`, { headers, form: params })
        : go('GET', `/login/oauth2/code/${provider}?${new URLSearchParams(params)}`, { headers });
    }
    const codeOf = (location: string | null) => new URL(location!, 'http://frontend.test').searchParams.get('code')!;
    const exchange = (code: string, binding = BINDING) => call('POST', '/api/v1/auth/oauth/token', { body: { code, binding } });
    return { origin, go, consent, codeOf, exchange, login, call, mailedToken, mailText };
  }

  it('serves a consent page whose redirect_uri follows X-Forwarded-Host and X-Forwarded-Proto, and sets the state cookie', async () => {
    const { origin, go } = await browser();

    const proxied = await go('GET', `/oauth2/authorization/google?binding=${BINDING}`, { headers: { 'x-forwarded-host': 'shop.example:8443', 'x-forwarded-proto': 'https' } });
    const direct = await go('GET', `/oauth2/authorization/naver?binding=${BINDING}`);

    expect(proxied.status).toBe(200);
    expect(proxied.html).toContain('<form method="get" action="https://shop.example:8443/login/oauth2/code/google">');
    expect(proxied.html).toContain('목 서버');
    expect(proxied.setCookie).toMatch(/^mock_oauth2_state=[\w-]+; Path=\/login\/oauth2\/code; Max-Age=600; HttpOnly; SameSite=Lax; Secure$/);
    expect(direct.html).toContain(`action="${origin}/login/oauth2/code/naver"`);
    expect(direct.setCookie).not.toContain('Secure');
  });

  it('makes the Apple consent page answer with a form POST, like response_mode=form_post', async () => {
    const { go, consent, codeOf, exchange } = await browser();

    const page = await go('GET', `/oauth2/authorization/apple?binding=${BINDING}`);
    const back = await consent('apple', { code: 'allow' });

    expect(page.html).toContain('<form method="post"');
    expect(back.status).toBe(302);
    expect((await exchange(codeOf(back.location))).body.user.email).toBe('apple-user@privaterelay.appleid.com');
  });

  it('redirects to the frontend with a relative Location and a code that works once', async () => {
    const { consent, codeOf, exchange } = await browser();

    const back = await consent('google', { code: 'allow' });
    const first = await exchange(codeOf(back.location));
    const again = await exchange(codeOf(back.location));

    expect(back.status).toBe(302);
    expect(back.location).toMatch(/^\/auth\/oauth\/callback\?code=[\w-]{43}$/);
    expect(back.setCookie).toContain('mock_oauth2_state=; Path=/login/oauth2/code; Max-Age=0');
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ user: { email: 'google-user@example.com', name: '구글 사용자' } });
    expect(setCookie(first.headers, 'SESSION')).toBeDefined();
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('OAUTH_CODE_INVALID');
  });

  it('accepts a code only with the binding of the authorization request that issued it, and burns it on a mismatch', async () => {
    const { consent, codeOf, exchange } = await browser();

    const matched = await exchange(codeOf((await consent('google', { code: 'allow' })).location), BINDING);
    const planted = codeOf((await consent('google', { code: 'allow' })).location);
    const mismatched = await exchange(planted, OTHER_BINDING);
    const afterMismatch = await exchange(planted, BINDING);

    expect(matched.status).toBe(200);
    expect(mismatched.status).toBe(400);
    expect(mismatched.body.code).toBe('OAUTH_CODE_INVALID');
    expect(afterMismatch.status).toBe(400);
    expect(afterMismatch.body.code).toBe('OAUTH_CODE_INVALID');
  });

  it('answers an authorization request without a binding, or with a malformed one, with a 400 Problem and no state cookie', async () => {
    const { go } = await browser();

    for (const query of ['', '?binding=', '?binding=short', `?binding=${'b'.repeat(42)}!`]) {
      const res = await go('GET', `/oauth2/authorization/google${query}`);
      expect(res.status).toBe(400);
      expect(res.type).toBe('application/problem+json');
      expect(res.setCookie).toBe('');
      expect(JSON.parse(res.html)).toMatchObject({ status: 400, code: 'VALIDATION_FAILED', instance: '/oauth2/authorization/google', errors: [{ field: 'binding' }] });
    }
  });

  it('expires the code after 60 seconds', async () => {
    const time = clock();
    const { consent, codeOf, exchange } = await browser({ now: time.now });

    const late = codeOf((await consent('naver', { code: 'allow' })).location);
    const onTime = codeOf((await consent('naver', { code: 'allow' })).location);
    time.advance(59_000);
    const used = await exchange(onTime);
    time.advance(1_000);
    const expired = await exchange(late);

    expect(used.status).toBe(200);
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe('OAUTH_CODE_INVALID');
  });

  it('finds the same user on the next login instead of creating another', async () => {
    const { consent, codeOf, exchange } = await browser();

    const first = await exchange(codeOf((await consent('google', { code: 'allow' })).location));
    const second = await exchange(codeOf((await consent('google', { code: 'allow' })).location));

    expect(second.body.user).toEqual(first.body.user);
  });

  it('answers a missing state cookie, a different state or a used state with OAUTH_FAILED', async () => {
    const { consent } = await browser();

    const noCookie = await consent('google', { code: 'allow' }, { tamper: (state) => ({ cookie: '', state }) });
    const otherState = await consent('google', { code: 'allow' }, { tamper: (state) => ({ cookie: `mock_oauth2_state=${state}`, state: 'forged' }) });
    let replayed = '';
    await consent('naver', { code: 'allow' }, { tamper: (state) => ((replayed = state), { cookie: `mock_oauth2_state=${state}`, state }) });
    const reused = await consent('naver', { code: 'allow' }, { tamper: () => ({ cookie: `mock_oauth2_state=${replayed}`, state: replayed }) });

    for (const back of [noCookie, otherState, reused]) expect(back.location).toBe('/auth/oauth/callback?error=OAUTH_FAILED');
  });

  it('maps access_denied to OAUTH_CANCELLED and an email registered with a password to EMAIL_TAKEN', async () => {
    const { consent, login } = await browser();

    const cancelled = await consent('apple', { error: 'access_denied' });
    const taken = await consent('naver', { code: 'email-taken' });
    const providerError = await consent('google', { error: 'server_error' });

    expect(cancelled.location).toBe('/auth/oauth/callback?error=OAUTH_CANCELLED');
    expect(taken.location).toBe('/auth/oauth/callback?error=EMAIL_TAKEN');
    expect(providerError.location).toBe('/auth/oauth/callback?error=OAUTH_FAILED');
    expect(await login()).toEqual(expect.any(String));
  });

  it('refuses a password login with a social user email, and mails it no signup or reset link', async () => {
    const { consent, codeOf, exchange, call, mailedToken, mailText } = await browser();
    await exchange(codeOf((await consent('google', { code: 'allow' })).location));

    const login = await call('POST', '/api/v1/auth/login', { body: { email: 'google-user@example.com', password: 'anything1' } });

    expect(login.body.code).toBe('INVALID_CREDENTIALS');
    expect(await mailedToken('signup', 'Google-User@example.com')).toBeUndefined();
    expect(await mailedToken('password-reset', 'Google-User@example.com')).toBeUndefined();
    expect(await mailText('google-user@example.com')).toContain('소셜 로그인');
  });

  it('answers an unknown provider with 404 and a malformed token request with VALIDATION_FAILED', async () => {
    const { go, exchange, call } = await browser();

    expect((await go('GET', `/oauth2/authorization/kakao?binding=${BINDING}`)).status).toBe(404);
    expect((await go('GET', '/login/oauth2/code/kakao?code=allow')).status).toBe(404);
    expect((await exchange('')).body.code).toBe('VALIDATION_FAILED');
    const missingBinding = await call('POST', '/api/v1/auth/oauth/token', { body: { code: 'any-code' } });
    expect(missingBinding.body.code).toBe('VALIDATION_FAILED');
    expect((await exchange('any-code', 'short')).body).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ field: 'binding' }] });
  });
});

describe('errors', () => {
  it('reports every invalid field with its JSON path', async () => {
    const { call, login, order } = await start();
    const token = await login();
    const bad = await order(token, randomUUID(), { recipient: '', phone: '02-123-4567', postalCode: '123', address1: 'x'.repeat(101), memo: 'x'.repeat(101) });
    expect(bad.status).toBe(400);
    expect(bad.headers.get('content-type')).toBe('application/problem+json');
    expect(bad.body).toMatchObject({ type: 'about:blank', title: 'Bad Request', status: 400, detail: '입력값을 확인해 주세요.', code: 'VALIDATION_FAILED', instance: '/api/v1/orders' });
    expect(bad.body.errors.map((e: { field: string }) => e.field)).toEqual([
      'shippingAddress.recipient',
      'shippingAddress.phone',
      'shippingAddress.postalCode',
      'shippingAddress.address1',
      'shippingAddress.memo',
    ]);
    expect(bad.body.errors.every((e: { message: string }) => /[가-힣]/.test(e.message))).toBe(true);
    // Like the backend, a body with a missing value or the wrong JSON type cannot be read, so no field is named.
    for (const body of [{}, { shippingAddress: { ...ADDRESS, memo: 7 } }]) {
      const unreadable = await call('POST', '/api/v1/orders', { token, key: randomUUID(), body });
      expect(unreadable.status).toBe(400);
      expect(unreadable.body).not.toHaveProperty('errors');
    }

    const noKey = await call('POST', '/api/v1/orders', { token, body: { shippingAddress: ADDRESS } });
    expect(noKey.body.errors).toEqual([{ field: 'Idempotency-Key', message: expect.any(String) }]);
    expect((await order(token, 'not-a-uuid')).body.errors[0].field).toBe('Idempotency-Key');
    const confirm = await call('POST', `/api/v1/orders/${orderId(1)}/payment/confirm`, { token, key: randomUUID(), body: { paymentKey: '', tossOrderId: 'a=b', amount: -1 } });
    expect(confirm.body.errors.map((e: { field: string }) => e.field)).toEqual(['paymentKey', 'tossOrderId', 'amount']);

    const query = await call('GET', `/api/v1/products?page=-1&size=61&sort=OLDEST&q=${'가'.repeat(101)}`);
    expect(query.body.errors.map((e: { field: string }) => e.field)).toEqual(['page', 'size', 'q', 'sort']);
    expect((await call('GET', '/api/v1/products?page=1.5')).body.errors[0].field).toBe('page');
    expect((await call('GET', '/api/v1/products/abc')).body.errors).toEqual([{ field: 'productId', message: expect.any(String) }]);
    expect((await call('GET', '/api/v1/orders/0', { token })).body.errors[0].field).toBe('orderId');
    expect((await call('GET', `/api/v1/orders/${MISSING}`, { token })).body.code).toBe('NOT_FOUND');
    expect((await call('PUT', `/api/v1/cart/items/${productId(1)}`, { token, body: { quantity: 1.5 } })).status).toBe(400);
    expect((await call('PUT', `/api/v1/cart/items/${productId(1)}`, { token, body: { quantity: 0 } })).body.errors[0].field).toBe('quantity');

    const signup = await call('POST', '/api/v1/auth/signup', { body: { token: 'x'.repeat(101), password: 'short', name: '' } });
    expect(signup.body.errors).toEqual([
      { field: 'token', message: '링크는 100자 이하여야 합니다.' },
      { field: 'password', message: '비밀번호는 8자 이상이어야 합니다.' },
      { field: 'name', message: '이름을 입력해 주세요.' },
    ]);
    const badEmail = await call('POST', '/api/v1/auth/signup/email', { body: { email: 'nope' } });
    expect(badEmail.body.errors).toEqual([{ field: 'email', message: '이메일 형식이 올바르지 않습니다.' }]);
    const blankName = await call('POST', '/api/v1/auth/signup', { body: { token: 'unused', password: 'password123', name: ' \t\n ' } });
    expect(blankName.body.errors).toEqual([{ field: 'name', message: '이름을 공백만으로 입력할 수 없습니다.' }]);
    const blankAddress = await order(token, randomUUID(), { ...ADDRESS, recipient: '   ', address1: '\t' });
    expect(blankAddress.body.errors).toEqual([
      { field: 'shippingAddress.recipient', message: '받는 분을 공백만으로 입력할 수 없습니다.' },
      { field: 'shippingAddress.address1', message: '주소를 공백만으로 입력할 수 없습니다.' },
    ]);
    const malformed = await call('POST', '/api/v1/auth/login', { raw: '{"email":' });
    expect(malformed.status).toBe(400);
    expect(malformed.body.code).toBe('VALIDATION_FAILED');
    expect(malformed.body).not.toHaveProperty('errors');
  });

  it('refuses a body that is not JSON with 415, and a password over 72 bytes', async () => {
    const { origin, call, mailedToken } = await start();
    const form = await fetch(`${origin}/api/v1/auth/login`, { method: 'POST', headers: { cookie: `XSRF-TOKEN=${XSRF}`, 'x-xsrf-token': XSRF, 'content-type': 'text/plain' }, body: '{}' });
    expect(form.status).toBe(415);
    expect((await form.json()).code).toBe('UNSUPPORTED_REQUEST');

    const token = await mailedToken('signup', 'Upper@Example.com');
    const korean = await call('POST', '/api/v1/auth/signup', { body: { token, password: '가'.repeat(25), name: '긴 비밀번호' } });
    expect(korean.status).toBe(400);
    expect(korean.body.errors[0].field).toBe('password');
    const upper = await call('POST', '/api/v1/auth/signup', { body: { token, password: '가'.repeat(24), name: '대문자' } });
    expect(upper.body.user.email).toBe('upper@example.com');
  });

  it('answers unknown routes with a NOT_FOUND problem', async () => {
    const { call, login } = await start();
    const token = await login();
    expect((await call('GET', '/api/v1/nope')).status).toBe(401);
    const res = await call('GET', '/api/v1/nope?x=1', { token });
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(res.body).toEqual({ type: 'about:blank', title: 'Not Found', status: 404, detail: expect.any(String), instance: '/api/v1/nope', code: 'NOT_FOUND' });
    expect((await call('DELETE', '/api/v1/products', { token })).body.code).toBe('UNSUPPORTED_REQUEST');
    expect((await call('GET', '/elsewhere')).body.code).toBe('NOT_FOUND');
  });

  it('fails the configured fraction of requests with INTERNAL_ERROR', async () => {
    const { call } = await start({ failRate: 1 });
    const res = await call('POST', '/api/v1/auth/signup', { body: { token: 'x', password: 'password123', name: 'x' } });
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ title: 'Internal Server Error', code: 'INTERNAL_ERROR' });
  });
});
