# E2E 테스트 목록

이 파일은 기획 문서가 인용할 Playwright 테스트 제목을 모은 것이다. 제목은 `npx playwright test --list`가 출력하는 이름과 같다. 테스트를 하나만 실행하려면 `npx playwright test -g "<제목>"`을 쓴다.

- 실행: `npm run test:e2e`. `API_BASE_URL`이 없으면 목 서버(포트 8090)를 띄우고, 있으면 그 백엔드를 쓴다.
- 앱은 프로덕션 빌드(`next build` 후 `next start -p 3100`)로 띄운다.
- 테스트마다 새 사용자를 가입시키므로 장바구니와 주문 내역을 서로 공유하지 않는다.
- 총 134개다. 스크린숏 25개(`UPDATE_SCREENSHOTS=1`일 때 5개, `UX_SHOTS=before` 또는 `UX_SHOTS=after`일 때 20개)는 환경 변수가 있을 때만 돌고, 나머지 109개가 기본 실행이다. 접근성 테스트는 화면 14개를 390x844와 1280x800, 라이트와 다크에서 각각 검사하고, 320x256에서 가로로 넘치지 않는지도 본다.

## 상품 목록: 데스크톱 페이지네이션과 모바일 무한 스크롤

`e2e/product-list.spec.ts`

- `desktop: page 2 link changes the URL and the products`
- `desktop: an unknown category and a page past the end show an empty list`
- `mobile: scrolling loads pages 2 and 3 without duplicate product ids`
- `mobile: 더 보기 button loads the next page`
- `mobile: end-of-list message appears after the last page`
- `mobile: a failed page load shows an alert and 다시 시도 recovers`
- `mobile: back from a product detail restores loaded items and scroll position`

## 로그인과 회원가입

`e2e/auth.spec.ts`

- `auth: logged-out add to cart goes to login and comes back to the product`
- `auth: wrong password shows the error and keeps the email`
- `auth: signup from a protected page signs in and returns there`

## 소셜 로그인 (Google, Apple, 네이버)

`e2e/oauth.spec.ts`

목 서버의 가짜 동의 화면을 쓰는 테스트다. `API_BASE_URL`을 주면 건너뛴다.

- `oauth: google signs in through the consent page and returns to next`
- `oauth: apple signs in through the consent page and returns to next`
- `oauth: naver signs in through the consent page and returns to next`
- `oauth: apple returns with a form POST that the proxy passes to the backend`
- `oauth: the signup page starts the same flow and returns to next`
- `oauth: cancelling on the consent page says the login was cancelled`
- `oauth: an email registered with a password shows EMAIL_TAKEN`
- `oauth: a reused one-time code fails with OAUTH_FAILED`
- `oauth: a code started in another browser is rejected (login CSRF)`
- `oauth: a next that leaves the site falls back to /`

실제 백엔드에서도 도는 호환성 테스트다.

- `oauth: the proxy sends the frontend origin to the backend for redirect_uri and passes Set-Cookie`
- `oauth: the proxy passes a form POST callback and returns the backend's redirect to /auth/oauth/callback unfollowed`
- `oauth: the token exchange refuses an unknown code with 400 OAUTH_CODE_INVALID`
- `oauth: an unknown provider answers 404`

## 장바구니 담기 알림

`e2e/toast.spec.ts`

`page.clock`으로 시간을 앞당겨 토스트 타이머를 기다리지 않는다.

- `toast: the add-to-cart toast closes on its own and the inline cart status stays on desktop`
- `toast: the add-to-cart toast closes on its own and the inline cart status stays on mobile`
- `toast: the pointer over the toast keeps it open until the pointer leaves`
- `toast: keyboard focus in the toast keeps it open, and closing returns focus to the button`

## 장바구니, 주문, 결제, 취소, 재고

`e2e/checkout.spec.ts`

- `checkout: add to cart, place order, pay shows PAID, cancel shows CANCELLED`
- `checkout: double submit creates exactly one order`
- `checkout: keyboard-only path from cart to a placed order`
- `cart: the free-shipping hint uses Cart.freeShippingThreshold`
- `cart: the + button stops at maxQuantity when stock is below maxPerOrder`
- `cart: stock taken after the cart loaded shows OUT_OF_STOCK and the new limit`
- `checkout: ordering more than the remaining stock shows the OUT_OF_STOCK message`

## 접근성 (axe와 키보드)

`e2e/a11y.spec.ts`

axe 검사 제목은 `a11y: <화면> has no axe violations at <크기> in <색 구성>` 형식이다. 크기는 `390x844`, `1280x800`이고 색 구성은 `light`, `dark`이다. 화면은 다음 14개다.

- 상품 목록
- 검색 결과 없음
- 상품 상세
- 장바구니
- 주문서
- 주문서 입력 오류
- 주문 상세
- 주문 취소 확인
- 주문 내역
- 로그인
- 회원가입
- 소셜 로그인 오류 (`/login?error=EMAIL_TAKEN`)
- 없는 페이지
- 없는 상품

예: `a11y: 주문 상세 has no axe violations at 390x844 in dark`

320 CSS px 리플로 검사 제목은 `a11y: <화면> reflows at 320 CSS px without sideways scrolling` 형식이고 화면은 위와 같은 14개다.

키보드 테스트:

- `a11y: skip link moves focus to the main heading`
- `a11y: keyboard focus is visible on links, buttons and inputs`

## 헤더

`e2e/ux.spec.ts`

- `ux: the site header hides while scrolling down and returns on scrolling up`
- `ux: the site header stays in view while it holds keyboard focus`

## 스크린숏 (UPDATE_SCREENSHOTS=1일 때만 실행)

`e2e/screenshots.spec.ts`

- `screenshot: product list on mobile`
- `screenshot: login on mobile in dark mode`
- `screenshot: product list on desktop`
- `screenshot: login on desktop in light mode`
- `screenshot: order detail`

## UX 감사 전후 스크린숏 (UX_SHOTS=before 또는 UX_SHOTS=after일 때만 실행)

`e2e/ux-screenshots.spec.ts`. `docs/screenshots/ux/<화면>-<mobile|desktop>-<before|after>.png`에 저장한다. 제목은 `ux shot: <화면> on <mobile|desktop>` 형식이고 화면은 `product-list`, `product-detail`, `product-detail-added`, `cart`, `checkout`, `orders`, `order-detail`, `login`, `signup`, `not-found`이다.
