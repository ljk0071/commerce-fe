---
id: auth
title: 회원가입과 로그인
status: ready
api: [requestSignupEmail, readSignupToken, signup, requestPasswordResetEmail, readPasswordResetToken, resetPassword, login, logout, getMe, startOAuthLogin, oauthCallback, oauthCallbackFormPost, exchangeOAuthCode]
spec: none
properties: []
---

# 회원가입과 로그인

구매자가 이메일이나 Google, Apple, 네이버 계정으로 가입하고 로그인해 장바구니와 주문을 쓴다. 로그인은 백엔드의 서버 세션이다. Next.js 서버가 백엔드의 `SESSION`(httpOnly)과 `XSRF-TOKEN` 쿠키를 이 도메인에 그대로 저장하고, 백엔드를 부를 때 두 쿠키와 `X-XSRF-TOKEN` 헤더를 붙인다. 브라우저 JavaScript는 세션 id를 읽지 못한다. 로그아웃은 `logout`으로 백엔드 세션을 끝낸다.

## 사용자 스토리

- 처음 온 구매자로서 이메일로 가입하고 바로 쇼핑을 이어 가고 싶다.
- 돌아온 구매자로서 로그인하고 하던 화면으로 돌아가고 싶다.
- 구매자로서 내 계정이 남의 손에 넘어가지 않기를 바란다.
- 비밀번호를 잊은 구매자로서 메일로 본인임을 확인하고 새 비밀번호를 정하고 싶다.
- 구매자로서 비밀번호를 만들지 않고 쓰던 Google, Apple, 네이버 계정으로 바로 시작하고 싶다.

## 인수 조건

### AU-01 회원가입

- Given 가입하지 않은 이메일이다
- When 사용자가 `/signup`에서 이메일을 내고, 받은 메일의 `/signup?token=...` 링크에서 이름과 비밀번호(8자 이상 64자 이하)를 내고 가입한다
- Then `requestSignupEmail`이 202를 주면 "메일을 보냈습니다" 안내가 `role="status"`로 보이고 포커스가 그리로 간다. 이메일은 남아 있어 메일을 다시 받을 수 있다
- Then 링크에서 가입하면 `signup`이 201을 주고, `SESSION`과 `XSRF-TOKEN` 쿠키가 생기고, `next`나 `/`로 이동한다. 메일의 링크에는 `next`가 없어서 메일을 요청할 때 httpOnly 쿠키 `signup_next`(SameSite=Lax, 운영에서 Secure, 10분, `Path=/signup`)에 넣어 둔다. 다른 브라우저에서 링크를 열면 `/`로 간다
- 검증: e2e: AU-01 auth: signup from a protected page goes on from the mailed link, signs in and returns there

### AU-02 이미 가입한 이메일

- Given 이미 가입한 이메일이다
- When 사용자가 그 이메일로 가입 메일을 요청한다
- Then 화면은 가입하지 않은 이메일일 때와 같다. 가입 여부를 화면으로 알 수 없고, 이미 가입했다는 안내는 메일로만 간다
- Then 메일을 보낸 뒤 같은 이메일로 먼저 가입했으면 링크에서 가입할 때 409 `EMAIL_TAKEN`의 `detail` 문장이 폼 위 `role="alert"`에 보인다
- 검증: e2e: AU-02 edge: signing up with an email already registered looks the same on screen, and only its mailbox is told
- 검증: e2e: AU-02 edge: an email registered from an earlier mail while the form was open says so

### AU-03 입력 검증

