import { IntentLink as Link } from "@/components/IntentLink";
import { logout } from "@/features/auth/actions";
import { listCategories } from "@/lib/api/catalog";
import { safeLoginHref } from "@/lib/safe-next";
import { MOTTO } from "@/lib/brand";
import { getSessionToken } from "@/lib/session";
import { HeaderCategories } from "./HeaderCategories";
import { HeaderSearch } from "./HeaderSearch";
import { HidingHeader } from "./HidingHeader";
import { NavLink } from "./NavLink";
import styles from "./SiteHeader.module.css";

export async function SiteHeader() {
  const [token, categories] = await Promise.all([
    getSessionToken(),
    // A page such as 로그인 does not need the catalog, so an unreachable backend costs the menu, not the page.
    listCategories().catch(() => []),
  ]);
  return (
    <HidingHeader className={styles.header} hiddenClassName={styles.hidden}>
      <div className={styles.top}>
        <Link href="/" className={styles.wordmark}>
          <span translate="no" className={styles.name}>
            첫마디
            {/* Read in the footer and the page description; here it only dresses the name, so the link stays "첫마디 홈". */}
            <span aria-hidden="true" className={styles.tagline}>
              {MOTTO}
            </span>
          </span>
          <span className="visually-hidden"> 홈</span>
        </Link>
        <HeaderSearch />
        <nav aria-label="주 메뉴" className={styles.util}>
          <ul role="list">
            <li>
              {/* Logged out, these open the login dialog over this page, and go on to the page after login. */}
              <NavLink href={token ? "/cart" : safeLoginHref("/cart")}>장바구니</NavLink>
            </li>
            <li>
              <NavLink href={token ? "/orders" : safeLoginHref("/orders")}>주문 내역</NavLink>
            </li>
            <li>
              {token ? (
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
      <HeaderCategories categories={categories} />
    </HidingHeader>
  );
}
