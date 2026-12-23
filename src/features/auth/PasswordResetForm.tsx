"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { FormStatus } from "@/components/form/FormStatus";
import { SubmitButton } from "@/components/form/SubmitButton";
import { useServerForm } from "@/components/form/useServerForm";
import { resetPasswordAction } from "./actions";
import { NewPasswordField } from "./NewPasswordField";

/** Chooses a new password, opened from the mailed link. It logs nobody in, so it ends with the way to the login. */
export function PasswordResetForm({ token }: { token: string }) {
  const { formRef, alertRef, statusRef, formAction, pending, failed, succeeded, fieldErrors, blockWhilePending } = useServerForm(resetPasswordAction);
  if (succeeded) {
    return (
      <FormStatus ref={statusRef}>
        <p>{succeeded.message}</p>
        <Link href="/login">로그인</Link>
      </FormStatus>
    );
  }
  return (
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={`${formStyles.form} ${formStyles.sheet}`}>
      <input type="hidden" name="token" value={token} />
      {failed ? (
        <FormAlert ref={alertRef}>
          <p>{failed.message}</p>
          {failed.code === "PASSWORD_RESET_TOKEN_INVALID" ? <Link href="/password-reset">메일 다시 받기</Link> : null}
        </FormAlert>
      ) : null}
      <NewPasswordField label="새 비밀번호" serverError={fieldErrors.password} />
      <SubmitButton pending={pending} label="비밀번호 바꾸기" pendingLabel="비밀번호를 바꾸는 중" />
    </form>
  );
}
