# 프론트엔드 구조

이 문서는 commerce-fe의 경계, 데이터 모양, 목록 상태 기계를 설명한다. 백엔드와 맞출 내용은 [API 계약](../contract/openapi.yaml)과 [백엔드 가이드](../contract/BACKEND_GUIDE.md)에 있다.

## 역할 분담

- 프론트엔드(이 저장소)는 Next.js 앱, 개발용 목 서버(`mock-server/`), 계약 파일, 기획 문서, TLA+ 명세를 가진다.
- 백엔드는 `contract/openapi.yaml`을 구현한다. 목 서버와 같은 포트(8080)에서 뜨면 프론트엔드는 설정 변경 없이 붙는다.

## 요청 경로

```text
브라우저 ──▶ Next.js 서버 (RSC, Server Action, /bff/* Route Handler) ──▶ 백엔드 API (API_BASE_URL)
```

- 브라우저는 백엔드를 직접 부르지 않는다. 그래서 백엔드에 CORS 설정이 필요 없다.
- 화면은 Server Component가 그린다. 장바구니, 주문, 취소, 로그인 같은 변경은 Server Action이 처리한다. 모바일에서 다음 페이지를 받을 때만 브라우저가 `/bff/products`, `/bff/orders` Route Handler를 부른다.
- 결제는 토스페이먼츠 결제위젯이 맡는다. `/orders/{id}/payment`가 서버에서 `startPaymentCheckout`을 부르고, 클라이언트 컴포넌트(`src/features/payment/PaymentWidget.tsx`)가 `@tosspayments/tosspayments-sdk`로 위젯을 그린다. 토스는 결제창 뒤 `/orders/{id}/payment/success` Route Handler나 `/orders/{id}/payment/fail` 화면으로 돌려보내고, Route Handler가 백엔드 `confirmPayment`를 부른다. 브라우저가 이 앱 밖에서 받는 것은 토스 SDK 스크립트와 위젯 iframe뿐이다. 시크릿 키와 승인 API 호출은 백엔드에만 있다.
- `src/proxy.ts`는 `SESSION` 쿠키가 없는 `/cart`, `/checkout`, `/orders` 요청을 `/login?next=...`로 보낸다. `next`는 같은 사이트 경로만 받는다(`src/lib/safe-next.ts`).
- 로그인은 백엔드의 서버 세션이다. 백엔드가 주는 `SESSION`(httpOnly)과 `XSRF-TOKEN` 쿠키를 Next.js가 이 도메인에 백엔드 속성 그대로 저장하고(`src/lib/session.ts`), 백엔드를 부를 때마다 두 쿠키와 `X-XSRF-TOKEN` 헤더를 붙인다(`src/lib/api/client.ts`의 `credentials`). 상태를 바꾸는 요청은 Server Action에서만 보낸다. Next.js가 Server Action의 `Origin`을 검사하므로, CSRF 토큰을 헤더로 옮겨 붙여도 다른 사이트가 그 요청을 시킬 수 없다. 예외는 두 GET 라우트다. 소셜 로그인 콜백은 binding으로, 토스 successUrl은 토스가 인증한 결제만 승인된다는 점으로 막는다.
- 소셜 로그인만 브라우저가 백엔드 경로에 간다. `next.config.ts`의 rewrite가 `/oauth2/*`와 `/login/oauth2/*`를 백엔드로 프록시하므로 주소는 프론트엔드 도메인 그대로다. `/auth/oauth/{provider}`가 `next`를 쿠키에 넣고 흐름을 시작하고, `/auth/oauth/callback`이 1회용 코드로 로그인 세션을 만든다(`src/app/auth/oauth/`).
- 백엔드 응답은 `src/lib/api/`에서만 받는다. 타입은 `npm run gen:api`가 계약 파일에서 만든다. 화면 코드는 생성된 타입만 쓴다.
- 오류 응답은 `Problem`의 `code`로 분기한다. `detail` 문장은 사용자에게 그대로 보여 줄 수 있다.

## 홈 첫 화면: 기획전 배너와 큐레이션 줄

`/`는 상점의 첫 화면이면서 전체 상품 목록이다. 카테고리, 검색어, 정렬, 2페이지 이상 중 하나라도 걸리면 목록만 보여 주고, 아무 필터도 없을 때만 목록 위에 기획전 배너와 가로로 스크롤하는 줄 둘을 얹는다. 판단은 `src/features/home/curation.ts`의 `isFrontPage`가 한다.

