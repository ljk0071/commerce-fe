// The mail the backend sends to confirm who owns an email (its AccountEmails), and the one-time tokens in the links.
// Nothing leaves this process: `GET /view/latest.txt?query=to:<email>` reads the newest mail to an address, the same
// request as on the Mailpit that a local backend sends its mail to, so the e2e tests read both the same way.
import { randomUUID } from 'node:crypto';
import type { User } from './seed.ts';

export type Mail = { to: string; subject: string; text: string };
type Purpose = 'signup' | 'password-reset';

const VALID_FOR_MS = 10 * 60_000;

export function createAccountEmails(frontendUrl: string, onMail: (mail: Mail) => void = () => {}) {
  const tokens = new Map<string, { purpose: Purpose; email: string; expiresAt: number }>();
  const latest = new Map<string, Mail>();

  function send(to: string, subject: string, lines: string[]) {
    const mail = { to, subject, text: lines.join('\n\n') };
    latest.set(to.toLowerCase(), mail);
    onMail(mail);
  }

  function link(purpose: Purpose, email: string, at: Date): string {
    const token = randomUUID();
    tokens.set(token, { purpose, email: email.toLowerCase(), expiresAt: at.getTime() + VALID_FOR_MS });
    return `${frontendUrl}/${purpose}?token=${token}`;
  }

  return {
    sendSignup(email: string, user: User | undefined, at: Date) {
      const ignore = '가입을 요청하지 않았다면 이 메일을 무시해 주세요.';
      if (user) send(email, '이미 가입한 이메일입니다', ['이 이메일로 가입한 계정이 이미 있습니다. 아래에서 로그인해 주세요.', `${frontendUrl}/login`, ignore]);
      else send(email, '가입을 계속해 주세요', ['아래 링크를 열어 가입을 마쳐 주세요. 링크는 10분 동안 한 번만 쓸 수 있습니다.', link('signup', email, at), ignore]);
    },

    sendPasswordReset(email: string, user: User | undefined, at: Date) {
      const ignore = '요청하지 않았다면 이 메일을 무시해 주세요.';
      if (!user) {
        send(email, '가입하지 않은 이메일입니다', ['비밀번호 재설정을 요청하셨지만, 이 이메일로 가입한 계정이 없습니다. 다른 이메일로 가입하지 않았는지 확인해 주세요.', ignore]);
      } else if (user.passwordHash === null) {
        send(email, '소셜 로그인으로 가입한 계정입니다', ['이 이메일은 소셜 로그인(Google, 네이버, Apple)으로 가입해 비밀번호가 없습니다. 가입할 때 쓴 방법으로 로그인해 주세요.', `${frontendUrl}/login`, ignore]);
      } else {
        send(email, '비밀번호를 다시 정해 주세요', ['아래 링크를 열어 새 비밀번호를 정해 주세요. 링크는 10분 동안 한 번만 쓸 수 있습니다.', link('password-reset', email, at), `${ignore} 비밀번호는 바뀌지 않습니다.`]);
      }
    },

    /** The same answer as redeem, but the token stays usable. */
    peek(purpose: Purpose, token: string, at: Date): string | undefined {
      const issued = tokens.get(token);
      return issued?.purpose === purpose && at.getTime() < issued.expiresAt ? issued.email : undefined;
    },

    /** The email the token was sent to, in lower case. A token that is unknown, used, expired or for the other purpose gives undefined, and any use burns it. */
    redeem(purpose: Purpose, token: string, at: Date): string | undefined {
      const email = this.peek(purpose, token, at);
      tokens.delete(token);
      return email;
    },

    /** Mailpit's `GET /view/latest.txt`, for the one search the tests make. */
    latestText(url: URL): string | undefined {
      const to = url.searchParams.get('query')?.match(/^to:(.+)$/)?.[1];
      return to === undefined ? undefined : latest.get(to.toLowerCase())?.text;
    },
  };
}
