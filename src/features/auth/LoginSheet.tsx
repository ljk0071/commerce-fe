import { LoginForm } from "./LoginForm";
import { loginReason } from "./login-reason";
import { SocialLogin } from "./SocialLogin";
import styles from "./LoginDialog.module.css";

/** What the login dialog holds: the title, why login is asked for, the demo account, and the two ways in. */
export function LoginSheet({ titleId, next }: { titleId: string; next: string }) {
  return (
    <div className={styles.body}>
      <h2 id={titleId}>로그인</h2>
      <p className={styles.reason}>{loginReason(next)}</p>
      <p className={styles.demo}>데모 계정: demo@example.com / demo1234!</p>
      <LoginForm next={next} framed={false} idPrefix="login-dialog-" />
      <SocialLogin intent="login" next={next} />
    </div>
  );
}
