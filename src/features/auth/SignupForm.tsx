"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextField } from "@/components/form/TextField";
import { useServerForm } from "@/components/form/useServerForm";
import { signupAction } from "./actions";
import { NewPasswordField } from "./NewPasswordField";

/** The second step of signing up, opened from the mailed link. The token stands for the email it was sent to. */
export function SignupForm({ token, next }: { token: string; next: string }) {
  const { formRef, alertRef, formAction, pending, failed, values, fieldErrors, blockWhilePending } = useServerForm(signupAction);
  const query = new URLSearchParams({ next });
  return (
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={`${formStyles.form} ${formStyles.sheet}`}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="next" value={next} />
      {failed ? (
        <FormAlert ref={alertRef}>
          <p>{failed.message}</p>
          {failed.code === "SIGNUP_TOKEN_INVALID" ? <Link href={`/signup?${query}`}>메일 다시 받기</Link> : null}
        </FormAlert>
      ) : null}
      <p className={formStyles.requiredNote}>* 표시는 필수 항목입니다.</p>
      <TextField
        id="name"
        name="name"
        label="이름"
        autoComplete="name"
        required
        maxLength={30}
        enterKeyHint="next"
        defaultValue={values.name}
        errorText="이름을 30자 이내로 입력해 주세요."
        serverError={fieldErrors.name}
      />
      <NewPasswordField label="비밀번호" serverError={fieldErrors.password} />
      <div className={formStyles.submitRow}>
        <SubmitButton pending={pending} label="회원가입" pendingLabel="가입하는 중" />
        <p>
          이미 계정이 있나요? <Link href={`/login?${query}`}>로그인</Link>
        </p>
      </div>
    </form>
  );
}
