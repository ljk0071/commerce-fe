import type { Metadata } from "next";
import { FormAlert } from "@/components/form/FormAlert";
import { PageHeading } from "@/components/PageHeading";
import { OAUTH_ERROR_MESSAGES, parseOAuthError } from "@/features/auth/oauth";
import { SignupForm } from "@/features/auth/SignupForm";
import { SocialLogin } from "@/features/auth/SocialLogin";
import { safeNextPath } from "@/lib/safe-next";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "회원가입" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const query = await searchParams;
  const next = safeNextPath(query.next);
  const error = parseOAuthError(query.error);
  return (
    <div className={styles.page}>
      <PageHeading>회원가입</PageHeading>
      {error ? <FormAlert>{OAUTH_ERROR_MESSAGES[error]}</FormAlert> : null}
      <SignupForm next={next} />
      <SocialLogin intent="signup" next={next} />
    </div>
  );
}
