"use server";

import { redirect, RedirectType } from "next/navigation";
import { login, logout as endBackendSession, requestPasswordResetEmail, requestSignupEmail, resetPassword, signup } from "@/lib/api/auth";
import type { Session } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { completePendingAdd } from "@/lib/pending-add";
import { safeNextPath } from "@/lib/safe-next";
import { forgetSession, getSession } from "@/lib/session";
import { forgetSignupNext, rememberSignupNext } from "@/lib/signup-next";
import { failure, readFields, type FormState } from "@/lib/form-state";

/**
 * Where a finished login goes: the waiting cart add, if any, then its next. It replaces the login's history
 * entry, so going back from there returns to the page before login, not to the login form.
 */
async function leaveLogin(session: Session, next: string): Promise<never> {
  redirect(safeNextPath(await completePendingAdd(session, safeNextPath(next))), RedirectType.replace);
}

/** Once the backend asked for a human check, the form keeps showing it: a mistyped password would otherwise hide it for one turn. */
export async function loginAction(previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "next", "humanCheckToken"]);
  let session: Session;
  try {
    session = await login({ email: fields.email, password: fields.password, humanCheckToken: fields.humanCheckToken || undefined });
  } catch (error) {
    if (error instanceof ApiError) {
      const failed = failure(error, { email: fields.email });
      if (failed.status === "error" && previous.status === "error") failed.humanCheckSiteKey ??= previous.humanCheckSiteKey;
      return failed;
    }
    throw error;
  }
  return leaveLogin(session, fields.next);
}

/** The first step of signing up. The answer is the same for a registered email: only its mailbox learns which it is. */
export async function requestSignupEmailAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { email, next, humanCheckToken } = readFields(formData, ["email", "next", "humanCheckToken"]);
  try {
    await requestSignupEmail({ email, humanCheckToken: humanCheckToken || undefined });
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email });
    throw error;
  }
  await rememberSignupNext(next);
  return { status: "success", message: `${email} 주소로 메일을 보냈습니다. 10분 안에 메일의 링크를 열어 가입을 마쳐 주세요.`, values: { email } };
}

export async function signupAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["token", "password", "name", "next"]);
  let session: Session;
  try {
    // A name of only spaces becomes empty here, so the backend answers with its "required" error.
    session = await signup({ token: fields.token, password: fields.password, name: fields.name.trim() });
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { name: fields.name });
    throw error;
  }
  await forgetSignupNext();
  return leaveLogin(session, fields.next);
}

/** Like requestSignupEmailAction, the answer does not tell whether the email is registered. */
export async function requestPasswordResetEmailAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { email, humanCheckToken } = readFields(formData, ["email", "humanCheckToken"]);
  try {
    await requestPasswordResetEmail({ email, humanCheckToken: humanCheckToken || undefined });
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email });
    throw error;
  }
  return { status: "success", message: `${email} 주소로 메일을 보냈습니다. 10분 안에 메일의 링크를 열어 비밀번호를 다시 정해 주세요.`, values: { email } };
}

/** Changes the password. The backend ends that user's sessions, so this browser's login goes too. */
export async function resetPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { token, password } = readFields(formData, ["token", "password"]);
  try {
    await resetPassword({ token, password });
  } catch (error) {
    if (error instanceof ApiError) return failure(error);
    throw error;
  }
  if (await getSession()) await endSession();
  return { status: "success", message: "비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요." };
}

/**
 * Ends the backend session, then deletes the cookies here whatever the backend answered, so this browser is
 * logged out either way: the backend may be unreachable, or may not know the session any more (it expired in
 * Redis while the browser kept SESSION) and send no Set-Cookie for it.
 */
async function endSession(): Promise<void> {
  try {
    await endBackendSession();
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  await forgetSession();
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/");
}
