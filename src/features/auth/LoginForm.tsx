"use client";

import Link from "next/link";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextField } from "@/components/form/TextField";
import { useServerForm } from "@/components/form/useServerForm";
import { loginAction } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const { formRef, alertRef, formAction, pending, failed, values, fieldErrors, blockWhilePending } = useServerForm(loginAction);
  return (
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={`${formStyles.form} ${formStyles.sheet}`}>
      <input type="hidden" name="next" value={next} />
      {failed ? <FormAlert ref={alertRef}>{failed.message}</FormAlert> : null}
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
        id="current-password"
        name="password"
        label="비밀번호"
        type="password"
        autoComplete="current-password"
        required
        maxLength={64}
        enterKeyHint="done"
        revealable
        errorText="비밀번호를 입력해 주세요."
        serverError={fieldErrors.password}
      />
      <div className={formStyles.submitRow}>
        <SubmitButton pending={pending} label="로그인" pendingLabel="로그인하는 중" />
        <p>
          처음 오셨나요? <Link href={`/signup?${new URLSearchParams({ next })}`}>회원가입</Link>
        </p>
      </div>
    </form>
  );
}
