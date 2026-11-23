# E2E 테스트 목록

이 파일은 기획 문서가 인용할 Playwright 테스트 제목을 모은 것이다. 제목은 `npx playwright test --list`가 출력하는 이름과 같다. 테스트를 하나만 실행하려면 `npx playwright test -g "<제목>"`을 쓴다.

- 실행: `npm run test:e2e`. `API_BASE_URL`이 없으면 목 서버(포트 8090)를 띄우고, 있으면 그 백엔드를 쓴다.
- 앱은 프로덕션 빌드(`next build` 후 `next start -p 3100`)로 띄운다.
- 테스트마다 새 사용자를 가입시키므로 장바구니와 주문 내역을 서로 공유하지 않는다.
- 총 74개다. 접근성 테스트는 화면 13개를 390x844와 1280x800, 라이트와 다크에서 각각 검사한다.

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

axe 검사 제목은 `a11y: <화면> has no axe violations at <크기> in <색 구성>` 형식이다. 크기는 `390x844`, `1280x800`이고 색 구성은 `light`, `dark`이다. 화면은 다음 13개다.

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
- 없는 페이지
- 없는 상품

예: `a11y: 주문 상세 has no axe violations at 390x844 in dark`

키보드 테스트:

- `a11y: skip link moves focus to the main heading`
- `a11y: keyboard focus is visible on links, buttons and inputs`

## 스크린숏 (UPDATE_SCREENSHOTS=1일 때만 실행)

`e2e/screenshots.spec.ts`

- `screenshot: product list on mobile`
- `screenshot: product list on desktop`
- `screenshot: order detail`
