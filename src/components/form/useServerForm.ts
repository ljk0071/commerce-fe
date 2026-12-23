"use client";

import { useActionState, useEffect, useRef, type FormEvent } from "react";
import { IDLE, type FormState } from "@/lib/form-state";
import { useUserInvalidAria } from "./useUserInvalidAria";

type FormAction = (previous: FormState, formData: FormData) => Promise<FormState>;

/**
 * The shared wiring of a Server Action form: pending state, the :user-invalid bridge, and focus on
 * the first invalid field (or the alert) after a failed submit, or on the status after a successful one.
 */
export function useServerForm(action: FormAction) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  useUserInvalidAria(formRef);

  const failed = state.status === "error" ? state : null;
  const succeeded = state.status === "success" ? state : null;

  useEffect(() => {
    if (!failed) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (firstInvalid ?? alertRef.current)?.focus();
  }, [failed]);

  useEffect(() => {
    if (succeeded) statusRef.current?.focus();
  }, [succeeded]);

  return {
    formRef,
    alertRef,
    statusRef,
    formAction,
    pending,
    failed,
    succeeded,
    values: (failed ?? succeeded)?.values ?? {},
    fieldErrors: failed?.fieldErrors ?? {},
    blockWhilePending: (event: FormEvent) => {
      if (pending) event.preventDefault();
    },
  };
}
