"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import buttonStyles from "@/components/button.module.css";
import formStyles from "@/components/form/form.module.css";
import { TextField } from "@/components/form/TextField";
import { useUserInvalidAria } from "@/components/form/useUserInvalidAria";
import { Spinner } from "@/components/Spinner";
import { IDLE } from "@/lib/form-state";
import { loginAction, signupAction } from "./actions";

interface AuthFormProps {
  mode: "login" | "signup";
  next: string;
}

/** Login and signup share one form shell: fields differ, the error and pending handling do not. */
export function AuthForm({ mode, next }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(mode === "login" ? loginAction : signupAction, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  useUserInvalidAria(formRef);

  const failed = state.status === "error" ? state : null;
  const values = failed?.values ?? {};
  const fieldErrors = failed?.fieldErrors ?? {};
  const otherHref = `/${mode === "login" ? "signup" : "login"}?${new URLSearchParams({ next })}`;

  useEffect(() => {
    if (!failed) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (firstInvalid ?? alertRef.current)?.focus();
  }, [failed]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={formStyles.form}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <input type="hidden" name="next" value={next} />
      {failed ? (
        <div ref={alertRef} tabIndex={-1} role="alert" className={formStyles.alert}>
          <p>{failed.message}</p>
        </div>
      ) : null}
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
      {mode === "signup" ? (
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
      ) : null}
      <TextField
        id={mode === "login" ? "current-password" : "new-password"}
        name="password"
        label="비밀번호"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        required
        minLength={mode === "signup" ? 8 : undefined}
        maxLength={64}
        hint={mode === "signup" ? "8자 이상 64자 이하" : undefined}
        enterKeyHint="done"
        revealable
        errorText={mode === "signup" ? "비밀번호를 8자 이상 입력해 주세요." : "비밀번호를 입력해 주세요."}
        serverError={fieldErrors.password}
      />
      <div className={formStyles.submitRow}>
        <button
          type="submit"
          className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
          aria-disabled={pending || undefined}
        >
          {pending ? <Spinner label="처리하는 중" /> : null}
          {mode === "login" ? "로그인" : "회원가입"}
        </button>
        <p>
          {mode === "login" ? "처음 오셨나요? " : "이미 계정이 있나요? "}
          <Link href={otherHref}>{mode === "login" ? "회원가입" : "로그인"}</Link>
        </p>
      </div>
    </form>
  );
}
