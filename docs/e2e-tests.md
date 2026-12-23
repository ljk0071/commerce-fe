# E2E 테스트 목록

이 파일은 기획 문서가 인용할 Playwright 테스트 제목을 모은 것이다. 제목은 `npx playwright test --list`가 출력하는 이름과 같다. 테스트를 하나만 실행하려면 `npx playwright test -g "<제목>"`을 쓴다.

- 실행: `npm run test:e2e`. `API_BASE_URL`이 없으면 목 서버(포트 8090)를 띄우고, 있으면 그 백엔드를 쓴다.
- 앱은 프로덕션 빌드(`next build` 후 `next start -p 3100`)로 띄운다.
- 가입과 비밀번호 재설정 메일은 `MAIL_URL`의 `GET /view/latest.txt?query=to:<이메일>`로 읽는다. 목 서버는 이 주소를 직접 주고, `API_BASE_URL`을 주면 백엔드 compose의 Mailpit(`http://localhost:8025`)에서 읽는다.
- 테스트마다 새 사용자를 가입시키므로 장바구니와 주문 내역을 서로 공유하지 않는다.
- 총 984개다. chromium(Desktop Chrome), firefox(Desktop Firefox), webkit(iPhone 13) 프로젝트가 같은 328개를 하나씩 돈다. 스크린숏 70개(`UPDATE_SCREENSHOTS=1`일 때 7개, `UX_SHOTS=before` 또는 `UX_SHOTS=after`일 때 20개, `DESIGN_SHOTS=before` 또는 `DESIGN_SHOTS=after`일 때 43개)는 환경 변수가 있을 때만 돌고, 실제 백엔드에서만 도는 2개는 목 서버에서 건너뛴다. 기본 실행은 브라우저마다 256개다. 접근성 테스트는 화면 23개를 390x844와 1280x800, 라이트와 다크에서 각각 검사하고, 320x256에서 가로로 넘치지 않는지도 본다.

## 상품 목록: 데스크톱 페이지네이션과 모바일 무한 스크롤

`e2e/product-list.spec.ts`

- `desktop: page 2 link changes the URL and the products`
- `desktop: 처음, 끝 and the page field move between pages and keep the sort`
- `desktop: an unknown category and a page past the end show an empty list`
- `mobile: scrolling loads pages 2 and 3 without duplicate product ids`
- `mobile: 더 보기 button loads the next page`
- `mobile: end-of-list message appears after the last page`
- `mobile: a failed page load shows an alert and 다시 시도 recovers`
- `mobile: back from a product detail restores loaded items and scroll position`
- `desktop: back after a slow move to a detail returns to the spot left`
- `mobile: back after a slow move to a detail returns to the spot left`
- `desktop: going to a detail and back again and again leaves the list where it was`
- `mobile: going to a detail and back again and again leaves the list where it was`
- `desktop: back puts the header as it was when the list was left, from the first frame`
- `mobile: back puts the header as it was when the list was left, from the first frame`
- `desktop: photos redrawn by back decode with the first frame, so they do not blink`
- `mobile: photos redrawn by back decode with the first frame, so they do not blink`
- `mobile: the 홈 crumb on a detail opened from the list returns to where the list was`
- `mobile: leaving from a shelf after a list visit saves the new spot, not the old one`
- `mobile: the 홈 crumb on a detail opened directly opens the list from the top`

## 홈 첫 화면: 기획전 배너와 큐레이션 줄

`e2e/home.spec.ts`

- `home: the front page leads with the banner and the curated rows`
- `home: 지금 할인 중 holds only discounted products`
- `home: the banner opens the category it names`
- `home: 전체 상품 보기 jumps to the full list`
- `home: a filtered list shows the list alone`
- `home: moving focus along a curated row scrolls it sideways`
- `home: the row's next and previous buttons scroll it and disable at the ends`

## 다른 페이지로 기다리기

`e2e/navigation-feedback.spec.ts`

- `nav: a slow move to another page keeps the page being left, dimmed, with no skeleton in its place`

## iOS 뒤로가기 제스처

`e2e/swipe-back.spec.ts`

