---
id: auth
title: 회원가입과 로그인
status: ready
api: [signup, login, getMe]
spec: none
properties: []
---

# 회원가입과 로그인

구매자가 가입하고 로그인해 장바구니와 주문을 쓴다. Next.js 서버가 백엔드의 `accessToken`을 httpOnly 쿠키 `session`에 저장한다. 브라우저 JavaScript는 토큰을 읽지 못한다. 로그아웃 API는 없다. 로그아웃은 쿠키를 지운다.

## 사용자 스토리

- 처음 온 구매자로서 이메일로 가입하고 바로 쇼핑을 이어 가고 싶다.
- 돌아온 구매자로서 로그인하고 하던 화면으로 돌아가고 싶다.
- 구매자로서 내 계정이 남의 손에 넘어가지 않기를 바란다.

## 인수 조건

### AU-01 회원가입

- Given 가입하지 않은 이메일이다
- When 사용자가 `/signup`에서 이메일, 비밀번호(8자 이상 64자 이하), 이름을 내고 가입한다
- Then `signup`이 201을 주고, `session` 쿠키가 생기고, `returnTo`나 `/`로 이동한다. 헤더에 이름이 보인다
- 검증: e2e: AU-01 가입하면 바로 로그인된 상태가 된다

### AU-02 이미 가입한 이메일

- Given `demo@example.com`은 이미 가입했다
- When 사용자가 그 이메일로 가입한다
- Then 409 `EMAIL_TAKEN`의 `detail` 문장이 이메일 입력 아래에 보이고 포커스가 이메일 입력으로 간다
- 검증: e2e: AU-02 가입한 이메일로 다시 가입하면 이메일 오류가 보인다

### AU-03 입력 검증

- Given 가입 폼이다
- When 사용자가 잘못된 값을 내거나 서버가 400 `VALIDATION_FAILED`와 `errors[]`를 준다
- Then 입력마다 오류 문장이 `aria-describedby`로 연결되고 `aria-invalid="true"`가 붙는다. 포커스는 첫 오류 입력으로 간다
- Then 브라우저 검증용으로 `type="email"`, `required`, `minlength`, `maxlength`를 계약 값대로 둔다
- 검증: e2e: AU-03 서버 검증 오류가 입력마다 보이고 첫 오류에 포커스가 간다

### AU-04 로그인

- Given `demo@example.com` / `demo1234!` 계정이 있다
- When 사용자가 `/login?returnTo=/cart`에서 로그인한다
- Then `session` 쿠키가 생기고 `/cart`로 이동한다
- Then `returnTo`는 `/`로 시작하고 `//`로 시작하지 않는 경로만 따른다. 그 밖의 값이면 `/`로 간다
- 검증: e2e: AU-04 로그인하면 returnTo 경로로 돌아간다

### AU-05 로그인 실패

- Given 비밀번호가 틀렸다
- When 사용자가 로그인한다
- Then 401 `INVALID_CREDENTIALS`면 폼 위에 `role="alert"`로 "이메일 또는 비밀번호가 맞지 않습니다"가 보인다. 어느 쪽이 틀렸는지 알려 주지 않고, 비밀번호 입력을 비운다
- 검증: e2e: AU-05 로그인에 실패하면 어느 값이 틀렸는지 알리지 않는다

### AU-06 로그인이 필요한 화면

- Given 로그인하지 않았다
- When 사용자가 `/cart`, `/checkout`, `/orders` 중 하나를 연다
- Then `/login?returnTo=<원래 경로>`로 이동한다
- 검증: e2e: AU-06 로그인 전에 보호된 화면을 열면 로그인으로 보낸다

### AU-07 토큰 만료

- Given `session` 쿠키의 토큰이 만료되었다
- When 백엔드가 어떤 요청에 401 `UNAUTHORIZED`를 준다
- Then Next.js가 `session` 쿠키를 지우고 `/login?returnTo=<현재 경로>`로 보낸다
- 검증: e2e: AU-07 토큰이 만료되면 쿠키를 지우고 로그인으로 보낸다

### AU-08 로그아웃

- Given 로그인했다
- When 사용자가 "로그아웃"을 누른다
- Then `session` 쿠키가 지워지고 헤더에 "로그인" 링크가 보인다
- 검증: e2e: AU-08 로그아웃하면 세션 쿠키가 지워진다

### AU-09 세션 쿠키 속성

- Given 로그인했다
- When 응답의 `Set-Cookie`를 본다
- Then `session` 쿠키는 `HttpOnly`, `SameSite=Lax`, `Path=/`이고 `Max-Age`는 `expiresIn`과 같다. 운영 환경에서는 `Secure`도 붙는다
- 검증: e2e: AU-09 세션 쿠키는 HttpOnly와 SameSite=Lax로 저장된다

### AU-10 자동 완성

- Given 가입 폼과 로그인 폼이다
- When 비밀번호 관리자가 폼을 읽는다
- Then 이메일은 `autocomplete="email"`, 로그인 비밀번호는 `autocomplete="current-password"`, 가입 비밀번호는 `autocomplete="new-password"`다
- 검증: e2e: AU-10 폼 입력에 맞는 autocomplete 값이 있다

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 제출 중에는 버튼이 비활성이고 "로그인 중" 또는 "가입 중"을 보여 준다 |
| empty | 없다 |
| error | 입력 오류는 AU-03, 로그인 실패는 AU-05. 네트워크 오류는 폼 위 `role="alert"`에 "잠시 후 다시 시도해 주세요"를 보여 준다 |
| success | `returnTo`나 `/`로 이동하고 헤더에 사용자 이름이 보인다 |
