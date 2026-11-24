# react-doctor 결과

`npm run doctor`(`npx -y react-doctor@latest . -y --no-score --verbose`)와 `npx -y react-doctor@latest design .`의 마지막 실행 결과다. `--no-score`를 붙여 이 프로젝트가 외부 점수 API로 가지 않게 했다.

## 남은 경고 하나와 그 이유

`react-doctor/no-fetch-in-effect`가 `src/features/feed/ResponsiveList.tsx`의 다음 페이지 요청을 가리킨다. 고치지 않고 남겼다.

- 이 effect는 피드 상태 기계의 `loading` 상태를 실행하는 곳이다. 상태가 `loading`이 될 때 요청을 정확히 하나 보내고, 세대가 바뀌거나 화면을 떠나면 `AbortController`로 취소한다. 늦게 온 응답은 리듀서가 `generation`으로 버린다.
- 규칙 문서는 "AbortController로 정리하는 일회성 fetch이고, 데이터 패칭 라이브러리를 쓰지 않는 작은 프로젝트"를 오탐 조건으로 적는다. 이 프로젝트는 스택 결정으로 클라이언트 상태 라이브러리(TanStack Query, SWR)를 쓰지 않는다.
- 요청을 이벤트 처리기로 옮기면, IntersectionObserver와 "더 보기" 버튼이 같은 틱에 함께 불릴 때 요청이 두 번 나갈 수 있다. 막으려면 리듀서 상태와 따로 노는 불리언이 하나 더 필요하다. 그러면 "동시에 진행 중인 요청은 최대 하나" 불변식을 리듀서 혼자 지키지 못한다.
- 첫 페이지는 Server Component가 가져오고, 다음 페이지는 Route Handler(`/bff/products`, `/bff/orders`)를 거친다. 브라우저가 백엔드를 직접 부르지 않는다.

이전 실행들에서 나온 나머지 12건은 코드를 고쳐 없앴다.

| 규칙 | 고친 내용 |
| --- | --- |
| `only-export-components` (3건) | `announce()`를 `src/components/announce.ts`로, 토스트 상태를 `src/components/toast/toast-store.ts`로 옮겼다. 주문 상태 라벨 표는 내보내지 않는다. |
| `no-high-complexity-react-function` | `AuthForm`을 `LoginForm`과 `SignupForm`으로 나누고 공통 처리를 `useServerForm` 훅으로 뺐다. |
| `no-derived-useState` (2건) | 서버가 만든 Idempotency-Key를 state에 복사하지 않는다. 폼이 첫 제출 때 키를 만들어 ref에 두고 재시도마다 같은 키를 보낸다. |
| `no-promise-then-side-effect-in-effect-without-catch` | 피드 요청 체인을 `.catch`로 끝냈다. |
| `no-floating-then-in-jsx-handler` | 토스트의 `onToggle`이 퇴장 애니메이션을 `.then`으로 기다렸다. 처리기를 `async`로 바꿔 `await`한 뒤 토스트를 지운다. |
| `no-high-complexity-react-function` (결제) | `PaymentWidget`의 SDK 로드와 위젯 그리기를 `useTossWidgets` 훅으로 빼고, 결제 버튼이 막힌 이유는 단계별 표(`BLOCKED_HINT`)로 바꿨다. |
| `rerender-lazy-ref-init` | 위젯 수명 주기 promise를 담는 ref의 초깃값을 `Promise.resolve()` 대신 `null`로 두고, 쓸 때 `?? Promise.resolve()`로 만든다. |
| `server-sequential-independent-await` | 결제 실패 화면과 주문 상세가 `params`와 `searchParams`를 `Promise.all`로 함께 기다린다. |
| `clickjacking-redirect-risk` | 모든 응답에 `frame-ancestors 'none'`과 `X-Frame-Options: DENY`를 보낸다. 반환 경로를 거르는 도우미 이름을 `safeLoginHref`로 바꿔 redirect 호출마다 검증을 거친다는 것을 드러냈다. |

## 마지막 실행 출력

```text
$ npx -y react-doctor@latest . -y --no-score --verbose
✔ Scanned 125 files in 1.5s

React Doctor — commerce-fe
Score disabled by --no-score. Want something custom to your company? Contact us at https://react.doctor/enterprise.

1 issue
Bugs: 1 warning

⚠ Data fetching inside an effect
  react-doctor/no-fetch-in-effect
  src/features/feed/ResponsiveList.tsx:69
```

```text
$ npx -y react-doctor@latest design .
✔ Scanned 125 files in 866ms

React Doctor — commerce-fe
Design scans do not affect the React health score. Want something custom to your company? Contact us at https://react.doctor/enterprise.

✔ No issues found!
```
