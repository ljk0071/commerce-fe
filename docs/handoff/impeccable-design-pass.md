# 디자인 개선 작업 인계: impeccable로 commerce-fe 다듬기

## 목표

`commerce-fe`의 상점 화면 디자인을 Impeccable 스킬로 개선한다. 기준 은유는 `DESIGN.md`의 "The Edit Counter"이다. 컴포넌트 방향은 사용자가 고른 "선명하고 단호함"이다. 지금 구현은 얇은 선과 평평한 면으로 절제되어 있어서, 이 방향과 차이가 있다. 이번 작업은 그 차이를 메우는 것이다. 기능, 문구, 흐름은 바꾸지 않는다.

## 먼저 읽을 것

1. `/Users/sakur35a/ssobbs13-projects/commerce-fe/CLAUDE.md`, `AGENTS.md`: 저장소 규칙. `prompts.html` 갱신 규칙과 백엔드 문서 규칙이 있다.
2. `PRODUCT.md`: 사용자, 목적, 제약, 원칙.
3. `DESIGN.md`와 `.impeccable/design.json`: 현재 디자인 체계. 토큰은 `src/app/globals.css`의 `:root`에 있다.
4. `docs/ux-audit.md`: 직전 UX 점검 결과. "open"으로 남은 제품 결정 8건이 있다.
5. `docs/architecture.md`: 목록, 결제, 인증 구조.
6. `docs/screenshots/`, `docs/screenshots/ux/`: 현재 화면 캡처.

## 작업 방식

Impeccable 스킬을 `/impeccable <command>` 형식으로 쓴다. 스킬 폴더는 `/Users/sakur35a/.claude/skills/impeccable`이다. 세션마다 `impeccable context`를 한 번 실행하고, 그 지시를 따른다.

1. **진단.** `/impeccable critique`로 화면을 진단하고 `/impeccable audit`로 기술 품질을 점검한다. 대상 화면은 다음 9곳이다. 각 화면을 모바일(390x844)과 데스크톱(1280x800)에서, 라이트와 다크로 본다.
   - 상품 목록 `/`
   - 상품 상세 `/products/[id]`
   - 장바구니 `/cart`
   - 주문서 `/checkout`
   - 결제 `/orders/[id]/payment`
   - 주문 상세 `/orders/[id]`
   - 주문 목록 `/orders`
   - 로그인 `/login`, 회원가입 `/signup`
2. **우선순위 확인.** 진단 결과로 수정 계획을 세운다. 계획은 화면별, 명령별로 나누고 영향이 큰 것부터 놓는다. 이 계획을 사용자에게 보여 주고 범위를 확인받은 뒤에 수정한다. 사용자에게 물을 수 없는 환경이면 아래 "기본 범위"로 진행하고, 그렇게 했다고 보고에 적는다.
3. **수정.** 명령 하나에 커밋 하나씩 작게 나눈다. 쓸 만한 명령은 `bolder`(버튼, 결정 지점), `typeset`(위계), `layout`(간격, 리듬), `polish`(마무리), `harden`(빈 상태, 오류 상태)이다. UI를 고치기 전에는 매번 `reference/craft-floor.md`를 읽는다.
4. **눈으로 확인.** 고친 화면은 `impeccable shot <page>`나 Playwright로 실제 렌더링을 보고 판단한다. 한 번 볼 때 보인 문제는 모아서 고친 뒤 다시 본다.
5. **문서 갱신.** 토큰이나 컴포넌트 규칙이 바뀌면 `/impeccable document`로 `DESIGN.md`와 `.impeccable/design.json`을 새로 쓴다. 이때 기존 파일을 덮어쓸지 묻는 단계에서는 "refresh"를 고른다.

### 기본 범위 (사용자 확인이 없을 때)

- 주 버튼과 결정 지점에 "선명하고 단호함"을 적용한다. 대상은 장바구니 담기, 주문하기, 결제하기, 주문 취소 확인이다. 대비가 강한 면과 굵은 글자를 쓰고, 크기와 위치로 위계를 분명히 한다.
- 가격과 합계의 위계를 다듬는다. 대상은 상품 카드, 상세, 장바구니 합계, 결제 금액이다.
- 목록, 상세, 장바구니의 간격과 정렬을 다듬는다.
- 빈 상태와 오류 상태를 다듬는다. 대상은 빈 장바구니, 빈 주문 목록, 검색 결과 없음, 목록 불러오기 실패이다.
- `docs/ux-audit.md`의 open 8건은 제품 결정이므로 손대지 않는다.

## 바꾸면 안 되는 것