- 데이터는 서버 컴포넌트가 `src/features/home/loadHomeFeature.ts`에서 기존 카탈로그 클라이언트(`src/lib/api/catalog.ts`)로 받는다. 계약을 바꾸지 않았고, 호출은 `GET /api/v1/products` 두 번(배너는 `category=outer&size=3`, 줄은 `size=60`)뿐이다.
- 두 호출은 `Promise.allSettled`로 서로 독립이다. 배너 호출이 실패하면 배너만, 줄 호출이 실패하면 줄만 사라지고 그 아래 목록은 그대로 동작한다.
- 줄의 내용은 `curation.ts`의 표가 정한다. "지금 할인 중"은 받아 온 최신 상품 중 `discountRate`가 있는 것이고, "새로 들어온 상품"은 앞쪽 그대로다. 줄에 상품이 4개 미만이면 그 줄은 나오지 않는다.
- 할인율은 백엔드가 준 값만 쓰고 프론트엔드가 다시 계산하지 않는다. 배너와 줄의 문구는 카탈로그에 없는 사실(기간 한정 세일, 판매량, 후기)을 말하지 않는다.
- 배너의 헤드라인이 이 화면의 `h1`이라 "본문 바로가기"가 본문 맨 앞에 떨어진다. 배너가 없으면 "전체 상품"이 다시 `h1`이 된다.
- 전체 목록은 `#all-products` 섹션이다. e2e는 이 id로 큐레이션 줄의 카드와 목록 카드를 구분한다.

## 목록 화면: 데스크톱은 페이지네이션, 모바일은 무한 스크롤

상품 목록과 주문 목록은 같은 `ResponsiveList` 구조를 쓴다.

- 서버는 URL의 `?page=N`(1부터 시작) 페이지를 렌더링한다. API에는 `N-1`을 보낸다. 0부터 시작하는 번호는 API 경계에서만 쓴다.
- 데스크톱(가로 `48em` 이상, 기본 글자 크기에서 768px)은 페이지 번호 링크를 보여 준다. 분기점을 `em`으로 두어 OS 글자 크기를 키우면 좁은 화면 배치가 더 오래 유지된다. 링크는 `<a href>`라서 JavaScript 없이도 동작하고 검색엔진이 따라간다.
- 모바일(가로 768px 미만)은 페이지 링크를 숨기고, 목록 끝의 감시 요소가 화면에 들어오면 다음 페이지를 `/bff/*`에서 받아 이어 붙인다. 키보드와 스크린 리더 사용자를 위해 같은 동작을 하는 "더 보기" 버튼도 둔다.
- 어느 쪽을 보여 줄지는 CSS 미디어 쿼리가 정한다. 렌더링 분기를 JavaScript 화면 폭 검사로 하지 않으므로 하이드레이션 불일치가 생기지 않는다. 숨겨진 감시 요소는 교차하지 않으므로 데스크톱에서는 추가 요청이 일어나지 않는다.

### 무한 스크롤 상태 기계

이 상태 기계는 [spec/tla/InfiniteFeed.tla](../spec/tla/InfiniteFeed.tla)와 같은 모양이다. 코드에서는 리듀서 하나로 구현한다. 불리언 플래그를 여러 개 두지 않는다.

| 상태 | 뜻 |
| --- | --- |
| `idle` | 다음 페이지가 있고 요청 중이 아니다 |
| `loading` | 다음 페이지 요청이 하나 진행 중이다 |
| `error` | 마지막 요청이 실패했다. 재시도할 수 있다 |
| `exhausted` | 마지막 페이지까지 받았다 |

| 이벤트 | 허용 상태 | 결과 |
| --- | --- | --- |
| `LOAD_MORE` | `idle` | `loading`. 다른 상태에서는 무시한다 |
| `LOADED { generation, page, items, totalPages }` | `loading` | 중복 id를 빼고 이어 붙인다. 마지막 페이지면 `exhausted`, 아니면 `idle` |
| `FAILED { generation }` | `loading` | `error` |
| `RETRY` | `error` | `loading` |
| `RESET { query, firstPage }` | 모든 상태 | `generation`을 1 올리고 첫 페이지로 다시 시작한다 |

`LOADED`는 알림 문장에 쓸 `totalElements`도 함께 싣는다. 상태 전이에는 영향이 없다.

