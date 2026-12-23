"use client";

import { useState } from "react";
import { IntentLink as Link } from "@/components/IntentLink";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { FormStatus } from "@/components/form/FormStatus";
import { SubmitButton } from "@/components/form/SubmitButton";
import { useServerForm } from "@/components/form/useServerForm";
import { AccountEmailField } from "./AccountEmailField";
import { resetPasswordAction } from "./actions";
import { DeadLink } from "./DeadLink";
import { NewPasswordField } from "./NewPasswordField";

/**
 * Chooses a new password, opened from the mailed link. It logs nobody in, so it ends with the way to the login.
 * mailedTo is undefined when the link no longer works.
 */
export function PasswordResetForm({ token, mailedTo }: { token: string; mailedTo: string | undefined }) {
  // As it was on opening, like in SignupForm.
  const [email] = useState(mailedTo);
  const { formRef, alertRef, statusRef, formAction, pending, failed, succeeded, fieldErrors, blockWhilePending } = useServerForm(resetPasswordAction);
  if (succeeded) {
    return (
      <FormStatus ref={statusRef}>
        <p>{succeeded.message}</p>
        <Link href="/login">로그인</Link>
      </FormStatus>
    );
  }
  if (email === undefined || failed?.code === "PASSWORD_RESET_TOKEN_INVALID") return <DeadLink ref={alertRef} again="/password-reset" />;
  return (
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={`${formStyles.form} ${formStyles.sheet}`}>
      <input type="hidden" name="token" value={token} />
      {failed ? <FormAlert ref={alertRef}>{failed.message}</FormAlert> : null}
      <AccountEmailField email={email} />
      <NewPasswordField label="새 비밀번호" serverError={fieldErrors.password} />
      <SubmitButton pending={pending} label="비밀번호 바꾸기" pendingLabel="비밀번호를 바꾸는 중" />
    </form>
  );
}
