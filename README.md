# commerce-fe

AI 에이전트와 주고받은 프롬프트와 작업 기록은 [prompts.html](prompts.html)에 있다.

첫마디의 Next.js 프론트엔드다. 백엔드는 따로 만든다. 이 저장소에는 앱, 백엔드 개발자가 참고할 API 계약과 목 서버, 기획 문서, TLA+ 명세가 있다.

- API 계약: [contract/openapi.yaml](contract/openapi.yaml). `contract/`는 백엔드 저장소와 함께 쓰는 commerce-contract 저장소의 submodule이다. 계약을 바꾸는 순서는 [contract/README.md](contract/README.md)에 있다.
- 구조와 상태 기계: [docs/architecture.md](docs/architecture.md)
- E2E 테스트 목록: [docs/e2e-tests.md](docs/e2e-tests.md)
- Safari에서만 다르게 동작한 것: [docs/safari.md](docs/safari.md)
- 디자인 체계: [DESIGN.md](DESIGN.md)

본문 글꼴은 [Pretendard](https://github.com/orioncactus/pretendard)(SIL Open Font License 1.1)를 npm 패키지에서 자체 호스팅한다. 상품 사진은 Unsplash 라이선스 사진이며 작가 목록은 앱의 `/credits` 화면에 있다.

## 준비

Node 26 이상과 npm이 필요하다. 목 서버는 Node가 TypeScript를 직접 실행하는 기능을 쓴다.

```bash
git clone --recurse-submodules https://github.com/ljk0071/commerce-fe.git
npm install
```

이미 받은 저장소에서 `contract/`가 비어 있으면 `git submodule update --init`을 실행한다.


## 배포

`main`에 push하면 GitHub Actions(`.github/workflows/ci.yml`)가 타입, lint, 단위, E2E 테스트를 돌리고, 모두 통과하면 Cloudflare Workers의 <https://commerce.cheotmadi.app>에 배포한다. 저장소 secret `CLOUDFLARE_API_TOKEN`과 variable `CLOUDFLARE_ACCOUNT_ID`를 쓴다. 손으로 배포하려면 `npm run deploy:workers`를 실행한다.

## Cloudflare 터널로 띄우기 (commerce.cheotmadi.app)

> 지금은 배포한 Worker가 이 주소를 쓰므로 아래 터널은 이 주소에서 보이지 않는다. 터널을 쓰려면 다른 호스트 이름을 준다.

처음 한 번은 터널을 만든다. 브라우저가 열리면 `cheotmadi.app` 존을 고른다.

```sh
npm run tunnel:setup
```

그다음부터는 `npm run dev:all` 하나로 목 서버, `next dev`, `cloudflared`가 같이 뜬다. 실행 방법은 아래 "프론트엔드와 목 서버 실행" 절에 있다.

- 다른 터미널이나 백그라운드에서 띄운 dev 서버는 `npm run dev:stop`으로 끈다. 포트 3000이나 8080이 이미 쓰이고 있으면 `dev:all`과 `dev:tunnel:fe`는 바로 멈추고 이 명령을 안내한다.
- 목 서버 없이 프론트엔드와 터널만 띄우려면 `npm run dev:tunnel:fe`를 쓴다. 백엔드는 `API_BASE_URL`(기본 `http://localhost:8080`)에 따로 띄운다. 이미지 URL은 백엔드가 공개 주소로 준다.
- 터널 이름은 `commerce-fe-dev`이고 `localhost:3000`으로 연결한다. 이름은 `TUNNEL_NAME`으로 바꾼다.
- 목 서버의 상품 사진은 Unsplash CDN(`images.unsplash.com`)에서 바로 온다.
- `next.config.ts`는 `TUNNEL_HOSTNAME`이 있을 때만 `allowedDevOrigins`와 Server Action 허용 출처에 그 호스트를 넣는다.
- Cloudflare는 기본으로 CSS와 JS에 브라우저 캐시 4시간(`cache-control: max-age=14400`)을 붙인다. `next dev`는 파일을 고쳐도 CSS 조각 이름이 그대로라, 이 설정이면 터널 주소로 본 브라우저가 몇 시간 동안 옛 CSS를 쓴다. 증상은 새 마크업에 옛 스타일이 입혀진 화면이다. Cloudflare 대시보드에서 이 호스트에 캐시 규칙을 하나 둔다: Caching → Cache Rules → 호스트 이름이 `commerce.cheotmadi.app`이면 Cache eligibility는 Bypass cache, Browser TTL은 Bypass cache(원본 헤더 존중). 이미 받은 옛 CSS는 그 브라우저에서 캐시를 비워야 사라진다.
- 주소를 아는 사람은 누구나 개발 서버에 접속한다. 막으려면 Cloudflare Zero Trust에서 `commerce.cheotmadi.app`에 Access 정책을 건다.

## 프론트엔드와 목 서버 실행

목 서버, Next.js, Cloudflare 터널을 한 번에 띄운다. Ctrl+C를 누르면 셋 다 멈춘다. 터널을 쓰려면 위의 `npm run tunnel:setup`을 먼저 한 번 실행한다.

```bash
npm run dev:all
```

- 앱: http://localhost:3000, https://commerce.cheotmadi.app
- 목 서버: http://localhost:8080 (`/api/v1/...`)
- 목 서버의 데모 계정: `demo@example.com` / `demo1234!` (목 서버 시드에만 있다. 운영에는 없어서 화면에는 적지 않는다)
- 데모 계정: `demo@example.com` / `demo1234!`

터널 없이 로컬에서만 띄우려면 터미널 두 개에서 `npm run mock`과 `npm run dev`를 실행한다.

목 서버는 메모리에만 데이터를 둔다. 다시 띄우면 처음 상태로 돌아간다. 다음 환경 변수로 동작을 바꾼다.

| 변수 | 기본값 | 뜻 |
| --- | --- | --- |
| `PORT` | `8080` | 목 서버 포트 |
| `MOCK_LATENCY_MS` | `0` | `/api/v1` 요청마다 기다리는 시간. 로딩 상태를 볼 때 쓴다 |
| `MOCK_FAIL_RATE` | `0` | 0에서 1 사이 비율로 `/api/v1` 요청에 500 INTERNAL_ERROR를 준다. 오류 상태를 볼 때 쓴다 |
| `MOCK_QUIET` | 없음 | `1`이면 요청 로그와 메일을 찍지 않는다 |
| `FRONTEND_URL` | `http://localhost:3000` | 가입과 비밀번호 재설정 메일의 링크가 여는 주소 |
| `MOCK_TOSS` | `sandbox` | `sandbox`는 실제 토스페이먼츠 테스트 API로 결제를 승인하고 환불한다. `fake`는 네트워크 없이 아무 `paymentKey`나 승인하고 `fail_`로 시작하는 키는 거절한다(Playwright가 쓴다) |
| `MOCK_TOSS_CLIENT_KEY`, `MOCK_TOSS_SECRET_KEY` | 토스 문서용 공개 테스트 키 | 내 토스 테스트 키(`test_gck_...`, `test_gsk_...`)로 바꾼다 |

목 서버는 메일을 밖으로 보내지 않는다. 가입과 비밀번호 재설정 메일은 목 서버를 띄운 터미널에 찍히므로, 거기 있는 링크를 연다.

예를 들어 느리고 가끔 실패하는 백엔드를 흉내 내려면 다음처럼 실행한다.

```bash
MOCK_LATENCY_MS=800 MOCK_FAIL_RATE=0.2 npm run mock
```

## 실제 백엔드에 연결

브라우저는 백엔드를 직접 부르지 않는다. Next.js 서버만 백엔드를 부르므로 백엔드에 CORS 설정이 필요 없다.

1. 백엔드를 띄운다. 기본 주소는 `http://localhost:8080`이다.
2. 주소가 다르면 `API_BASE_URL`로 알려 준다.

```bash
API_BASE_URL=http://localhost:9090 npm run dev
```

상품 이미지가 백엔드와 다른 호스트에 있으면 `IMAGE_ORIGINS`에 쉼표로 구분한 origin을 넣고 다시 빌드한다. 기본값은 `API_BASE_URL`의 origin이다. `images.unsplash.com` 이미지는 Next 이미지 최적화를 거치지 않고 Unsplash CDN에서 폭별로 받으므로 여기에 넣지 않아도 된다.

```bash
IMAGE_ORIGINS=https://cdn.example.com API_BASE_URL=https://api.example.com npm run build
```

실제 백엔드로 E2E 테스트를 돌릴 수도 있다. `API_BASE_URL`을 주면 목 서버를 띄우지 않는다.

```bash
API_BASE_URL=http://localhost:8080 npm run test:e2e
```

가입 메일은 백엔드 compose의 Mailpit(`http://localhost:8025`)에서 읽는다. 주소가 다르면 `MAIL_URL`로 준다.

테스트는 사용자를 새로 가입시키고 재고가 있는 상품을 API로 찾는다. 재고 테스트에는 재고가 1인 상품과, 재고가 2 이상 `maxPerOrder` 이하인 상품이 하나씩 있어야 한다.

## 소셜 로그인 (Google, Apple, 네이버)

로그인과 회원가입 화면의 링크가 `/auth/oauth/{provider}`로 가고, Next.js가 `/oauth2/*`와 `/login/oauth2/*`를 `API_BASE_URL`로 프록시한다. 백엔드는 Spring Security `oauth2Login`으로 처리하고 `/auth/oauth/callback`에 1회용 코드를 준다. 설정과 콘솔에 등록할 주소는 [백엔드 가이드](contract/BACKEND_GUIDE.md)의 "소셜 로그인" 절에 있다.

- 목 서버는 가짜 동의 화면(허용, 취소, 이미 가입된 이메일로)을 보여 준다. 제공자 계정 없이 전체 흐름을 볼 수 있다.
- 프록시 주소는 빌드할 때의 `API_BASE_URL`로 정해진다. 주소를 바꾸면 다시 빌드한다.
- Apple 버튼은 숨겨 두었다. Apple 개발자 계정으로 등록한 뒤 `src/features/auth/oauth.ts`의 `OAUTH_PROVIDERS`에 `apple`을 넣으면 보인다.
- Apple은 `localhost`와 `http`를 받지 않는다. 실제 Apple 로그인은 `npm run dev:all`로 띄운 `https://commerce.cheotmadi.app`에서 시험한다.

## 토스페이먼츠 결제 (테스트 모드)

주문 상세의 "결제하기"가 `/orders/{id}/payment`로 가고, 토스페이먼츠 결제위젯(SDK v2)이 결제수단과 약관을 그린다. 결제창이 끝나면 토스가 `/orders/{id}/payment/success`로 돌려보내고, Next.js 서버가 백엔드 `confirmPayment`를 불러 승인한다. 시크릿 키와 승인, 환불 호출은 백엔드에만 있다. 규칙은 [백엔드 가이드](contract/BACKEND_GUIDE.md)의 "토스페이먼츠 결제" 절에 있다.

- `npm run dev:all`의 목 서버는 토스 문서용 공개 테스트 키로 실제 토스 테스트 API를 부른다. 돈은 빠져나가지 않는다. 퀵계좌이체는 미리 채워진 휴대폰 번호와 테스트 비밀번호 `000000`으로 끝까지 결제된다.
- 결제한 주문을 취소하면 목 서버가 토스 결제 취소 API로 환불한다.
- E2E는 토스 SDK 스크립트를 가짜로 바꿔 네트워크 없이 성공, 취소, 거절, 금액 변조, 새로 고침을 시험한다.

## 스크립트

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | Next.js 개발 서버 (포트 3000) |
| `npm run mock` | 목 서버 (포트 8080) |
| `npm run dev:all` | 목 서버, 개발 서버, Cloudflare 터널을 함께 실행 |
| `npm run dev:tunnel:fe` | 목 서버 없이 개발 서버와 터널만 실행 |
| `npm run dev:stop` | 다른 터미널에서 띄운 `dev:all`, `dev:tunnel:fe` 종료 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 서버 |
| `npm run typecheck` | 라우트 타입을 만든 뒤 `tsc --noEmit` |
| `npm run lint` | ESLint (Next.js 규칙, React Hooks 규칙 포함) |
| `npm test` | Vitest 단위 테스트 (피드 상태 기계, 목 서버와 토스 게이트웨이, API 경계, 소셜 로그인 시작 경로, 결제 승인 Route Handler) |
| `npm run test:e2e` | Playwright E2E와 axe 접근성 검사. `API_BASE_URL`을 따른다 |
| `npm run gen:api` | `contract/openapi.yaml`에서 `src/lib/api/schema.ts` 타입을 만든다 |
| `npm run lint:api` | Redocly로 계약 파일을 검사한다 |
| `npm run doctor` | react-doctor 검사 ([결과](docs/react-doctor.md)) |
| `npm run verify:spec` | TLA+ 명세 검사 (`scripts/verify-specs.sh`) |
| `npm run check:prompts` | `prompts.html`을 html-validate, axe, 가로 넘침으로 검사하고 스크린숏을 `.tools/check-prompts/`에 저장 |
| `npm run check` | typecheck, lint, test, build, doctor를 차례로 실행 |

계약 파일을 바꾸면 `npm run gen:api`를 실행하고 생성된 `schema.ts`를 함께 커밋한다.

문서용 스크린숏은 `UPDATE_SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`로 다시 만든다. 결과는 `docs/screenshots/`에 저장된다. 로그인 화면은 `login-mobile-dark.png`(390x844 다크)와 `login-desktop-light.png`(1280x800 라이트), 결제 화면은 `payment-mobile-dark.png`와 `payment-desktop-light.png`다. 결제 화면은 실제 토스 위젯을 불러오므로 네트워크가 필요하다.