`generation`이 현재 값과 다른 `LOADED`와 `FAILED`는 버린다. 검색어나 정렬을 바꾼 뒤 늦게 도착한 옛 응답이 새 목록에 섞이지 않는다.

지켜야 할 불변식은 다음과 같다. TLC가 명세에서, 단위 테스트가 리듀서에서 같은 조건을 검사한다.

1. 동시에 진행 중인 요청은 최대 하나다.
2. 목록에 같은 id가 두 번 나오지 않는다.
3. 받은 페이지 번호는 시작 페이지부터 빈틈없이 이어진다.
4. `exhausted`는 마지막 페이지를 받았을 때만 된다.

리듀서는 `src/features/feed/feedReducer.ts`에 있다. 상태가 `loading`이 되면 `ResponsiveList`의 effect가 다음 페이지 요청을 하나 보낸다. 세대가 바뀌거나 화면을 떠나면 `AbortController`로 그 요청을 취소한다. 단위 테스트(`feedReducer.test.ts`)는 무작위 이벤트 2,000묶음을 돌리면서 매 단계 위 네 조건을 확인한다.

### 상세에서 뒤로 가기

상품 상세로 갔다가 뒤로 오면 떠난 자리로 돌아온다. 모바일은 그때까지 불러온 상품도 그대로 돌아온다.

- 스크롤 복원은 브라우저에 맡기지 않는다. `ScrollMemory`가 `history.scrollRestoration = "manual"`로 두고 직접 한다. 브라우저는 페이지를 떠나는 순간의 위치를 그 순간의 화면 기준으로 기록한다. 떠나는 페이지 자리에 이동 뼈대를 그리던 때는 위치가 뼈대 높이로 잘려, 개발 서버나 느린 연결에서 뒤로 가면 맨 위 근처로 갔다. 이동 뼈대는 이제 없지만, 떠날 때 위치를 직접 잡아 두는 편이 화면 상태와 상관없이 확실하다.
- `ScrollMemory`는 누르는 순간, 뒤로·앞으로 가기 직전, `pagehide`에 지금 URL의 `scrollY`를 `sessionStorage`의 `scroll:<url>`에 저장한다. 뒤로·앞으로 가기로 그 URL이 다시 그려지면 그 값으로 스크롤한다. 새로고침과 다른 사이트(토스 결제창)에서 돌아온 경우도 같다.
- 위치를 복원한 뒤 위쪽 무언가가 커지면 브라우저의 스크롤 앵커링이 보이던 내용을 붙잡느라 위치를 그만큼 옮기고, 그 값이 다음에 저장되어 다녀올 때마다 쌓인다. 홈 큐레이션 줄의 이전·다음 버튼(`ShelfControls`)이 마운트 뒤에 나타나 데스크톱에서 23px씩 내려갔다. 그래서 그 버튼은 처음부터 `visibility: hidden`으로 자리를 차지한다. 클라이언트에서 늦게 나타나는 것은 목록 위에 두지 않거나 자리를 미리 잡아 둔다.
- 헤더도 떠날 때 모습대로 돌아온다. 위치를 저장할 때 헤더가 숨어 있었으면 `:hidden`을 붙여 저장하고(`1800:hidden`), 복원하는 동안 `html[data-scroll-restoring]`이 헤더의 0.32초 전환을 끈다. 숨어 있었으면 값이 `hidden`이라 점프한 그 프레임부터 헤더를 숨긴다. Chrome의 scroll-state 쿼리는 위치가 바뀐 다음 프레임에 답하므로, 이게 없으면 한 프레임 보였다가 사라진다. 두 프레임 뒤 속성을 떼면 원래 규칙(Chrome은 쿼리, Safari는 `HidingHeader`)이 이어받는다.
- 모바일 목록은 페이지 어디를 누르든 리듀서 상태와 `scrollY`를 `feed:<listKey>`에 저장한다. 목록 안만 볼 때는 큐레이션 줄이나 배너로 떠나면 예전 방문의 값이 남았다.
- `popstate`를 캡처 단계에서 듣고 돌아온 URL을 기억한다. React는 popstate 안의 라우터 갱신을 동기로 그리므로 라우터보다 먼저 들어야 한다.
- 목록이 마운트될 때 돌아온 URL이 지금 URL과 같으면 저장한 상태로 리듀서를 시작하고 그 위치로 스크롤한다. 링크를 눌러 새로 온 경우에는 첫 페이지부터 시작한다.
- 상세의 이동 경로 링크("홈", 카테고리)는 바로 전 페이지가 그 목록이면 뒤로 가기로 동작한다(`ReturnLink`).
- 뒤로·앞으로 가기는 페이지를 새 `<img>`로 다시 그린다. `srcset`이 있으면 브라우저는 캐시에 있는 사진도 후보를 다시 고른 뒤 쓰고, Safari는 그동안 한두 프레임 회색 바탕을 그린다. 그래서 `ProductImage`는 사진이 실제로 받은 파일(`currentSrc`)을 기억해 두었다가, 뒤로·앞으로 가기 직후 1초 동안(`ScrollMemory`의 `isTraversing()`) 그 파일 하나를 `srcset` 없는 `src`로 넣는다. 문서가 이미 받은 `src`는 HTML 명세의 list of available images로 즉시 완료되므로 첫 프레임에 그려진다. 디코딩도 그 동안만 `sync`다. 처음 방문과 화면에 나온 적 없는 사진은 `srcset`과 async 그대로다. popstate 리스너는 모듈을 불러올 때 등록해서 라우터의 리스너보다 먼저 돈다. 컴포넌트의 effect에서 등록하면 라우터가 먼저 페이지를 그린다. Safari에서만 보였던 사례라 [safari.md](safari.md)에 경위를 적었다.
- E2E 테스트 `mobile: back from a product detail restores loaded items and scroll position`, `desktop: back after a slow move to a detail returns to the spot left`, `mobile: back after a slow move to a detail returns to the spot left`가 이 동작을 확인한다.

