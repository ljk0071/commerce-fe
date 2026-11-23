"use server";

import { redirect } from "next/navigation";
import { login, signup } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/errors";
import { safeNextPath } from "@/lib/safe-next";
import { endSession, startSession } from "@/lib/session";
import { failure, readFields, type FormState } from "@/lib/form-state";

export async function loginAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "next"]);
  try {
    const auth = await login({ email: fields.email, password: fields.password });
    await startSession(auth.accessToken, auth.expiresIn);
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email: fields.email });
    throw error;
  }
  redirect(safeNextPath(fields.next));
}

export async function signupAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["email", "password", "name", "next"]);
  try {
    const auth = await signup({ email: fields.email, password: fields.password, name: fields.name });
    await startSession(auth.accessToken, auth.expiresIn);
  } catch (error) {
    if (error instanceof ApiError) return failure(error, { email: fields.email, name: fields.name });
    throw error;
  }
  redirect(safeNextPath(fields.next));
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/");
}
