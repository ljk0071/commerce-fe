"use client";

import type { ReactNode } from "react";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { FormStatus } from "@/components/form/FormStatus";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextField } from "@/components/form/TextField";
import { useServerForm } from "@/components/form/useServerForm";
import type { FormState } from "@/lib/form-state";
import { HumanCheck } from "./HumanCheck";

interface MailLinkFormProps {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  /** What the mailed link is for, above the field. */
  lead: string;
  submitLabel: string;
  /** Where the signup goes afterwards. */
  next?: string;
  /** The way out of the form, beside its button. */
  children: ReactNode;
}

/**
 * Asks for an email and mails a link to it, for signing up and for a new password. The form stays after sending,
 * with the email in it, so the mail can be sent again. When too many mails were asked for from the same IP address,
 * it asks for a human check instead of making the reader wait for what others did.
 */
export function MailLinkForm({ action, lead, submitLabel, next, children }: MailLinkFormProps) {
  const { formRef, alertRef, statusRef, formAction, pending, failed, succeeded, values, fieldErrors, blockWhilePending } = useServerForm(action);
  return (
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={`${formStyles.form} ${formStyles.sheet}`}>
      {next === undefined ? null : <input type="hidden" name="next" value={next} />}
      {failed ? <FormAlert ref={alertRef}>{failed.message}</FormAlert> : null}
      {succeeded ? (
        <FormStatus ref={statusRef}>
          <p>{succeeded.message}</p>
          <p>메일이 보이지 않으면 스팸함을 확인해 주세요.</p>
        </FormStatus>
      ) : (
        <p>{lead}</p>
      )}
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
        enterKeyHint="send"
        defaultValue={values.email}
        errorText="you@example.com 형식으로 입력해 주세요."
        serverError={fieldErrors.email}
      />
      {failed?.humanCheckSiteKey ? <HumanCheck siteKey={failed.humanCheckSiteKey} attempt={failed} /> : null}
      <div className={formStyles.submitRow}>
        <SubmitButton pending={pending} label={succeeded ? "메일 다시 받기" : submitLabel} pendingLabel="메일을 보내는 중" />
        {children}
      </div>
    </form>
  );
}
