import type { Metadata } from "next";
import { FormAlert } from "@/components/form/FormAlert";
import { PageHeading } from "@/components/PageHeading";
import { LoginForm } from "@/features/auth/LoginForm";
import { loginReason } from "@/features/auth/login-reason";
import { OAUTH_ERROR_MESSAGES, parseOAuthError } from "@/features/auth/oauth";
import { SocialLogin } from "@/features/auth/SocialLogin";
import { safeNextPath } from "@/lib/safe-next";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "로그인" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const query = await searchParams;
  const next = safeNextPath(query.next);
  const error = parseOAuthError(query.error);
  return (
    <div className={styles.page}>
      <PageHeading>로그인</PageHeading>
      {error ? <FormAlert>{OAUTH_ERROR_MESSAGES[error]}</FormAlert> : null}
      {next === "/" ? null : <p>{loginReason(next)}</p>}
      <p className={styles.lead}>데모 계정: demo@example.com / demo1234!</p>
      <LoginForm next={next} />
      <SocialLogin intent="login" next={next} />
    </div>
  );
}
