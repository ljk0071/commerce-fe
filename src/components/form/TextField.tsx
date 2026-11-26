"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { AlertIcon } from "@/components/icons";
import styles from "./form.module.css";

interface TextFieldProps
  extends Pick<
    InputHTMLAttributes<HTMLInputElement>,
    | "type"
    | "autoComplete"
    | "required"
    | "pattern"
    | "minLength"
    | "maxLength"
    | "inputMode"
    | "enterKeyHint"
    | "defaultValue"
    | "spellCheck"
    | "autoCapitalize"
    | "id"
  > {
  name: string;
  label: string;
  /** Shown above the input, before the user types. */
  hint?: string;
  /** Shown once the field is :user-invalid. Say how to fix it. */
  errorText: string;
  /** A message from the backend for this field. */
  serverError?: string;
  /** Adds a show-password toggle to a password field. */
  revealable?: boolean;
}

export function TextField({ name, label, hint, errorText, serverError, revealable, id, ...input }: TextFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const serverErrorId = `${inputId}-server-error`;
  const describedBy = [hint ? hintId : "", serverError ? serverErrorId : ""].filter(Boolean).join(" ");

  const field = (
    <input
      {...input}
      type={revealable && revealed ? "text" : input.type}
      id={inputId}
      name={name}
      className={styles.input}
      data-error={errorId}
      aria-invalid={serverError ? "true" : "false"}
      aria-describedby={describedBy || undefined}
    />
  );

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
        {input.required ? <span aria-hidden="true" className={styles.required}> *</span> : null}
      </label>
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {revealable ? (
        <div className={styles.passwordRow}>
          {field}
          <button
            type="button"
            className={styles.reveal}
            aria-pressed={revealed}
            aria-controls={inputId}
            onClick={() => setRevealed((value) => !value)}
          >
            비밀번호 보기
          </button>
        </div>
      ) : (
        field
      )}
      <p id={errorId} className={styles.error}>
        <AlertIcon label="오류" />
        {errorText}
      </p>
      {serverError ? (
        <p id={serverErrorId} className={styles.serverError}>
          {serverError}
        </p>
      ) : null}
    </div>
  );
}