- **역할.** 사용자가 백엔드(Spring Boot, Kotlin)를 만든다. 백엔드 코드를 쓰지 않는다. `contract/openapi.yaml`을 고치지 않는다. 계약 변경이 필요하면 정확한 diff를 보고에 적는다.
- **DESIGN.md 규칙.**
  - The One Ink Rule: 강조색은 상록 잉크(`#1d5c47`, 다크 `#86d3b3`) 하나다. 두 번째 브랜드 색이나 그라디언트를 들이지 않는다.
  - The Focus Is Not Brand Rule: 포커스 테두리는 포커스 파랑 3px이다.
  - The Flat Counter Rule: 카드와 버튼에 그림자를 넣지 않는다. 그림자는 토스트에만 있다.
  - 이 규칙을 바꿔야 한다고 판단하면, 바꾸기 전에 사용자에게 묻는다.
- **제3자 UI.** 소셜 로그인 버튼(Google, Apple, 네이버)과 토스 결제위젯은 각 회사 가이드를 따른다. 이 체계의 색으로 다시 칠하지 않는다.
- **접근성.** WCAG 2.2 AA를 지킨다. 모든 화면은 다음을 만족해야 한다.
  - 390x844와 1280x800, 라이트와 다크에서 axe 위반 0
  - 320px 폭에서 가로 넘침 없음
  - 터치 대상 44px 이상
  - 키보드만으로 결제까지 진행 가능
  - OS 글자 크기 설정을 따름. 분기점은 `48em`이다.
- **내용.** 화면 문구, 상품 데이터, 흐름을 바꾸지 않는다. 문구를 고쳐야 하면 사용자에게 먼저 묻는다. 가짜 상품 사진, 후기, 판매 실적을 지어내지 않는다.
- **동작.** 무한 스크롤과 페이지네이션 분기, 뒤로 가기 복원, 토스트 타이머, `allowedActions` 기반 버튼, 멱등 키 처리를 바꾸지 않는다. 이 동작들은 e2e와 TLA+ 명세가 검사한다.
- **스택.** Next.js 16 App Router, React 19, CSS Modules, 네이티브 CSS를 쓴다. Tailwind, UI 키트, 새 아이콘 패키지를 추가하지 않는다. 글꼴을 추가하려면 사용자에게 먼저 묻는다.

## 실행 환경

- 저장소: `/Users/sakur35a/ssobbs13-projects/commerce-fe`, 브랜치 `feat/frontend`. push하지 않는다.
- 띄우기: `npm run dev:all`. 목 서버(8080), Next.js(3000), Cloudflare 터널(`https://commerce.cheotmadi.app`)이 함께 뜬다. 끄기는 `npm run dev:stop`이다. 포트가 이미 쓰이고 있으면 `dev:all`이 바로 멈추고 안내한다.
- 데모 계정: `demo@example.com` / `demo1234!`.
- 일회용 스크립트는 세션 scratchpad에 둔다. 저장소에 만들었다가 지우지 않는다. 다시 돌릴 가치가 있는 검사는 테스트나 npm 스크립트로 남긴다.
- 커밋 메시지는 Conventional Commits 형식으로 쓰고, 마지막 줄에 다음을 넣는다.

```text
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## 완료 조건

아래 검사를 모두 통과하고, 각 출력의 마지막 줄을 보고에 붙인다.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run lint:api
bash scripts/verify-specs.sh
npm run check:prompts
npx -y react-doctor@latest . -y --no-score
```

- 직전 기준선: 단위 테스트 123개 통과, e2e 146개 통과(27개는 스크린숏 전용으로 건너뜀).
- react-doctor 경고는 `no-fetch-in-effect`(`src/features/feed/ResponsiveList.tsx:69`) 1건뿐이어야 한다. 이 경고를 남긴 이유는 `docs/react-doctor.md`에 있다.
- e2e에 `UX_SHOTS` 스크린숏 spec이 있다(`e2e/ux-screenshots.spec.ts`). 바뀐 화면의 전후 캡처를 `docs/screenshots/design/`에 모바일 다크와 데스크톱 라이트 쌍으로 저장한다.
- impeccable 검사 훅이 찾은 문제는 고친다. 무시하는 경우에는 그 값 하나만 `ignore-value`로 무시하고, 이유를 보고에 적는다.
- `DESIGN.md`와 `.impeccable/design.json`이 바뀐 코드와 일치한다.
- `prompts.html`에 이 작업 항목을 `CLAUDE.md` 규칙대로 추가한다. 사용자 프롬프트는 원문 그대로 넣고 오타도 고치지 않는다. 상단 숫자는 실제로 측정한 값으로 고친다.

## 보고 형식

한국어로 쓴다. 다음 순서를 따른다.

1. 커밋 목록
2. 화면별로 무엇을 왜 바꿨는지. 따른 impeccable 명령과 `DESIGN.md` 규칙을 함께 적는다.
3. 전후 스크린숏 경로
4. 검사 결과의 마지막 줄들
5. 남은 결정 사항과 사용자에게 물을 질문