- Given 가입 폼이다
- When 사용자가 잘못된 값을 내거나 서버가 400 `VALIDATION_FAILED`와 `errors[]`를 준다
- Then 입력마다 오류 문장이 `aria-describedby`로 연결되고 `aria-invalid="true"`가 붙는다. 포커스는 첫 오류 입력으로 간다
- Then 브라우저 검증용으로 `type="email"`, `required`, `minlength`, `maxlength`를 계약 값대로 둔다
- Then 브라우저가 제출을 막으면 입력 아래의 오류 문장만 보이고 첫 오류 입력으로 포커스가 간다. 브라우저 말풍선은 같은 말을 되풀이하고 암호 앱의 목록을 가려서 띄우지 않는다
- 검증: e2e: AU-03 서버 검증 오류가 입력마다 보이고 첫 오류에 포커스가 간다
- 검증: e2e: AU-03 auth: a login without a password shows the field's own message, not the browser's bubble, and moves there

### AU-04 로그인

- Given `demo@example.com` / `demo1234!` 계정이 있다
- When 사용자가 `/login?next=/cart`에서 로그인한다
- Then 새 `SESSION`과 `XSRF-TOKEN` 쿠키가 생기고 `/cart`로 이동한다. 로그인 전의 세션 id는 더 쓰이지 않는다
- Then `next`는 `/`로 시작하고 `//`로 시작하지 않는 경로만 따른다. 그 밖의 값이면 `/`로 간다
- 검증: e2e: AU-04 로그인하면 next 경로로 돌아간다

### AU-05 로그인 실패

- Given 비밀번호가 틀렸다
- When 사용자가 로그인한다
- Then 401 `INVALID_CREDENTIALS`면 폼 위에 `role="alert"`로 "이메일 또는 비밀번호가 맞지 않습니다"가 보인다. 어느 쪽이 틀렸는지 알려 주지 않고, 비밀번호 입력을 비운다
- 검증: e2e: AU-05 로그인에 실패하면 어느 값이 틀렸는지 알리지 않는다

### AU-06 로그인이 필요한 화면

- Given 로그인하지 않았다
- When 사용자가 `/cart`, `/checkout`, `/orders` 중 하나를 연다
- Then `/login?next=<원래 경로>`로 이동한다
- 검증: e2e: AU-06 로그인 전에 보호된 화면을 열면 로그인으로 보낸다

### AU-07 세션 만료

- Given 세션이 끝났다. 30분 동안 요청이 없었거나, 다른 곳에서 비밀번호를 바꿨거나 탈퇴했다
- When 백엔드가 어떤 요청에 401 `UNAUTHORIZED`를 준다
- Then Next.js가 `/login?next=<현재 경로>`로 보낸다. 다시 로그인하면 새 `SESSION`이 남은 쿠키를 덮어쓴다
- 검증: e2e: AU-07 세션이 끝나면 로그인으로 보낸다

### AU-08 로그아웃

- Given 로그인했다
- When 사용자가 "로그아웃"을 누른다
- Then `logout`이 백엔드 세션을 끝내고 `SESSION`과 `XSRF-TOKEN` 쿠키가 지워지고, 헤더에 "로그인" 링크가 보인다. 백엔드에 닿지 못해도 이 브라우저의 쿠키는 지운다
- 검증: e2e: AU-08 로그아웃하면 세션 쿠키가 지워진다

### AU-09 세션 쿠키 속성

- Given 로그인했다
- When 응답의 `Set-Cookie`를 본다
- Then `SESSION` 쿠키는 `HttpOnly`, `SameSite=Lax`, `Path=/`이고 `Max-Age`가 없다(세션은 백엔드가 30분 유휴 뒤, 길어도 로그인하고 12시간 뒤 끝낸다). `XSRF-TOKEN`은 `SameSite=Lax`, `Path=/`이고 `HttpOnly`가 아니다. 운영 환경에서는 둘 다 `Secure`도 붙는다. 속성은 백엔드가 정하고 Next.js는 그대로 옮긴다
- 검증: e2e: AU-09 세션 쿠키는 HttpOnly와 SameSite=Lax로 저장된다

### AU-10 자동 완성

