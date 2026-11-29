# Safari에서만 다르게 동작한 것

Chrome에서는 멀쩡한데 Safari(iPhone, Mac)에서만 문제가 된 사례와 그 대응을 모은다. Playwright의 WebKit은 Safari와 같은 엔진이지만, 화면이 그려지는 타이밍까지 같지는 않다. 아래 첫 사례는 WebKit 자동화로 재현되지 않았고 실제 Safari에서만 보였다.

## 뒤로 갈 때 상품 사진이 잠깐 회색으로 깜빡임 (2026-11-28)

**증상.** 목록에서 상품 상세로 갔다가 목록으로 돌아오면, 사진 칸이 한두 프레임 회색 바탕만 보였다가 사진이 나타났다. 글자와 틀은 그대로였다. iPhone Safari와 Mac Safari 모두에서, 그리고 뒤로 가는 모든 방법에서 같았다. 화면 왼쪽 가장자리 스와이프, 트랙패드 두 손가락 스와이프, 주소창의 뒤로 버튼, 상세의 "홈" 링크가 모두 해당한다. Chrome에서는 보이지 않았다.

**재현이 어려웠던 이유.** Playwright의 Chromium과 WebKit 모두에서 뒤로 간 직후 매 프레임 사진의 `complete`를 쟀고, 첫 프레임부터 모두 완료였다. WebKit 연속 스크린숏(약 70ms 간격)에도 회색 칸이 잡히지 않았다. Chromium의 화면 녹화(CDP screencast)에서는 첫 프레임 회색이 보였다. 그래서 먼저 `decoding="sync"`로 디코딩을 고쳤지만 Safari에서는 그대로였다.

**원인.** 뒤로 가면 Next.js 라우터가 목록을 다시 마운트해서 `<img>`가 새로 만들어진다. `next/image`는 `srcset`을 붙인다. `srcset`이 있는 `<img>`는 브라우저가 같은 파일을 이미 받았어도 크기 후보를 다시 고르는 비동기 단계를 거친다. Safari는 그동안 사진 칸의 바탕(`--sunken`)을 그린다. 반대로 `srcset` 없이 `src`만 있고, 그 파일을 이 문서가 이미 받았다면 HTML 명세의 list of available images 규칙으로 즉시 완료된다.

**대응.** [ProductImage.tsx](../src/components/ProductImage.tsx)가 사진이 실제로 보여 준 파일(`currentSrc`)을 기억한다. 뒤로·앞으로 가기 직후 1초 동안([ScrollMemory.tsx](../src/components/ScrollMemory.tsx)의 `isTraversing()`) 다시 그리는 사진은 그 파일 하나를 `srcset` 없는 `src`로 넣고, `decoding="sync"`로 첫 프레임에 함께 그린다. 처음 방문과 아직 화면에 나온 적 없는 사진은 `srcset`과 async 디코딩 그대로라, 처음 내려받는 크기 선택과 스크롤 성능은 바뀌지 않는다.

**함께 알게 된 것.** 라우터는 뒤로 가기의 화면을 popstate 리스너 안에서 그린다. 컴포넌트의 effect에서 등록한 리스너는 라우터보다 늦게 돌아서, 화면이 이미 그려진 뒤에야 "뒤로 가는 중"이라는 표시가 켜졌다. `ScrollMemory`와 [feedSnapshot.ts](../src/features/feed/feedSnapshot.ts)는 리스너를 모듈을 불러올 때 캡처 단계로 등록한다.

**확인 방법.** 자동화 테스트는 원인 쪽만 고정한다. e2e `photos redrawn by back decode with the first frame, so they do not blink`(데스크톱, 모바일)가 뒤로 간 직후 화면 안 사진에 `srcset`이 없고 완료 상태인지 본다. 깜빡임 자체는 실제 Safari에서 눈으로 확인한다. Mac Safari는 `localhost:3000`, iPhone은 `npm run dev:all`의 터널 주소로 연다.

**다음에 비슷한 증상이 보이면.** Safari에서만 무언가가 잠깐 비거나 깜빡인다면, 같은 요소가 다시 만들어지고 있지 않은지 먼저 본다. 자동화에서 재현되지 않는다고 해서 없는 문제로 보지 말고, 실제 Safari에서 확인한다. 요소를 다시 만들지 않는 근본 대책도 있다. Next.js `cacheComponents`의 Activity는 이전 화면을 숨겨 두고 살려 두지만, 데이터 패턴 전체를 옮겨야 한다.

## 뒤로 갈 때 상세 뼈대가 잠깐 보였다가 목록으로 바뀜 (2026-11-28)

**증상.** 상세에서 목록으로 돌아갈 때 가끔 상품 상세의 뼈대 화면이 보였다가 목록으로 바뀌었다. Safari에서만 보였다.

