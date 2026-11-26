# UX 감사 (2026-11-24)

사이트의 모든 화면을 아래 기준으로 검사한 결과다. 한 줄이 발견 하나다. 상태가 "고침"인 줄은 그 커밋에 들어 있고, "열림"인 줄은 제품 결정이 필요해서 남겼다.

## 기준

| 출처 | 쓴 부분 |
| --- | --- |
| `web-design-guidelines` | Vercel Web Interface Guidelines `command.md` 전체 규칙 |
| `a11y-enforcer` | `a11y_scan.py src`, `contrast.py`로 라이트와 다크 색 조합 검사, 스캔이 못 보는 동작(포커스, 라이브 영역, 대상 크기, 모션) 검토 |
| `frontend-design` | 문구 규칙(같은 동작은 같은 이름), 기존 모습을 지키는 절제 |
| `impeccable` (audit, craft floor) | 브라우저 표면(캐럿, 선택, 스크롤바), 렌더링한 `/`와 `/login`의 탐지기 검사(위반 0건) |
| modern-web-guidance 1.0.2 | `user-experience/` 3개, `ui-behaviors/` motion, same-document-transitions, cross-document-transitions, scroll-target-on-load, `ui-components/` persistent-toast-notifications, spinner, progress, `performance/improve-next-page-load-performance` |

심각도는 impeccable audit의 등급을 쓴다. P1은 WCAG AA 위반이나 작업을 크게 방해하는 문제, P2는 우회할 수 있는 불편, P3는 다듬기다. 이번 감사에서 P0(작업을 끝낼 수 없음)은 없었다.

## 화면 이름

상품 목록(모바일, 데스크톱), 상품 상세, 장바구니, 주문서, 주문 내역, 주문 상세, 로그인, 회원가입, 없는 페이지, 오류. "전체"는 모든 화면이다.

## 발견

