import type { Metadata } from "next";
import { FormAlert } from "@/components/form/FormAlert";
import { IntentLink as Link } from "@/components/IntentLink";
import { PageHeading } from "@/components/PageHeading";
import { requestSignupEmailAction } from "@/features/auth/actions";
import { MailLinkForm } from "@/features/auth/MailLinkForm";
import { OAUTH_ERROR_MESSAGES, parseOAuthError } from "@/features/auth/oauth";
import { SignupForm } from "@/features/auth/SignupForm";
import { SocialLogin } from "@/features/auth/SocialLogin";
import { signupTokenEmail } from "@/lib/api/auth";
import { mailToken } from "@/lib/mail-token";
import { safeNextPath } from "@/lib/safe-next";
import { signupNext } from "@/lib/signup-next";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "회원가입" };

/** Two steps on one path: without a token it mails the link, and the link comes back here with one. */
export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const query = await searchParams;
  const token = mailToken(query.token);
  if (token) {
    return (
      <div className={styles.page}>
        <PageHeading>회원가입</PageHeading>
        <SignupForm key={token} token={token} mailedTo={await signupTokenEmail(token)} next={await signupNext()} />
      </div>
    );
  }
  const next = safeNextPath(query.next);
  const error = parseOAuthError(query.error);
  return (
    <div className={styles.page}>
      <PageHeading>회원가입</PageHeading>
      {error ? <FormAlert>{OAUTH_ERROR_MESSAGES[error]}</FormAlert> : null}
      <MailLinkForm action={requestSignupEmailAction} lead="이메일로 가입을 이어 갈 링크를 보내 드립니다." submitLabel="가입 메일 받기" next={next}>
        <p>
          이미 계정이 있나요? <Link href={`/login?${new URLSearchParams({ next })}`}>로그인</Link>
        </p>
      </MailLinkForm>
      <SocialLogin intent="signup" next={next} />
    </div>
  );
}
