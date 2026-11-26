// Social login the way Spring Security oauth2Login does it, with this server also playing the provider:
// GET /oauth2/authorization/{provider}?binding= stores a state with the binding and shows a fake consent page instead of redirecting to Google, Apple or Naver;
// the page sends the provider's answer to /login/oauth2/code/{provider} (GET, or a form POST for Apple);
// the callback checks the state cookie, finds or creates the user and redirects to the frontend with a single-use 60-second code bound to the binding.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type { components } from '../src/lib/api/schema.ts';
import type { User } from './seed.ts';
import { check, type FieldError, type Rule } from './validate.ts';

type Schemas = components['schemas'];
type Provider = Schemas['OAuthProvider'];
type OAuthErrorCode = Schemas['OAuthErrorCode'];
type Profile = { subject: string; email: string; name: string };
export type BrowserReply = { status: number; headers: Record<string, string>; body: string };

const STATE_COOKIE = 'mock_oauth2_state';
const STATE_TTL_MS = 10 * 60_000;
const CODE_TTL_MS = 60_000;
const TAKEN_EMAIL = 'demo@example.com';

/** The binding the frontend sends to startOAuthLogin and again to exchangeOAuthCode. */
export const BINDING: Rule = {
  type: 'string',
  label: 'binding',
  pattern: { regex: /^[A-Za-z0-9_-]{43}$/, message: 'binding은 base64url 43자여야 합니다.' },
};

const PROVIDERS: Record<Provider, { name: string; formPost: boolean; profile: Profile }> = {
  google: { name: 'Google', formPost: false, profile: { subject: 'google-1001', email: 'google-user@example.com', name: '구글 사용자' } },
  apple: { name: 'Apple', formPost: true, profile: { subject: 'apple-1001', email: 'apple-user@privaterelay.appleid.com', name: '애플 사용자' } },
  naver: { name: '네이버', formPost: false, profile: { subject: 'naver-1001', email: 'naver-user@example.com', name: '네이버 사용자' } },
};

// The consent page's buttons, each sending what a real provider sends back: an authorization code or an error.
const CHOICES = [
  { label: '허용', field: 'code', value: 'allow' },
  { label: '이미 가입된 이메일로', field: 'code', value: 'email-taken' },
  { label: '취소', field: 'error', value: 'access_denied' },
] as const;

const AUTHORIZE_PATH = /^\/oauth2\/authorization\/([^/]+)$/;
const CALLBACK_PATH = /^\/login\/oauth2\/code\/([^/]+)$/;