## 주문과 멱등성

- 주문 폼은 처음 제출할 때 UUID 하나를 만들고, 폼이 마운트되어 있는 동안 모든 재시도에 같은 값을 `Idempotency-Key`로 보낸다. 사용자가 두 번 누르거나 네트워크 오류 뒤 다시 보내도 같은 키를 쓰므로 주문은 하나만 생긴다.
- 결제 승인의 `Idempotency-Key`는 토스가 준 `paymentKey`에서 만든 UUID v5다(`src/features/payment/toss-return.ts`). 상태를 저장하지 않는 Route Handler라도 결제 완료 주소를 새로 고치면 같은 키가 나가므로 두 번 결제되지 않는다. 승인 요청이 서버 오류나 409 `CONFLICT`(다른 요청이 같은 주문을 처리 중)로 끝나면 실패 화면이 같은 주소를 다시 여는 링크를 준다.
- 한 사용자는 결제하지 않은 주문을 다섯 건까지만 둘 수 있다. 결제하지 않은 주문도 재고를 잡아서다. 넘으면 `createOrder`가 409 `CONFLICT`를 주고 주문서는 `Problem.detail`을 보여 준다.
- 장바구니 수량은 `PUT /cart/items/{id}`로 "지정"한다. 더하기 요청이 아니라서 재시도해도 결과가 같다. 수량 버튼은 `CartItem.maxQuantity`에서 멈추고, 409 `OUT_OF_STOCK`이 오면 장바구니를 다시 읽어 새 상한을 그린다. 무료 배송 기준 금액도 `Cart.freeShippingThreshold`에서 읽는다. 금액과 상한은 프론트엔드 상수로 두지 않는다.
- 주문 화면의 버튼은 `Order.allowedActions`만 보고 그린다. 상태값으로 버튼을 다시 계산하지 않는다. 상태 전이 규칙은 백엔드 한 곳에만 있다.
- 주문, 재고, 결제 규칙은 [spec/tla/Checkout.tla](../spec/tla/Checkout.tla)로 검증한다.

## 디렉터리

```text
contract/        API 계약(openapi.yaml)과 백엔드 가이드. commerce-contract 저장소의 submodule
docs/            구조 문서, 결정 기록, 기획 문서(docs/planning)
spec/tla/        TLA+ 명세와 TLC 설정
mock-server/     계약을 따르는 개발용 메모리 서버 (Node, 의존성 없음)
src/app/         Next.js App Router 화면
src/lib/api/     백엔드 호출, 생성된 타입, 오류 변환
src/features/    화면별 컴포넌트와 상태(home은 첫 화면의 배너와 큐레이션 줄)
src/components/  여러 화면이 함께 쓰는 컴포넌트(헤더, 폼 필드, 토스트, 라이브 영역)
e2e/             Playwright 테스트와 axe 접근성 검사
scripts/         dev:all 실행 스크립트와 명세 검사 스크립트
```
