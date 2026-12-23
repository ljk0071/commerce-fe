import { TextField } from "@/components/form/TextField";

/** The field for a password being chosen, at signup and at a reset, with the contract's length rule. */
export function NewPasswordField({ label, serverError }: { label: string; serverError?: string }) {
  return (
    <TextField
      id="new-password"
      name="password"
      label={label}
      type="password"
      autoComplete="new-password"
      required
      minLength={8}
      maxLength={64}
      hint="8자 이상 64자 이하"
      enterKeyHint="done"
      revealable
      errorText="비밀번호를 8자 이상 입력해 주세요."
      serverError={serverError}
    />
  );
}
