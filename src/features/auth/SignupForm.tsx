"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextField } from "@/components/form/TextField";
import { useServerForm } from "@/components/form/useServerForm";
import { signupAction } from "./actions";

export function SignupForm({ next }: { next: string }) {
  const { formRef, alertRef, formAction, pending, failed, values, fieldErrors, blockWhilePending } = useServerForm(signupAction);
  return (
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={`${formStyles.form} ${formStyles.sheet}`}>
      <input type="hidden" name="next" value={next} />
      {failed ? <FormAlert ref={alertRef}>{failed.message}</FormAlert> : null}
      <p className={formStyles.requiredNote}>* 표시는 필수 항목입니다.</p>
      <TextField
        id="email"
        name="email"
        label="이메일"
        type="email"
        autoComplete="username"
        required
        maxLength={254}
        spellCheck={false}
        autoCapitalize="none"
        enterKeyHint="next"
        defaultValue={values.email}
        errorText="you@example.com 형식으로 입력해 주세요."
        serverError={fieldErrors.email}
      />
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
      <TextField
        id="new-password"
        name="password"
        label="비밀번호"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={64}
        hint="8자 이상 64자 이하"
        enterKeyHint="done"
        revealable
        errorText="비밀번호를 8자 이상 입력해 주세요."
        serverError={fieldErrors.password}
      />
      <div className={formStyles.submitRow}>
        <SubmitButton pending={pending} label="회원가입" pendingLabel="가입하는 중" />
        <p>
          이미 계정이 있나요? <Link href={`/login?${new URLSearchParams({ next })}`}>로그인</Link>
        </p>
      </div>
    </form>
  );
}