**재현이 어려웠던 이유.** WebKit 자동화로 뒤로 버튼, 앱의 스와이프, "홈" 링크를 세 번씩 돌리며 뼈대와 `data-navigating`을 기록했지만, 앱 안에서는 한 번도 뼈대가 그려지지 않았다. 보인 것은 앱이 그린 화면이 아니었다.

**원인.** Safari의 뒤로 가기 제스처(Mac 트랙패드 스와이프, iPhone 가장자리 스와이프)는 전환이 끝날 때까지 이전 기록 항목의 스크린숏을 띄운다. 그 스크린숏은 그 항목을 떠나던 순간 마지막으로 그려진 화면이다. 목록에서 상세로 가는 이동이 0.2초를 넘으면 `RouteSkeleton`이 목록 자리에 상세 뼈대를 그리고, 그 상태에서 주소가 바뀌므로 Safari는 목록 항목의 스크린숏으로 상세 뼈대를 저장한다. 그래서 상세로 갈 때 이동이 느렸고 뒤로 갈 때 Safari 제스처가 돌았을 때만 보였다. iPhone에서는 앱의 스와이프(`SwipeBack`)가 터치를 먼저 잡지 못한 경우에만 Safari 제스처가 돈다. 같은 이유로 브라우저가 기록하는 스크롤 위치도 뼈대 높이로 잘렸다("뒤로 갈 때 위치" 참고, `ScrollMemory`가 대신 기록한다).

**대응.** 처음에는 Apple WebKit에서만 이동 뼈대를 그리지 않게 했다가, 브라우저마다 다르게 보이는 것보다 낫다고 보고 이동 뼈대(`RouteSkeleton`, 상세·홈·목록)를 모든 브라우저에서 뺐다. 상품 목록과 상세로 가는 동안에는 떠나는 페이지가 흐려진 채(`html[data-navigating]`) 남아서 기다리는 동안의 표시는 유지되고, Safari의 스크린숏에도 그 페이지가 남는다. 장바구니와 주문 화면의 `loading.tsx` 뼈대는 그대로다. 이 뼈대는 주소가 바뀐 뒤, 도착한 페이지 자리에 그려지므로 떠난 페이지의 스크린숏에 들어가지 않는다.

**확인 방법.** e2e `nav: a slow move to another page keeps the page being left, dimmed, with no skeleton in its place`가 느린 이동에서 떠나는 페이지가 흐려진 채 남고 뼈대가 없는지 본다(Chromium, WebKit). 스크린숏 자체는 실제 Safari에서 확인한다. 상세로 갈 때 느린 이동을 만들려면 터널 주소나 개발자 도구의 네트워크 감속을 쓴다.

## 그 밖의 Safari 대응

| 무엇 | Safari에서 다른 점 | 대응 | 자세히 |
| --- | --- | --- | --- |
| 아래로 스크롤할 때 숨는 헤더 | scroll-state 컨테이너 쿼리(`scrolled: bottom`)가 없다 | `HidingHeader`가 스크롤 이벤트로 방향을 읽어 같은 클래스를 건다 | DESIGN.md "Site header", e2e `ux: without scroll-state queries, as in Safari, ...` |
| 입력칸 포커스 | iOS Safari는 16px보다 작은 입력 글자에 포커스하면 화면을 확대한다 | 터치 화면에서만 입력 글자를 `max(1rem, 1em)`으로 올린다 | DESIGN.md "Control", The rem Only Rule |
| 검색칸과 select의 모양 | 둥근 검색칸과 광택 select를 기본으로 그린다 | `appearance: none`으로 지우고 각진 1px 상자로 그린다 | DESIGN.md "Control Line" |
| 화면 왼쪽 끝에서 밀어 뒤로 가기 | iOS Safari 자체 제스처가 사진 위 가로 스크롤 줄과 섞인다 | 왼쪽 가장자리에 닿은 터치를 앱(`SwipeBack`, `src/lib/swipe-back.ts`)이 즉시 가져가 Safari 제스처가 시작되지 않게 하고, 앱이 뒤로 가는 띠를 직접 그린다 | e2e "iOS 뒤로가기 제스처" |
| 전화번호, 이메일, 주소 | iOS Safari가 링크로 바꿔 하이드레이션을 깨뜨린다 | 루트 레이아웃이 자동 링크를 끈다 | e2e `ux: phones do not turn emails, numbers or addresses into links, ...` |
| Apple 로그인 콜백 | cross-site form POST에 `SameSite=Lax` 쿠키를 보내지 않는다. Chrome은 막 만든 쿠키를 2분 동안 보내 줘서 우연히 통과할 수 있다 | 인가 요청을 `SameSite=None; Secure` 쿠키에 둔다(백엔드) | contract/BACKEND_GUIDE.md "SameSite 문제" |
