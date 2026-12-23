import styles from "@/components/form/form.module.css";

/**
 * The account a new password is for: the email its link was mailed to, which cannot be changed. A password manager
 * saves the password under this field. Without it, it takes the nearest text field, so keep it right before the password.
 */
export function AccountEmailField({ email }: { email: string }) {
  return (
    <div className={styles.field}>
      <label htmlFor="email" className={styles.label}>
        이메일
      </label>
      <input id="email" name="email" type="email" autoComplete="username" readOnly value={email} className={styles.input} />
    </div>
  );
}
