import buttonStyles from "@/components/button.module.css";
import { Spinner } from "@/components/Spinner";

/** The primary submit button. While pending it stays focusable and the form ignores another submit. */
export function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button
      type="submit"
      className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
      aria-disabled={pending || undefined}
    >
      {pending ? <Spinner label={pendingLabel} /> : null}
      {label}
    </button>
  );
}
