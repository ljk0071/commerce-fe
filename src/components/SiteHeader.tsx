import Link from "next/link";
import { logout } from "@/features/auth/actions";
import { getSessionToken } from "@/lib/session";
import { NavLink } from "./NavLink";
import styles from "./SiteHeader.module.css";

export async function SiteHeader() {
  const signedIn = Boolean(await getSessionToken());
  return (
    <header className={styles.header}>
      <div className={styles.row}>
        <Link href="/" className={styles.brand} translate="no">
          모아 상점
        </Link>
        <nav aria-label="주 메뉴" className={styles.nav}>
          <ul>
            <li>
              <NavLink href="/">상품</NavLink>
            </li>
            <li>
              <NavLink href="/cart">장바구니</NavLink>
            </li>
            <li>
              <NavLink href="/orders">주문 내역</NavLink>
            </li>
            <li>
              {signedIn ? (
                <form action={logout}>
                  <button type="submit" className={styles.navButton}>
                    로그아웃
                  </button>
                </form>
              ) : (
                <NavLink href="/login">로그인</NavLink>
              )}
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
