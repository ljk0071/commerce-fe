"use server";

import { redirect, RedirectType } from "next/navigation";
import { login, logout as endBackendSession, signup } from "@/lib/api/auth";
import type { Session } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { completePendingAdd } from "@/lib/pending-add";
import { safeNextPath } from "@/lib/safe-next";
import { forgetSession } from "@/lib/session";
import { failure, readFields, type FormState } from "@/lib/form-state";

/**
 * Where a finished login goes: the waiting cart add, if any, then its next. It replaces the login's history
 * entry, so going back from there returns to the page before login, not to the login form.
 */
async function leaveLogin(session: Session, next: string): Promise<never> {
  redirect(safeNextPath(await completePendingAdd(session, safeNextPath(next))), RedirectType.replace);
}

export async function loginAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "next"]);
  let session: Session;
  try {
    session = await login({ email: fields.email, password: fields.password });
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email: fields.email });
    throw error;
  }
  return leaveLogin(session, fields.next);
}

export async function signupAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "name", "next"]);
  let session: Session;
  try {
    // A name of only spaces becomes empty here, so the backend answers with its "required" error.
    session = await signup({ email: fields.email, password: fields.password, name: fields.name.trim() });
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email: fields.email, name: fields.name });
    throw error;
  }
  return leaveLogin(session, fields.next);
}

/**
 * Ends the backend session, then deletes the cookies here whatever the backend answered, so this browser is
 * logged out either way: the backend may be unreachable, or may not know the session any more (it expired in
 * Redis while the browser kept SESSION) and send no Set-Cookie for it.
 */
export async function logout(): Promise<void> {
  try {
    await endBackendSession();
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  await forgetSession();
  redirect("/");
}
