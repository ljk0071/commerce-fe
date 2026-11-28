import { LoginDialog } from "@/features/auth/LoginDialog";
import { LoginSheet } from "@/features/auth/LoginSheet";
import { safeNextPath } from "@/lib/safe-next";

const TITLE_ID = "login-dialog-title";

/**
 * /login reached by a link inside the shop: the login form opens over the page the reader was on, and says
 * why. Loading /login directly, or being sent there by the server, still shows the full login page.
 */
export default async function LoginModal({ searchParams }: PageProps<"/login">) {
  const next = safeNextPath((await searchParams).next);
  return (
    <LoginDialog titleId={TITLE_ID}>
      <LoginSheet titleId={TITLE_ID} next={next} />
    </LoginDialog>
  );
}
