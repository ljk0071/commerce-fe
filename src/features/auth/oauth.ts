import type { components } from "@/lib/api/schema";

export type OAuthProvider = components["schemas"]["OAuthProvider"];
export type OAuthErrorCode = components["schemas"]["OAuthErrorCode"];

/** Carries the return path across the provider round trip. Only the callback under this path reads it. */
export const OAUTH_NEXT_COOKIE = "oauth_next";
export const OAUTH_NEXT_PATH = "/auth/oauth";

/** Ties the backend's single-use code to the browser that started the flow, so a code opened in another browser fails (login CSRF). */
export const OAUTH_BINDING_COOKIE = "oauth_binding";
export const OAUTH_BINDING_PATH = "/";

/**
 * Button labels. Google's guideline prescribes "Sign in with Google" and "Sign up with Google", translated here.
 * Apple's are the titles Apple's own ko_KR button renders. Naver's login label is its default; its guideline lets the signup wording change.
 */
const LABELS = {
  google: { login: "Google로 로그인", signup: "Google로 가입하기" },
  apple: { login: "Apple로 로그인", signup: "Apple로 등록" },
  naver: { login: "네이버 로그인", signup: "네이버로 시작하기" },
} satisfies Record<OAuthProvider, Record<"login" | "signup", string>>;

/** The providers whose buttons show. Apple is hidden until it is registered (needs a paid developer account); its flow still works. */
export const OAUTH_PROVIDERS: OAuthProvider[] = ["google", "naver"];

export function oauthLabel(provider: OAuthProvider, intent: "login" | "signup"): string {
  return LABELS[provider][intent];
}

export function isOAuthProvider(value: string): value is OAuthProvider {
  return Object.hasOwn(LABELS, value);
}

export const OAUTH_ERROR_MESSAGES: Record<OAuthErrorCode, string> = {
  OAUTH_CANCELLED: "로그인을 취소했습니다.",
  OAUTH_FAILED: "소셜 로그인에 실패했습니다. 잠시 뒤 다시 시도해 주세요.",
  EMAIL_TAKEN: "이 이메일은 다른 방법으로 가입되어 있습니다. 가입한 방법으로 로그인해 주세요.",
};

/** Reads an error query value. Anything outside OAuthErrorCode is undefined. */
export function parseOAuthError(value: unknown): OAuthErrorCode | undefined {
  return typeof value === "string" && Object.hasOwn(OAUTH_ERROR_MESSAGES, value) ? (value as OAuthErrorCode) : undefined;
}