const isProvider = (value: string): value is Provider => Object.hasOwn(PROVIDERS, value);
const token = () => randomBytes(32).toString('base64url');
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.split(',')[0]?.trim() || undefined;
const sameBinding = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function cookie(headers: IncomingHttpHeaders, name: string): string | undefined {
  for (const part of (headers.cookie ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return undefined;
}

/** The frontend origin, read the way Spring reads it with server.forward-headers-strategy=framework. */
function origin(headers: IncomingHttpHeaders): { proto: string; host: string } {
  return { proto: first(headers['x-forwarded-proto']) ?? 'http', host: first(headers['x-forwarded-host']) ?? headers.host ?? 'localhost' };
}

/** A 400 Problem like the API's VALIDATION_FAILED, for a browser path the frontend called with a bad query. */
function invalidRequest(url: URL, errors: FieldError[]): BrowserReply {
  const problem: Schemas['Problem'] = {
    type: 'about:blank',
    title: 'Bad Request',
    status: 400,
    detail: errors[0]!.message,
    instance: url.pathname,
    code: 'VALIDATION_FAILED',
    errors,
  };
  return { status: 400, headers: { 'content-type': 'application/problem+json' }, body: JSON.stringify(problem) };
}

function consentPage(provider: Provider, redirectUri: string, state: string): string {
  const { name, formPost } = PROVIDERS[provider];
  const forms = CHOICES.map(
    ({ label, field, value }) =>
      `<form method="${formPost ? 'post' : 'get'}" action="${escape(redirectUri)}"><input type="hidden" name="state" value="${escape(state)}"><input type="hidden" name="${field}" value="${value}"><button type="submit">${label}</button></form>`,
  ).join('\n    ');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${name} 로그인 동의 (목 서버)</title>
<style>
  body { margin: 0; padding: 2rem 1rem; font: 1rem/1.6 system-ui, sans-serif; }
  main { display: grid; gap: 1rem; max-inline-size: 28rem; margin-inline: auto; }
  h1 { margin: 0; font-size: 1.5rem; }
  p { margin: 0; }
  form { margin: 0; }
  button { inline-size: 100%; min-block-size: 3rem; font: inherit; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
<main>
  <h1>${name} 로그인 동의 (목 서버)</h1>
  <p>개발용 목 서버가 보여 주는 가짜 동의 화면입니다. 실제 ${name}에는 연결하지 않습니다.</p>
  <p>OFFHOUR이 이름과 이메일 주소를 받으려고 합니다. "이미 가입된 이메일로"는 비밀번호로 가입한 ${TAKEN_EMAIL}을 돌려줍니다.</p>
  <p>돌아갈 주소: <code>${escape(redirectUri)}</code></p>
  ${forms}
</main>
</body>
</html>
`;
}

export function createOAuth(users: User[], issueToken: (user: User, at: Date) => Schemas['AuthResponse']) {
  const states = new Map<string, { provider: Provider; binding: string; expiresAt: number }>();
  const loginCodes = new Map<string, { user: User; binding: string; expiresAt: number }>();

  /** Finds the user linked to this provider account, or creates one. No account linking: another account's email fails. */
  function findOrCreate(provider: Provider, profile: Profile): User | 'EMAIL_TAKEN' {
    const linked = users.find((u) => u.oauth?.provider === provider && u.oauth.subject === profile.subject);
    if (linked) return linked;
    if (users.some((u) => u.email.toLowerCase() === profile.email.toLowerCase())) return 'EMAIL_TAKEN';
    const user: User = { id: users.length + 1, email: profile.email, name: profile.name, passwordHash: null, oauth: { provider, subject: profile.subject } };
    users.push(user);
    return user;
  }

  function authorize(provider: Provider, url: URL, headers: IncomingHttpHeaders, at: Date): BrowserReply {
    const errors: FieldError[] = [];
    const binding = check(url.searchParams.get('binding') ?? undefined, BINDING, 'binding', errors);
    if (typeof binding !== 'string') return invalidRequest(url, errors);
    const { proto, host } = origin(headers);
    const state = token();
    states.set(state, { provider, binding, expiresAt: at.getTime() + STATE_TTL_MS });
    const secure = proto === 'https' ? '; Secure' : '';
    return {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'set-cookie': `${STATE_COOKIE}=${state}; Path=/login/oauth2/code; Max-Age=${STATE_TTL_MS / 1000}; HttpOnly; SameSite=Lax${secure}`,
      },
      body: consentPage(provider, `${proto}://${host}/login/oauth2/code/${provider}`, state),
    };
  }

  function outcome(provider: Provider, params: URLSearchParams, headers: IncomingHttpHeaders, at: Date): { code: string } | { error: OAuthErrorCode } {
    const state = params.get('state') ?? '';
    const pending = states.get(state);
    states.delete(state);
    if (!pending || pending.provider !== provider || pending.expiresAt <= at.getTime() || cookie(headers, STATE_COOKIE) !== state) return { error: 'OAUTH_FAILED' };
    const error = params.get('error');
    if (error !== null) return { error: error === 'access_denied' ? 'OAUTH_CANCELLED' : 'OAUTH_FAILED' };
    const answer = params.get('code');
    const profile =
      answer === 'allow' ? PROVIDERS[provider].profile : answer === 'email-taken' ? { subject: `${provider}-taken`, email: TAKEN_EMAIL, name: '데모 사용자' } : undefined;
    if (!profile) return { error: 'OAUTH_FAILED' };
    const user = findOrCreate(provider, profile);
    if (user === 'EMAIL_TAKEN') return { error: user };
    const code = token();
    loginCodes.set(code, { user, binding: pending.binding, expiresAt: at.getTime() + CODE_TTL_MS });
    return { code };
  }

  function callback(provider: Provider, params: URLSearchParams, headers: IncomingHttpHeaders, at: Date): BrowserReply {
    const result = outcome(provider, params, headers, at);
    return {
      status: 302,
      headers: {
        location: `/auth/oauth/callback?${new URLSearchParams(result)}`,
        'set-cookie': `${STATE_COOKIE}=; Path=/login/oauth2/code; Max-Age=0; HttpOnly; SameSite=Lax`,
      },
      body: '',
    };
  }

  return {
    /** Answers the two browser paths, or returns undefined for any other path. */
    browser(method: string | undefined, url: URL, headers: IncomingHttpHeaders, body: string, at: Date): BrowserReply | undefined {
      const authorizeMatch = method === 'GET' ? AUTHORIZE_PATH.exec(url.pathname) : null;
      const callbackMatch = method === 'GET' || method === 'POST' ? CALLBACK_PATH.exec(url.pathname) : null;
      const provider = (authorizeMatch ?? callbackMatch)?.[1];
      if (provider === undefined) return undefined;
      if (!isProvider(provider)) return { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: '지원하지 않는 로그인 제공자입니다.' };
      if (authorizeMatch) return authorize(provider, url, headers, at);
      return callback(provider, method === 'POST' ? new URLSearchParams(body) : url.searchParams, headers, at);
    },

    /** Spends a single-use login code. Returns undefined for an unknown, used or expired code, or one issued for another binding. Any try burns the code. */
    exchange({ code, binding }: Schemas['OAuthTokenRequest'], at: Date): Schemas['AuthResponse'] | undefined {
      const entry = loginCodes.get(code);
      loginCodes.delete(code);
      return entry && entry.expiresAt > at.getTime() && sameBinding(entry.binding, binding) ? issueToken(entry.user, at) : undefined;
    },
  };
}