- Given 가입 폼과 로그인 폼이다
- When 비밀번호 관리자가 폼을 읽는다
- Then 메일을 받을 이메일은 `autocomplete="email"`, 로그인 이메일은 `autocomplete="username"`, 로그인 비밀번호는 `autocomplete="current-password"`, 새 비밀번호는 `autocomplete="new-password"`다
- Then 메일의 링크에서 비밀번호를 정하는 두 화면은 그 링크를 받은 이메일을 고칠 수 없는 `autocomplete="username"` 칸으로 새 비밀번호 바로 앞에 보인다. 이 칸이 없으면 암호 앱이 이름을 id로 저장한다. 이메일은 `readSignupToken`과 `readPasswordResetToken`이 알려 준다
- 검증: e2e: AU-10 폼 입력에 맞는 autocomplete 값이 있다
- 검증: e2e: AU-10 auth: the forms that set a password name the account right before it, so a password manager saves it under the email

### AU-11 소셜 로그인 버튼

- Given 로그인이나 회원가입 화면이다
- When 사용자가 이메일 폼 위를 본다
- Then Google, 네이버 링크 두 개가 있고 "또는" 구분선 아래에 이메일 폼이 있다. 링크는 `/auth/oauth/{provider}?next=<next>`다
- Then 링크 글자는 로그인에서 "Google로 로그인", "네이버 로그인", 회원가입에서 "Google로 가입하기", "네이버로 시작하기"다. Apple 버튼은 Apple 개발자 계정으로 등록하기 전까지 숨긴다(`OAUTH_PROVIDERS`). 로고는 인라인 SVG이고 `aria-hidden`이다
- Then 버튼은 각 제공자 가이드의 색을 따른다. Google은 라이트와 다크 테마, Apple은 라이트에서 검정과 다크에서 흰색, 네이버는 두 테마 모두 녹색 `#03A94D`다
- Then 두 화면 모두 390x844와 1280x800, 라이트와 다크에서 axe 위반이 없다
- 검증: e2e: AU-11 a11y: 로그인 has no axe violations at 390x844 in dark

### AU-12 소셜 로그인 성공

- Given 로그인하지 않았다
- When 사용자가 `/login?next=/orders`에서 제공자 링크를 누르고 동의한다
- Then `/auth/oauth/{provider}`가 `next`를 httpOnly 쿠키 `oauth_next`(SameSite=Lax, 운영에서 Secure, 10분)에 넣고 `/oauth2/authorization/{provider}`로 보낸다
- Then 백엔드가 `/auth/oauth/callback?code=...`로 보내면 Next.js가 `exchangeOAuthCode`로 코드를 바꾸고 비밀번호 로그인과 같이 새 `SESSION`과 `XSRF-TOKEN` 쿠키를 저장한 뒤 `/orders`로 보낸다. `oauth_next`는 지운다
- Then `next`가 사이트 밖으로 나가는 값이면 `/`로 간다
- 검증: e2e: AU-12 oauth: google signs in through the consent page and returns to next

### AU-13 Apple form_post

- Given Apple로 로그인한다
- When Apple이 `/login/oauth2/code/apple`로 form POST를 보낸다
- Then Next.js 프록시가 POST 본문과 쿠키를 백엔드로 넘기고, 백엔드의 302를 따라가지 않고 브라우저에 돌려준다
- 검증: e2e: AU-13 oauth: apple returns with a form POST that the proxy passes to the backend

### AU-14 프록시와 redirect_uri

- Given Next.js가 `/oauth2/*`와 `/login/oauth2/*`를 백엔드로 프록시한다
- When 브라우저가 프론트엔드 도메인으로 `/oauth2/authorization/{provider}`에 온다
- Then 백엔드는 `X-Forwarded-Host`와 `X-Forwarded-Proto`로 `redirect_uri`를 `{프론트엔드 origin}/login/oauth2/code/{provider}`로 만든다. 백엔드의 `Set-Cookie`가 브라우저에 그대로 간다
- 검증: e2e: AU-14 oauth: the proxy sends the frontend origin to the backend for redirect_uri and passes Set-Cookie