- `iphone: 상품 목록에서 상세로 들어간 뒤 오른쪽으로 밀면 목록으로 돌아온다`
- `iphone: 가로로 스크롤하는 큐레이션 줄에서는 제스처가 끼어들지 않는다`
- `iphone: 제스처가 켜진 화면에서도 하단 구매 바의 왼쪽 끝 탭이 눌린다`

## 로그인과 회원가입

`e2e/auth.spec.ts`

- `auth: logged-out add to cart goes to login and comes back to the product`
- `auth: wrong password shows the error and keeps the email`
- `auth: signup from a protected page goes on from the mailed link, signs in and returns there`
- `auth: a waiting add to cart happens when the signup it started finishes from the mailed link`
- `auth: a forgotten password is changed from the mailed link, which ends the login in every browser`
- `auth: the forms that set a password name the account right before it, so a password manager saves it under the email`
- `auth: a login without a password shows the field's own message, not the browser's bubble, and moves there`
- `auth: asking to reset the password of an unknown email answers the same, and only the mail says so`

## 소셜 로그인 (Google, Apple, 네이버)

`e2e/oauth.spec.ts`

목 서버의 가짜 동의 화면을 쓰는 테스트다. `API_BASE_URL`을 주면 건너뛴다.

- `oauth: google signs in through the consent page and returns to next`
- `oauth: naver signs in through the consent page and returns to next`
- `oauth: apple returns with a form POST that the proxy passes to the backend`
- `oauth: logged out, a social login pressed the moment the dialog opens leaves for the provider`
- `oauth: with a session the backend ended, a social login pressed the moment the dialog opens leaves for the provider`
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

- `checkout: add to cart, place order, cancel shows CANCELLED`
- `checkout: double submit creates exactly one order`
- `checkout: keyboard-only path from cart to a placed order`
- `checkout: 주소 검색 fills the postal code and address from Kakao's result` (카카오 스크립트는 가짜로 바꿔 끼운다)
- `checkout: a blocked 주소 검색 says so and leaves the fields to type in`
- `cart: the free-shipping hint uses Cart.freeShippingThreshold`
- `cart: the + button stops at maxQuantity when stock is below maxPerOrder`
- `cart: stock taken after the cart loaded shows OUT_OF_STOCK and the new limit`
- `cart: ticked lines are removed together by 선택 삭제`
- `cart: a line removed with 삭제 fades out, then leaves`
- `checkout: ordering more than the remaining stock shows the OUT_OF_STOCK message`

## 주문 내역

`e2e/orders.spec.ts`

- `orders: the status chip stays in the same place on every row, whatever the amount`
- `orders: the browser writes the order time as the server did, so the page is not drawn again`

## 토스페이먼츠 결제

`e2e/payment.spec.ts`

목 서버로 돌 때와 실제 백엔드로 돌 때 토스 쪽이 다르다.

- 목 서버: `e2e/toss.ts`의 `fakeToss`가 토스 SDK 스크립트(`https://js.tosspayments.com/v2/standard`)를 가짜로 바꾼다. 가짜는 위젯마다 iframe 하나를 그리고, 결제 버튼을 누르면 토스 결제창처럼 `successUrl`이나 `failUrl`로 이동한다. PC에서 창을 닫는 경우(`close`)는 이동하지 않고 `USER_CANCEL`로 거절한다. 목 서버는 `MOCK_TOSS=fake`로 떠서 네트워크 없이 승인하고, `fail_`로 시작하는 결제 키는 거절, `refund_fail_`로 시작하는 결제의 환불은 거절한다.
- 실제 백엔드(`API_BASE_URL`): 진짜 SDK와 위젯이 백엔드의 테스트 클라이언트 키로 뜨고, `answerTossTestWindow`가 토스 테스트 결제창(위젯 기본값인 퀵계좌이체 데모)을 끝까지 누른다. 데모가 미리 넣어 둔 테스트 휴대폰 번호로 다음, 화면에 적힌 테스트 비밀번호 000000, 결제하기, 000000 순서다. 토스 테스트 환경이 승인하고 돈은 나가지 않는다. 백엔드는 토스 테스트 API로 승인하고, 주문을 취소하면 환불도 토스 테스트 API로 한다.
- 실제 토스에서 거절을 만들 때는 `alterSuccessUrl`로 결제창이 돌아오는 `successUrl`의 값을 바꾼다. 토스가 발급하지 않은 결제 키면 토스 승인 API가 거절하고, 금액을 바꾸면 백엔드가 토스를 부르기 전에 `PAYMENT_AMOUNT_MISMATCH`로 막는다.
- PC에서 토스 결제창은 iframe이라, 닫으면 페이지를 떠나지 않고 `USER_CANCEL`로 끝난다. 가짜는 리다이렉트 방식(모바일)처럼 `failUrl`로 간다. 결제창 닫기 테스트는 모드별로 그 동작을 확인한다.
- 토스 테스트 환경이 환불을 거절하게 만들 방법은 없어서, 환불 실패 테스트는 목 서버에서만 돈다.