| # | 출처 규칙 | 화면 | 파일 | 심각도 | 상태 |
| --- | --- | --- | --- | --- | --- |
| 1 | persistent-toast-notifications: 잦고 덜 중요한 알림은 시간이 지나면 닫아도 된다 (운영자 요청) | 상품 상세 | `src/components/toast/toast-store.ts`, `Toaster.tsx` | P2 | 고침: 성공과 안내 토스트는 읽는 시간이 지나면 닫힌다. 오류 토스트는 남는다 |
| 2 | persistent-toast-notifications MANDATORY: 토스트가 사라져도 같은 정보를 다른 곳에서 찾을 수 있어야 한다 | 상품 상세 | `src/features/cart/AddToCartForm.tsx` | P1 | 고침: 담기 버튼 아래에 "장바구니에 n개 담겨 있습니다."와 "장바구니 보기" 링크가 남는다 |
| 3 | persistent-toast-notifications: 자동으로 닫는 토스트는 포커스가 안에 있으면 멈춘다 | 상품 상세 | `src/components/toast/Toaster.tsx` | P1 | 고침: 포인터, 포커스, 숨은 탭이 타이머를 멈추고 남은 시간부터 다시 센다 |
| 4 | persistent-toast-notifications: 알림은 보이는 글만 읽고 컨트롤 이름은 읽지 않는다 | 상품 상세 | `src/components/toast/toast-store.ts` | P3 | 고침: "장바구니 보기 링크가 있습니다" 대신 "알림에 링크가 있습니다"를 읽는다 |
| 5 | a11y-enforcer 포커스 관리, WIG Focus States | 상품 상세 | `src/app/products/[id]/page.tsx`, `AddToCartForm.tsx` | P1 | 고침: 담기 뒤 폼 전체가 `key={inCart}`로 다시 마운트되어 포커스가 `body`로 떨어졌다. 이제 수량 `select`만 다시 마운트한다 |
| 6 | form-factor-adaptation: 고정 요소가 포커스를 가리지 않게 `scroll-padding` (WCAG 2.4.11) | 상품 상세 | `src/components/toast/Toaster.tsx`, `Toaster.module.css` | P2 | 고침: 휴대폰에서 토스트가 포커스된 담기 버튼을 덮었다. 토스트가 열리면 연 컨트롤을 토스트 위로 스크롤하고, 열려 있는 동안 `scroll-padding-block-end: 10rem`을 둔다 |
| 7 | natural-interactions: 모든 컨트롤에 hover, press, focus 피드백 | 전체 | `src/app/globals.css`, `src/components/button.module.css` | P3 | 고침: 버튼과 버튼 모양 링크가 눌리는 동안 97%로 줄어든다. 동작 줄이기 설정이면 전환 없이 바로 바뀐다 |
| 8 | natural-interactions: hover 피드백 | 상품 상세, 로그인, 회원가입 | `Toaster.module.css`, `src/components/form/form.module.css` | P3 | 고침: 토스트 닫기 버튼과 비밀번호 보기 버튼에 hover 배경을 넣었다 |
| 9 | WIG Touch & Interaction: `touch-action: manipulation`, `-webkit-tap-highlight-color`를 의도해서 정한다 | 전체 | `src/app/globals.css` | P3 | 고침 |
| 10 | impeccable craft floor: 브라우저 표면(캐럿)도 팔레트를 따른다 | 로그인, 회원가입, 주문서, 상품 목록 검색 | `src/app/globals.css` | P3 | 고침: `caret-color: var(--accent)` |
| 11 | content-first-noise-reduction: 고정 바는 한 줄 | 전체 (모바일) | `src/components/SiteHeader.module.css` | P2 | 고침: 로그인 상태 헤더가 390px에서 두 줄(86px)이었다. 이제 360px부터 한 줄(61px)이다 |
| 12 | content-first-noise-reduction: 아래로 스크롤하는 동안 상단 바를 숨긴다 | 전체 | `SiteHeader.module.css`, `globals.css` | P3 | 고침: `scroll-state` 컨테이너 쿼리로 숨기고, 위로 스크롤하거나 헤더에 포커스가 있으면 보인다. 지원하지 않는 브라우저는 지금처럼 고정된다 |
| 13 | form-factor-adaptation: 터치 화면에서 44×44 | 상품 목록 데스크톱, 주문 내역 데스크톱 | `src/features/feed/Pagination.module.css` | P2 | 고침: 48em 이상 터치 기기에서 페이지 링크가 40px였다 |
| 14 | form-factor-adaptation: `nav a` 대상 크기 | 상품 상세, 주문 상세 | `src/components/Breadcrumbs.module.css` | P2 | 고침: 이동 경로 링크가 글자 한 줄(22px) 높이였다 |
| 15 | form-factor-adaptation: 터치 화면에서 44×44 | 상품 목록, 주문 내역(빈 상태), 주문서, 상품 상세 | `ResponsiveList.module.css`, `src/app/checkout/page.module.css`, `Toaster.module.css` | P3 | 고침: 문장 밖에 홀로 있는 링크("전체 상품 보기", "장바구니에서 바꾸기", 토스트의 "장바구니 보기")가 `--target-size`를 따른다 |
| 16 | a11y-enforcer 대비 (WCAG 1.4.3) | 장바구니 | `src/features/cart/CartLine.module.css` | P2 | 고침: 요청 중인 줄을 70%로 흐리게 해서 보조 글자가 3.28:1이었다. 85%로 바꿔 4.59:1이다 |
| 17 | WIG Typography: 로딩 문구는 `…`로 끝난다 | 상품 목록 모바일, 주문 내역 모바일 | `src/features/feed/ResponsiveList.tsx` | P3 | 고침: "불러오는 중…" |
| 18 | WIG Forms: placeholder는 `…`로 끝난다 | 상품 목록 | `src/features/products/ProductFilters.tsx` | P3 | 고침: "상품명 검색…" |
| 19 | frontend-design: 같은 동작은 흐름 내내 같은 이름 | 장바구니 | `src/features/cart/actions.ts` | P3 | 고침: "삭제" 버튼의 안내가 "뺐습니다"였다. "삭제했습니다"로 맞췄다 |
| 20 | WIG Content Handling: flex 자식에 `min-width: 0` | 주문서 | `src/app/checkout/page.module.css` | P3 | 고침: 긴 상품명이 요약 상자를 넘지 않고 줄바꿈된다 |
| 21 | WIG Locale & i18n: 브랜드 이름은 `translate="no"` | 전체 | `src/components/SiteHeader.tsx` | P3 | 고침 |
| 22 | form-factor-adaptation: 320 CSS px에서 내용이 상자를 넘지 않는다 (WCAG 1.4.10) | 전체 | `e2e/a11y.spec.ts` | P3 | 고침: 검사가 없었다. 14개 화면을 320×256에서 여는 테스트를 넣었고, 가로 스크롤은 0건이다 |
| 23 | WIG Navigation & State: 파괴적 동작은 확인이나 되돌리기 | 장바구니 | `src/features/cart/CartLine.tsx` | P2 | 열림: "삭제"가 바로 지운다. 확인 대화상자와 되돌리기 중 무엇을 쓸지는 제품 결정이다. 되돌리기를 토스트에 두면 같은 동작을 토스트 밖에도 둬야 한다 |
| 24 | WIG Forms: 저장하지 않은 입력이 있으면 떠나기 전에 경고 | 주문서 | `src/features/checkout/CheckoutForm.tsx` | P3 | 열림: App Router에는 이동을 막는 API가 없다. 어떤 이동(헤더 링크, 뒤로 가기)을 막을지, 경고 대신 임시 저장을 할지 정해야 한다 |
| 25 | same-document-transitions: 목록과 상세 사이 공유 요소 전환 | 상품 목록, 상품 상세 | `src/features/products/ProductCard.tsx`, `src/app/products/[id]/page.tsx` | P3 | 열림: Next.js의 실험 플래그 `viewTransition`과 React `ViewTransition`이 필요하다. 모션 방향도 디자인 결정이다 |
| 26 | content-first-noise-reduction: 넘치는 메뉴는 popover로 | 전체 (320px) | `src/components/SiteHeader.tsx` | P3 | 열림: 320px에서는 헤더가 아직 두 줄이다. 메뉴 버튼을 두면 내비게이션 설계가 바뀐다 |
| 27 | impeccable craft floor: 유니코드 글자를 아이콘 대신 쓰지 않는다 | 장바구니, 로그인, 회원가입, 주문서 | `src/features/cart/CartLine.tsx`, `src/components/form/TextField.tsx` | P3 | 고침(재설계): 수량 −, + 와 입력 오류 표시를 `src/components/icons.tsx`의 SVG 아이콘(24 격자, 선 굵기 2.25 하나)으로 바꿨다. 새 아이콘 패키지는 들이지 않았다 |
| 28 | impeccable craft floor: 둥근 상자 한쪽에만 띠를 두지 않는다 | 상품 상세, 장바구니, 주문서, 주문 상세, 로그인, 회원가입, 상품 목록 모바일 | `form.module.css`, `AddToCartForm.module.css`, `CartLine.module.css`, `OrderActions.module.css`, `ResponsiveList.module.css` | P3 | 고침(재설계): 오류와 안내 상자를 모두 `src/components/slip.module.css`의 쪽지로 바꿨다. 네 변 모두 테두리를 두르고, 종류는 테두리 색과 앞에 그린 표시로 나눈다 |
| 29 | WIG Performance: 50개가 넘는 목록은 가상화나 `content-visibility` | 상품 목록 모바일, 주문 내역 모바일 | `src/features/feed/ResponsiveList.tsx` | P3 | 열림: `content-visibility: auto`는 화면 밖 카드의 높이를 바꾸고, 뒤로 가기 때 스크롤 위치 복원이 그 높이에 기댄다. 실제 기기에서 재 보고 정해야 한다 |
| 30 | improve-next-page-load-performance: 다음 페이지 미리 불러오기 | 상품 목록에서 상품 상세 | `src/features/products/ProductCard.tsx` | P3 | 열림: Speculation Rules는 App Router처럼 문서를 바꾸지 않는 이동에는 맞지 않는다고 가이드가 적는다. `Link` 미리 불러오기는 `loading.tsx`가 없는 상세 화면을 끝까지 가져오지 않는다. 카드마다 상세를 다 미리 가져오면 백엔드 부하가 늘어서 인프라 결정이 필요하다 |

