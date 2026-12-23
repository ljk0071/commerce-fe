import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/IntentLink";
import { PageHeading } from "@/components/PageHeading";
import { requestPasswordResetEmailAction } from "@/features/auth/actions";
import { MailLinkForm } from "@/features/auth/MailLinkForm";
import { PasswordResetForm } from "@/features/auth/PasswordResetForm";
import { passwordResetTokenEmail } from "@/lib/api/auth";
import { mailToken } from "@/lib/mail-token";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "비밀번호 재설정" };

export default async function PasswordResetPage({ searchParams }: PageProps<"/password-reset">) {
  const token = mailToken((await searchParams).token);
  return (
    <div className={styles.page}>
      <PageHeading>비밀번호 재설정</PageHeading>
      {token ? (
        <PasswordResetForm key={token} token={token} mailedTo={await passwordResetTokenEmail(token)} />
      ) : (
        <MailLinkForm action={requestPasswordResetEmailAction} lead="가입한 이메일로 비밀번호를 다시 정하는 링크를 보내 드립니다." submitLabel="재설정 메일 받기">
          <p>
            <Link href="/login">로그인으로 돌아가기</Link>
          </p>
        </MailLinkForm>
      )}
    </div>
  );
}