- `payment: paying through the Toss widget shows PAID with the payment summary`
- `payment: closing the Toss window is a cancel, not an error, and the order can still be paid`
- `payment: a Toss rejection at confirm shows the Toss message and keeps the order payable`
- `payment: a tampered amount in the successUrl is refused with PAYMENT_AMOUNT_MISMATCH and the order stays PENDING_PAYMENT`
- `payment: loading the successUrl again replays the confirm with the same Idempotency-Key and charges once`
- `payment: the pay button waits for the widgets, and a failed SDK load offers a reload`
- `payment: an order that is no longer payable shows ORDER_NOT_PAYABLE instead of the widget`

## 투어 (사람이 보는 전체 흐름)

`e2e/tour.spec.ts`. `npm run tour`는 실제 백엔드(기본 `http://localhost:8080`)와 토스 테스트 결제창으로 자막을 띄우며 천천히 돈다. 백엔드가 응답하지 않으면 `scripts/need-backend.mjs`가 띄우는 방법을 알려 주고 멈춘다. `npm run tour:mock`은 목 서버로 돈다. `npm run tour:all`은 투어, 실패와 예외 흐름, 결제를 한 번에 하나씩 이어서 돌고, `npm run tour:all:mock`은 같은 것을 목 서버로 돈다.

- `tour: every feature from browsing to a refunded order, as one shopper`

## 변경 직후의 화면 갱신

`e2e/refresh-after-action.spec.ts`. 목록이나 헤더에서 페이지를 열자마자(프리페치가 끝나기 전) 주문을 취소하거나 수량을 바꾸면, Next.js 16.5가 액션이 돌려준 새 화면을 버려 옛 상태가 남았다. 백엔드는 바뀌었다. `useRefreshingActionState`가 액션 뒤에 `router.refresh()`로 화면을 다시 받는다. 고치기 전에는 네 번에 한 번꼴로 실패했다.

- `refresh: an order opened from the list at once shows it cancelled after the cancel`
- `refresh: a cart opened from the header at once shows the new quantity`

## 기다리는 동안의 표시

`e2e/busy-feedback.spec.ts`. 서버가 끝내는 데 시간이 걸리는 변경은 누른 자리에 스피너를 띄운다. 테스트는 Server Action 요청을 붙잡아 두고 스피너를 확인한 뒤 놓아 준다. 주문 취소는 확인 창이 바로 닫히므로 스피너를 바깥의 주문 취소 버튼에 띄운다.

- `busy: 주문 취소 shows a spinner until the refund is done`
- `busy: a cart quantity change shows a spinner on the number`
- `busy: 로그아웃 shows a spinner until the session ends`

## 실패와 예외 흐름

`e2e/edge-cases.spec.ts`. `npm run tour:edge`는 이 파일과 `e2e/payment.spec.ts`를 실제 백엔드와 토스 테스트 결제창으로, 자막과 함께 하나씩 돈다.