### AU-15 소셜 로그인 취소

- Given 동의 화면이다
- When 사용자가 취소한다
- Then 백엔드가 `?error=OAUTH_CANCELLED`로 보내고, `/login`에 `role="alert"`로 "로그인을 취소했습니다."가 보인다
- 검증: e2e: AU-15 oauth: cancelling on the consent page says the login was cancelled

### AU-16 다른 방법으로 가입한 이메일

- Given 제공자 계정의 이메일이 비밀번호나 다른 제공자로 이미 가입되어 있다
- When 사용자가 그 제공자로 로그인한다
- Then 계정을 잇지 않는다. `/login`에 `role="alert"`로 "이 이메일은 다른 방법으로 가입되어 있습니다. 가입한 방법으로 로그인해 주세요."가 보인다
- 검증: e2e: AU-16 oauth: an email registered with a password shows EMAIL_TAKEN

### AU-17 1회용 코드

- Given 1회용 코드로 이미 로그인했거나 코드를 받은 지 60초가 지났다
- When 같은 `/auth/oauth/callback?code=...`를 다시 연다
- Then `exchangeOAuthCode`가 400 `OAUTH_CODE_INVALID`를 주고, `/login`에 "소셜 로그인에 실패했습니다. 잠시 뒤 다시 시도해 주세요."가 보인다. `OAuthErrorCode`에 없는 `error` 값도 `OAUTH_FAILED`로 다룬다
- 검증: e2e: AU-17 oauth: a reused one-time code fails with OAUTH_FAILED

### AU-18 다른 브라우저에서 시작한 코드 (login CSRF)

- Given 공격자가 자기 계정으로 동의해 `/auth/oauth/callback?code=...` 주소를 받고, 그 주소를 열지 않았다
- When 피해자가 다른 브라우저에서 그 주소를 연다
- Then `/auth/oauth/{provider}`는 로그인을 시작할 때마다 32바이트 난수 `binding`(base64url 43자)을 만든다. 이 값을 httpOnly 쿠키 `oauth_binding`(SameSite=Lax, 운영에서 Secure, 10분, `Path=/`)에 넣고 `/oauth2/authorization/{provider}?binding=...`로 보낸다
- Then 콜백은 `oauth_binding`이 없으면 코드를 교환하지 않는다. 있으면 `{code, binding}`을 `exchangeOAuthCode`에 보낸다. 백엔드는 코드를 발급할 때 묶은 `binding`과 다르면 400 `OAUTH_CODE_INVALID`를 주고 그 코드를 버린다
- Then 피해자는 `/login?error=OAUTH_FAILED`에서 "소셜 로그인에 실패했습니다. 잠시 뒤 다시 시도해 주세요."를 보고, `SESSION` 쿠키가 생기지 않는다. 콜백은 어느 경우에도 `oauth_binding`과 `oauth_next`를 지운다
- 검증: e2e: AU-18 oauth: a code started in another browser is rejected (login CSRF)

### AU-19 비밀번호 재설정

- Given 비밀번호로 가입한 이메일이다
- When 사용자가 로그인 폼의 "비밀번호를 잊으셨나요?"로 `/password-reset`에 가서 이메일을 내고, 받은 메일의 `/password-reset?token=...` 링크에서 새 비밀번호를 낸다
- Then `resetPassword`가 204를 주고 "비밀번호를 바꿨습니다" 안내와 로그인 링크가 보인다. 로그인시키지는 않는다
- Then 그 회원의 세션은 모든 브라우저에서 끝난다. 이 브라우저에 로그인이 있으면 쿠키도 지워 헤더에 "로그인"이 보인다
- 검증: e2e: AU-19 auth: a forgotten password is changed from the mailed link, which ends the login in every browser

### AU-20 가입하지 않은 이메일의 재설정