합계: 발견 30건, 고침 24건, 열림 6건. 27번과 28번은 상점 재설계(`docs/design-critique.md`의 "재설계 뒤 진단")에서 고쳤다.

## 문제가 아니었던 것

- `a11y_scan.py`가 `AddToCartForm.tsx`의 수량 `select`에 라벨이 없다고 했다. `useId`로 만든 id를 `label htmlFor`가 가리키므로 정적 스캔의 오탐이다. axe도 이 화면에서 위반 0건이다.
- cross-document-transitions: App Router의 이동은 같은 문서 안에서 일어나서 `@view-transition`이 쓰일 이동이 거의 없다.
- scroll-target-on-load: 가운데부터 시작해야 할 스크롤 영역이 없다.
- spinner: `Spinner`는 이미 값 없는 `progress`, 강제 색상 대체, 동작 줄이기에서 6초 회전을 쓴다.
- progress: 진행률을 아는 작업이 없다.
- motion: 새로 넣은 토스트 퇴장과 헤더 이동은 `transform` 계열과 `opacity`만 움직인다. 토스트는 퇴장이 끝난 뒤 지우되, 애니메이션이 없으면 `getAnimations()`가 빈 배열이라 바로 지운다.
- `contrast.py`로 본 라이트와 다크 조합 19개(보조 글자, 링크, 재고와 오류 색, 강조 버튼 hover, 포커스 링)는 모두 AA를 넘는다. 새 장바구니 상태 상자의 링크는 라이트 6.70:1, 다크 7.05:1이다.

## 토스트 표시 시간

`toastDuration(tone, visibleText)`가 한 곳에서 정한다. 성공과 안내는 `max(5 s, 1 s + 공백을 뺀 글자 수 × 200 ms)`이고 오류는 `null`(닫을 때까지)이다.

- 1초는 토스트가 뜬 것을 알아차리는 시간이다.
- 글자마다 200 ms(초당 5글자)는 일부러 느리게 잡은 읽기 속도다. 측정한 값이 아니라, 화면 확대나 느린 읽기에도 여유를 두려고 고른 값이다.
- 5초 하한은 짧은 문장도 한 번은 읽을 수 있게 한다. "장바구니에 2개를 담았습니다." 와 링크 "장바구니 보기"는 공백을 빼면 20글자라 정확히 5초다.
- 포인터나 키보드 포커스가 알림 영역에 있거나 탭이 가려져 있으면 멈추므로, 시간이 모자란 사람은 토스트 위에 머무르면 된다. 같은 정보는 상품 상세에 계속 남는다(2번).

## 스크린숏

`docs/screenshots/ux/`에 화면마다 `<화면>-<mobile|desktop>-before.png`와 `-after.png`가 있다. 헤더 간격이 바뀌어 10개 화면 모두 달라졌다. `UX_SHOTS=before` 또는 `UX_SHOTS=after`로 `e2e/ux-screenshots.spec.ts`를 다시 돌리면 같은 이름으로 다시 찍는다.