- `edge: the browser stops a malformed email, a short password and an empty name, and no account is made`
- `edge: a name of only spaces sent past the browser check is refused by the backend, next to the field`
- `edge: signing up with an email already registered looks the same on screen, and only its mailbox is told`
- `edge: an email registered from an earlier mail while the form was open says so`
- `edge: a mailed link that was used or never existed says so and leads to a new mail`
- `edge: asking for a fourth mail in a row says to wait and keeps the email`
- `edge: a visitor whose shared IP used up its mails passes a human check and gets the mail`
- `edge: a visitor whose shared IP failed many logins passes a human check and logs in`
- `edge: a session the backend dropped sends the next page to login, and the login returns there`
- `edge: a login whose next points off the site lands on the front page`
- `edge: a sold-out product says so and offers no add`
- `edge: an unknown product and a malformed product id both show the not-found page`
- `edge: a search that matches nothing says so and leads back to every product`
- `edge: an empty cart cannot be ordered`
- `edge: the browser stops a phone and a postal code in the wrong shape, and no order is made`
- `edge: an address the backend refuses comes back as field errors, and no order is made`
- `edge: another shopper's order, an unknown order and a malformed id all show the not-found page`
- `edge: cancelling an order that another tab already cancelled ends cancelled, without an error`
- `edge: a refused payment keeps the order payable, and paying again succeeds`
- `edge: a paid order's payment page says it cannot be paid again`
- `edge: a refund that Toss refuses leaves the order paid and says why` (목 서버에서만)

## 접근성 (axe와 키보드)

`e2e/a11y.spec.ts`

axe 검사 제목은 `a11y: <화면> has no axe violations at <크기> in <색 구성>` 형식이다. 크기는 `390x844`, `1280x800`이고 색 구성은 `light`, `dark`이다. 화면은 다음 23개다. 결제 화면에서는 토스 위젯 iframe(`#payment-methods iframe`, `#payment-agreement iframe`)만 검사에서 뺀다. 이 앱이 고칠 수 없는 제3자 콘텐츠이기 때문이다.

- 상품 목록
- 검색 결과 없음
- 상품 상세
- 장바구니
- 주문서
- 주문서 입력 오류
- 주문 상세
- 주문 취소 확인
- 결제 완료 주문 상세 (목 서버에서만)
- 결제 (가짜 토스 위젯)
- 결제 화면 불러오기 실패
- 결제할 수 없는 주문
- 결제 취소 결과
- 결제 실패 결과
- 주문 내역
- 로그인
- 회원가입
- 회원가입: 메일의 링크
- 비밀번호 재설정: 메일을 보낸 뒤
- 비밀번호 재설정: 끝난 링크
- 소셜 로그인 오류 (`/login?error=EMAIL_TAKEN`)
- 없는 페이지
- 없는 상품

예: `a11y: 주문 상세 has no axe violations at 390x844 in dark`

320 CSS px 리플로 검사 제목은 `a11y: <화면> reflows at 320 CSS px without sideways scrolling` 형식이고 화면은 위와 같은 23개다.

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
- `screenshot: payment on mobile in dark mode` (실제 토스 위젯)
- `screenshot: product list on desktop`
- `screenshot: payment on desktop in light mode` (실제 토스 위젯)
- `screenshot: login on desktop in light mode`
- `screenshot: order detail`

## UX 감사 전후 스크린숏 (UX_SHOTS=before 또는 UX_SHOTS=after일 때만 실행)

`e2e/ux-screenshots.spec.ts`. `docs/screenshots/ux/<화면>-<mobile|desktop>-<before|after>.png`에 저장한다. 제목은 `ux shot: <화면> on <mobile|desktop>` 형식이고 화면은 `product-list`, `product-detail`, `product-detail-added`, `cart`, `checkout`, `orders`, `order-detail`, `login`, `signup`, `not-found`이다.

## 디자인 전후 스크린숏 (DESIGN_SHOTS=before 또는 DESIGN_SHOTS=after일 때만 실행)

`e2e/design-screenshots.spec.ts`. `docs/screenshots/<DESIGN_SHOTS_DIR>/<before|after>-<화면>-<device>.png`에 저장한다. 제목은 `design shot: <화면> on <device>` 형식이다. device는 `mobile-dark`와 `desktop-light`이고, 홈(`product-list`)만 `mobile-light`와 `desktop-dark`에서도 찍어 배너를 두 배치 두 테마에서 모두 남긴다.