- Given 가입하지 않았거나 소셜 로그인으로만 가입한 이메일이다
- When 사용자가 그 이메일로 재설정 메일을 요청한다
- Then 화면은 AU-19와 같고, 비밀번호를 바꿀 수 없다는 안내는 메일로만 간다
- 검증: e2e: AU-20 auth: asking to reset the password of an unknown email answers the same, and only the mail says so

### AU-21 끝난 링크

- Given 메일의 링크를 이미 썼거나, 10분이 지났거나, 없는 token이다
- When 사용자가 그 링크를 열거나, 열어 둔 사이에 끝난 링크에서 폼을 낸다
- Then 400 `SIGNUP_TOKEN_INVALID`나 `PASSWORD_RESET_TOKEN_INVALID`면 폼 대신 "링크가 만료되었거나 이미 사용되었습니다. 메일을 다시 받아 주세요."와 메일을 다시 받는 링크가 `role="alert"`에 보인다. 채운 뒤에야 알게 하지 않는다
- 검증: e2e: AU-21 edge: a mailed link that was used or never existed says so and leads to a new mail

### AU-22 횟수 제한

- Given 같은 이메일로 메일을 3번 이어서 요청했거나, 로그인을 10번 이어서 시도했다
- When 한 번 더 한다
- Then 429 `TOO_MANY_REQUESTS`의 "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."가 폼 위 `role="alert"`에 보이고 이메일은 남는다
- 검증: e2e: AU-22 edge: asking for a fourth mail in a row says to wait and keeps the email

### AU-23 IP를 같이 쓰는 사람

- Given 같은 IP에서 가입 메일이나 재설정 메일을 한 시간에 20번 요청했다. 통신사망이나 회사에서는 남이 요청한 것일 수 있다. IP는 Cloudflare가 준 `CF-Connecting-IP`를 `X-Forwarded-For`로 백엔드에 보낸다
- When 한 번 더 요청한다
- Then 429 `HUMAN_CHECK_REQUIRED`면 막지 않고, "사람인지 확인한 뒤 다시 보내 주세요."가 폼 위 `role="alert"`에, Turnstile 위젯이 버튼 위에 보인다. 이메일은 남는다. 위젯은 이때만 불러온다
- Then 확인하고 다시 내면 메일이 간다. 확인은 한 번만 쓸 수 있어 다음 요청에서는 새로 확인한다
- 검증: e2e: AU-23 edge: a visitor whose shared IP used up its mails passes a human check and gets the mail

### AU-24 IP를 같이 쓰는 사람의 로그인

- Given 같은 IP에서 로그인에 10분 동안 20번 실패했다. 성공한 로그인은 세지 않으므로, 회사에서 여러 명이 한꺼번에 로그인하는 것은 여기에 들지 않는다
- When 로그인한다
- Then 비밀번호가 맞아도 429 `HUMAN_CHECK_REQUIRED`의 "사람인지 확인한 뒤 다시 로그인해 주세요."가 폼 위 `role="alert"`에, Turnstile 위젯이 버튼 위에 보인다. 이메일은 남는다
- Then 확인하고 다시 내면 로그인된다. 확인한 뒤 비밀번호를 틀리면 401 안내와 함께 위젯이 새로 보인다
- 검증: e2e: AU-24 edge: a visitor whose shared IP failed many logins passes a human check and logs in

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 제출 중에는 버튼이 비활성이고 "로그인 중" 또는 "가입 중"을 보여 준다 |
| empty | 없다 |
| error | 입력 오류는 AU-03, 로그인 실패는 AU-05, 소셜 로그인 실패는 AU-15, AU-16, AU-17, AU-18, 끝난 메일 링크는 AU-21, 횟수 제한은 AU-22, AU-23, AU-24. 네트워크 오류는 폼 위 `role="alert"`에 "잠시 후 다시 시도해 주세요"를 보여 준다 |
| success | `next`나 `/`로 이동하고 헤더에 사용자 이름이 보인다 |
