"use server";

import { redirect, RedirectType } from "next/navigation";
import { login, signup } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/errors";
import { completePendingAdd } from "@/lib/pending-add";
import { safeNextPath } from "@/lib/safe-next";
import { endSession, startSession } from "@/lib/session";
import { failure, readFields, type FormState } from "@/lib/form-state";

/**
 * Where a finished login goes: the waiting cart add, if any, then its next. It replaces the login's history
 * entry, so going back from there returns to the page before login, not to the login form.
 */
async function leaveLogin(token: string, next: string): Promise<never> {
  redirect(safeNextPath(await completePendingAdd(token, safeNextPath(next))), RedirectType.replace);
}

export async function loginAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "next"]);
  let token: string;
  try {
    const auth = await login({ email: fields.email, password: fields.password });
    await startSession(auth.accessToken, auth.expiresIn);
    token = auth.accessToken;
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email: fields.email });
    throw error;
  }
  return leaveLogin(token, fields.next);
}

export async function signupAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "name", "next"]);
  let token: string;
  try {
    const auth = await signup({ email: fields.email, password: fields.password, name: fields.name });
    await startSession(auth.accessToken, auth.expiresIn);
    token = auth.accessToken;
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email: fields.email, name: fields.name });
    throw error;
  }
  return leaveLogin(token, fields.next);
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/");
}
