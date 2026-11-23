# modern-web-guidance 적용 기록

modern-web-guidance 1.0.2의 가이드 중 이 앱에 실제로 적용한 것만 적는다. 한 줄에 가이드 하나다. 읽었지만 적용하지 않은 가이드는 적지 않는다.

| 가이드 | 적용한 파일 | 바뀐 규칙 |
| --- | --- | --- |
| accessibility/accessibility | `src/app/layout.tsx`, `src/components/PageHeading.tsx`, `src/components/LiveRegion.tsx`, `src/features/cart/CartLine.tsx` | 건너뛰기 링크가 `<h1 id="content" tabindex="-1">`로 가고, 페이지마다 polite 라이브 영역은 하나만 두고, `nav` 이름에서 "내비게이션"을 빼고(주 메뉴, 페이지, 카테고리, 정렬, 이동 경로), 스타일을 바꾼 `ul`에 `role="list"`를 달고, 반복되는 "삭제" 버튼 이름에 상품명을 숨김 텍스트로 붙였다. |
| accessibility/accessible-error-announcement | `src/components/form/useUserInvalidAria.ts`, `src/components/form/TextField.tsx` | 입력란은 `aria-invalid="false"`로 시작하고, `:user-invalid`가 되면 `aria-invalid`와 `aria-describedby`의 오류 id를 함께 바꾸고, blur 뒤 500 ms에 "라벨: 오류"를 하나뿐인 polite 영역으로 읽는다. |
| accessibility/respect-os-text-scale | `src/app/layout.tsx`, `src/app/globals.css`, `src/features/feed/ResponsiveList.module.css` | `<meta name="text-scale" content="scale">`를 넣고, `html` 글자 크기를 정하지 않고, 데스크톱 분기점을 `768px` 대신 `48em`으로 썼다. |
| forms/forms | `src/features/products/ProductFilters.tsx`, `src/app/globals.css` | 검색은 `<search>` 안의 GET 폼과 라벨, 제출 버튼으로 만들고, 정렬은 선택 즉시 제출하는 `select` 대신 링크로 바꾸고, 입력란 글자 크기를 `max(1rem, 1em)`으로 두었다. |
| forms/autofill-address-form | `src/features/checkout/CheckoutForm.tsx` | 받는 분은 `shipping name` 한 칸, 연락처는 `type="tel"`과 `shipping tel`, 주소는 `shipping address-line1`과 `shipping address-line2`, 우편번호는 `type="text" inputmode="numeric"`과 `shipping postal-code`를 쓴다. |
| forms/autofill-sign-in-form | `src/features/auth/LoginForm.tsx` | `id="email" autocomplete="username"`, `id="current-password" autocomplete="current-password"`, 두 칸 모두 `required`, 비밀번호 보기 토글, `enterkeyhint` next와 done을 넣었다. |
| forms/autofill-sign-up-form | `src/features/auth/SignupForm.tsx` | 비밀번호는 `autocomplete="new-password"` 한 칸만 받고(확인 칸 없음), "8자 이상 64자 이하" 규칙을 입력란 위에 두고 `aria-describedby`로 연결했다. |
| forms/validate-input-after-interaction | `src/components/form/form.module.css`, `src/components/form/TextField.tsx` | 오류는 `:user-invalid`일 때만 보이고, 오류 문장은 `role="img" aria-label="오류"` 아이콘으로 시작하고, 형식 안내는 입력란 위에 둔다. |
| forms/required-field-feedback | `src/components/form/TextField.tsx`, `src/components/form/SubmitButton.tsx` | 필수 칸은 `required`와 `aria-hidden` 별표, 폼 위의 "* 표시는 필수 항목입니다." 안내로 표시하고, 제출 버튼은 검증 때문에 비활성화하지 않는다(요청 중에만 `aria-disabled`). |
| forms/ime-safe-enter-submit | `src/features/products/ProductFilters.tsx` | 검색창에 Enter 키 처리기를 달지 않고 브라우저 기본 제출에 맡겨서, 한글 조합을 확정하는 Enter가 검색을 보내지 않는다. |
| forms/select-menu-interaction | `src/features/cart/AddToCartForm.tsx` | 수량 `select`는 항상 올바른 값이 선택되어 있으므로 빈 안내 옵션을 두지 않았다. |
| ui-components/navbar | `src/components/SiteHeader.tsx`, `src/components/NavLink.tsx` | `header` 안에 `nav aria-label="주 메뉴"` 하나를 두고, `menu` 역할 없이 링크만 쓰고, 현재 페이지는 `aria-current="page"`와 밑줄로 표시한다. |
| ui-components/card | `src/features/products/ProductCard.tsx`, `src/features/orders/OrderCard.tsx` | 카드는 `article`이고, 링크는 제목 안에 하나만 두고 `::after`로 카드 전체로 넓히고, 포커스 링은 `:has(:focus-visible)`로 카드에 그리고, 이미지는 `aspect-ratio`와 `object-fit: cover`를 쓴다. |
| ui-components/breadcrumbs | `src/components/Breadcrumbs.tsx`, `src/components/Breadcrumbs.module.css` | `nav aria-label="이동 경로"` 안의 `ol`을 쓰고, 마지막 항목도 링크로 두고 `aria-current="page"`를 달고, 구분자는 `content: "/" / ""`로 그린다. |
| ui-components/spinner | `src/components/Spinner.tsx`, `src/components/Spinner.module.css` | 값 없는 `<progress aria-label>`을 쓰고, 기본 막대를 숨기고, 강제 색상 모드에서 `CanvasText`를 쓰고, 동작 줄이기 설정에서는 6초로 느리게 돈다. |
| ui-components/persistent-toast-notifications | `src/components/toast/Toaster.tsx`, `src/components/toast/toast-store.ts` | 장바구니 담기 확인은 `popover="manual"` 토스트로 사용자가 닫을 때까지 남고, `aria-label="알림"` 영역 하나에 모으고, `ariaNotify`가 없으면 polite 영역으로 읽고, 포커스가 있던 토스트를 닫으면 포커스를 원래 버튼으로 돌린다. |
| css/responsive-design | `src/app/globals.css`, `src/components/ProductImage.tsx` | 이미지 상자는 `aspect-ratio`로 자리를 잡고, 화면 높이는 `dvh`를 쓰고, `h1`은 `clamp(rem, rem + vw, rem)`으로 크기를 바꾼다. |
| css/size-aware-styling | `src/features/products/ProductCard.module.css`, `src/features/cart/CartLine.module.css` | 카드와 장바구니 줄에 `container-type: inline-size`를 선언하고, 배치는 화면 폭이 아니라 `@container` 폭으로 바꾼다. |
| css/css-layout | `src/features/products/ProductFeed.module.css`, `src/features/products/ProductCard.module.css`, `src/features/products/ProductFilters.module.css` | 상품 격자는 `repeat(auto-fill, minmax(min(100%, 10rem), 1fr))`이고, 상품명은 `line-clamp: 2`로 두 줄에서 자르고, 칩 줄은 `flex-wrap`으로 감싼다. |
| performance/optimize-image-priority | `src/features/products/ProductFeed.tsx`, `src/app/products/[id]/page.tsx` | 목록의 첫 이미지와 상세의 대표 이미지에만 `fetchpriority="high"`와 `loading="eager"`를 주고 나머지는 `loading="lazy"`로 둔다. |
| performance/performance | `src/app/page.tsx` (루트 `loading.tsx` 삭제) | LCP 이미지가 스트리밍 대체 화면 뒤가 아니라 첫 HTML에 바로 들어가도록 상품 목록과 상세에는 경로 `loading.tsx`를 두지 않았다. |
| visual-design/dark-mode | `src/app/layout.tsx`, `src/app/globals.css` | `viewport.colorScheme = "light dark"`, `:root { color-scheme: light dark }`, 토큰은 `light-dark()`로 묶고 `@supports`로 `prefers-color-scheme` 대체 규칙을 둔다. |
| visual-design/color | `src/features/products/StockBadge.tsx`, `src/features/orders/OrderStatusBadge.tsx`, `src/features/feed/Pagination.module.css` | 재고와 주문 상태는 색만이 아니라 글자로 보여 주고, 선택된 칩과 현재 페이지는 강제 색상 모드에서 테두리를 두껍게 하고, 반투명 색은 `color-mix(in oklab, …)`로 만든다. |
| visual-design/typography | `src/app/globals.css`, `src/app/products/[id]/page.module.css` | 글자 크기는 `rem`, 줄 높이는 단위 없는 값, 제목은 `text-wrap: balance`, 문단은 `text-wrap: pretty`, 상품 설명은 `max-inline-size: 60ch`이다. |
| visual-design/browser-ui-theming | `src/app/globals.css`, `src/features/products/ProductFilters.module.css` | `accent-color`, `scrollbar-color`, `::selection`, `::placeholder` 색을 토큰으로 맞추고 `textarea`는 `resize: vertical`로 둔다. |
| user-experience/form-factor-adaptation | `src/app/globals.css`, `src/app/products/[id]/page.tsx` | 대상 크기는 기본 24px, `pointer: coarse`에서 44px이고, 고정 헤더 높이만큼 `scroll-padding-block-start`를 주고, 하단 요소는 `env(safe-area-inset-bottom)`을 더하고, 가로로 넘기는 사진 목록은 `role="region" tabindex="0" aria-label`을 단다. |
| html/html | `src/features/feed/ResponsiveList.tsx`, `src/features/orders/OrderActions.tsx` | 페이지 이동은 `a`, 더 보기와 다시 시도는 `button`이고, 포커스가 있던 "더 보기"가 사라지면 목록 끝 문장으로 포커스를 옮기고, 주문 취소 확인은 `dialog`와 `showModal()`, `closedby="any"`로 만든다. |
