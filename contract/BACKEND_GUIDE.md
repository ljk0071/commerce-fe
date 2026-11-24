# 백엔드 구현 가이드

이 문서는 `contract/openapi.yaml`을 Spring Boot(Kotlin)로 구현할 때 지킬 규칙을 모은 참조 문서다. 계약과 이 문서가 다르면 계약이 맞다. 규칙마다 그 규칙을 검사하는 TLA+ 속성을 마지막 표에 적었다. 명세는 `spec/tla/`에 있고 `bash scripts/verify-specs.sh`가 검사한다.

## 엔드포인트

모든 경로는 `/api/v1` 아래에 있다. 오류는 모두 `application/problem+json`이고 `code`로 구분한다.

| 메서드 | 경로 | operationId | 인증 | 성공 | 오류 `code` |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/signup` | `signup` | 없음 | 201 `AuthResponse` | 400 `VALIDATION_FAILED`, 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | `login` | 없음 | 200 `AuthResponse` | 400 `VALIDATION_FAILED`, 401 `INVALID_CREDENTIALS` |
| POST | `/auth/oauth/token` | `exchangeOAuthCode` | 없음 | 200 `AuthResponse` | 400 `OAUTH_CODE_INVALID` 또는 `VALIDATION_FAILED` |
| GET | `/me` | `getMe` | Bearer | 200 `User` | 401 `UNAUTHORIZED` |
| GET | `/categories` | `listCategories` | 없음 | 200 `Category[]` | 500 `INTERNAL_ERROR` |
| GET | `/products` | `listProducts` | 없음 | 200 `ProductPage` | 400 `VALIDATION_FAILED` |
| GET | `/products/{productId}` | `getProduct` | 없음 | 200 `ProductDetail` | 404 `NOT_FOUND` |
| GET | `/cart` | `getCart` | Bearer | 200 `Cart` | 401 `UNAUTHORIZED` |
| PUT | `/cart/items/{productId}` | `setCartItem` | Bearer | 200 `Cart` | 400 `VALIDATION_FAILED`, 401, 404 `NOT_FOUND`, 409 `OUT_OF_STOCK` |
| DELETE | `/cart/items/{productId}` | `removeCartItem` | Bearer | 200 `Cart` | 401 `UNAUTHORIZED` |
| GET | `/orders` | `listOrders` | Bearer | 200 `OrderPage` | 401 `UNAUTHORIZED` |
| POST | `/orders` | `createOrder` | Bearer, `Idempotency-Key` | 201 `Order`, 재전송이면 200 `Order` | 400, 401, 409 `CART_EMPTY` 또는 `OUT_OF_STOCK`, 422 `IDEMPOTENCY_KEY_REUSED` |
| GET | `/orders/{orderId}` | `getOrder` | Bearer | 200 `Order` | 401, 404 `NOT_FOUND` |
| POST | `/orders/{orderId}/payment/checkout` | `startPaymentCheckout` | Bearer | 200 `PaymentCheckout` | 401, 404, 409 `ORDER_NOT_PAYABLE` |
| POST | `/orders/{orderId}/payment/confirm` | `confirmPayment` | Bearer, `Idempotency-Key` | 200 `Order` | 400, 401, 404, 409 `ORDER_NOT_PAYABLE` 또는 `PAYMENT_REJECTED`, 422 `PAYMENT_AMOUNT_MISMATCH` 또는 `IDEMPOTENCY_KEY_REUSED` |
| POST | `/orders/{orderId}/cancel` | `cancelOrder` | Bearer | 200 `Order` | 401, 404, 409 `ORDER_NOT_CANCELLABLE` |

브라우저는 백엔드를 직접 부르지 않는다. Next.js 서버만 부르므로 CORS 설정은 필요 없다. 결제의 토스 API 호출도 백엔드만 한다("토스페이먼츠 결제" 절). 예외는 소셜 로그인의 브라우저 경로 두 개(`/oauth2/authorization/{provider}`, `/login/oauth2/code/{provider}`)다. 이것도 브라우저는 프론트엔드 도메인으로 오고, Next.js가 백엔드로 프록시한다. "소셜 로그인" 절을 본다.

## 값 형식

| 값 | 규칙 |
| --- | --- |
| 금액 | `Money { amount, currency }`. `amount`는 원 단위 정수(Kotlin `Long`, DB `bigint`), `currency`는 항상 `"KRW"`다. `Double`과 `BigDecimal` 소수 연산을 쓰지 않는다 |
| 시각 | ISO-8601 문자열에 오프셋을 붙인다. 예 `2026-11-24T10:00:00+09:00`. DTO 필드는 `OffsetDateTime`, DB는 `timestamptz`다. 숫자 타임스탬프로 보내지 않는다 |
| 빈 값 | `paymentDueAt`, `paidAt`, `cancelledAt`, `payment`는 값이 없으면 `null`로 보낸다. `payment.receiptUrl`도 토스가 주지 않으면 `null`이다 |
| id | `Long`. 경로의 id가 1보다 작거나 숫자가 아니면 400 `VALIDATION_FAILED` |
| `stockStatus` | `stockQuantity`가 10 이상이면 `IN_STOCK`, 1에서 9면 `LOW_STOCK`, 0이면 `SOLD_OUT` |

## 페이지

목록 응답은 Spring Data `PagedModel` 형식이다.

설정 클래스 하나에 `@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)`를 붙인다.

이 설정이 있으면 컨트롤러가 돌려준 `Page<T>`가 다음 JSON이 된다.

```json
{ "content": [], "page": { "size": 20, "number": 0, "totalElements": 45, "totalPages": 3 } }
```

- `page`는 0부터 센다. 프론트엔드는 URL의 `?page=N`(1부터)을 `N-1`로 바꿔 보낸다.
- `size`는 기본 20, 최소 1, 최대 60이다. 범위 밖이면 값을 잘라 쓰지 않고 400 `VALIDATION_FAILED`를 준다.
- 범위를 넘는 `page`는 200, 빈 `content`, 정상 `page` 메타데이터다.
- 컨트롤러 인자로 `Pageable`을 받지 않는다. `PageableHandlerMethodArgumentResolver`가 `sort=NEWEST`를 정렬 속성 이름으로 읽어 오류가 난다. `page`, `size`, `sort`를 `@RequestParam`으로 받고 `PageRequest.of(page, size, sort)`를 직접 만든다.

`listProducts` 컨트롤러는 다섯 값을 `@RequestParam`으로 받는다.

- `page`: 기본 0, `@Min(0)`
- `size`: 기본 20, `@Min(1)`, `@Max(60)`
- `category`: 선택
- `q`: 선택, `@Size(max = 100)`. 앞뒤 공백을 지우고 빈 문자열이면 없는 값으로 본다.
- `sort`: 기본 `NEWEST`, `ProductSort` enum

이 값으로 `PageRequest.of(page, size, sort)`를 만들어 조회하고 `Page<ProductSummary>`를 돌려준다.

정렬은 항상 마지막에 `id DESC`를 붙인다. 동점 기준이 없으면 같은 상품이 두 페이지에 나오거나 어느 페이지에도 나오지 않는다.

| 목록 | `sort` | `ORDER BY` |
| --- | --- | --- |
| `listProducts` | `NEWEST` (기본) | `created_at DESC, id DESC` |
| `listProducts` | `PRICE_ASC` | `price ASC, id DESC` |
| `listProducts` | `PRICE_DESC` | `price DESC, id DESC` |
| `listOrders` | 없음 | `created_at DESC, id DESC` |

필터 규칙은 다음과 같다.

- `q`는 앞뒤 공백을 빼고, 빈 문자열이면 무시한다. 상품명 부분 일치이고 대소문자를 구분하지 않는다. `%`, `_`, `\`는 이스케이프한다. 101자 이상이면 400이다.
- `category`는 `Category.slug`다. 없는 slug면 200과 빈 페이지를 준다.
- 정렬 enum에 없는 `sort` 값이면 400이다.

## 오류 응답

오류 본문은 Spring `ProblemDetail`에 `code`와 `errors` 속성을 더한 것이다. `PAYMENT_REJECTED`에는 토스 오류 코드인 `tossCode` 속성도 넣는다.

`ProblemDetail.forStatusAndDetail(status, detail)`로 만들고 `title`에 상태 코드의 reason phrase를 넣는다. `setProperty("code", ...)`로 `ErrorCode` 이름을 넣고, 필드 오류가 있으면 `setProperty("errors", ...)`로 `FieldError` 목록을 넣는다. 모든 오류 응답을 이 함수 하나로 만든다.

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "입력값을 확인해 주세요.",
  "code": "VALIDATION_FAILED",
  "errors": [{ "field": "shippingAddress.phone", "message": "휴대폰 번호 형식이 아닙니다." }]
}
```

- `detail`과 `errors[].message`는 사용자에게 그대로 보이는 한국어 문장이다. 예외 메시지, SQL, 스택 트레이스를 넣지 않는다.
- `errors[].field`는 요청 JSON 경로다. `@Valid @RequestBody`가 만든 `BindingResult.fieldErrors[].field`가 이미 `shippingAddress.phone` 형식이다.
- `@RestControllerAdvice` 클래스가 `ResponseEntityExceptionHandler`를 상속한다. `handleMethodArgumentNotValid`와 `handleHandlerMethodValidationException`을 재정의해 `VALIDATION_FAILED`와 `errors`를 넣는다. 빠진 `Idempotency-Key` 헤더, 형식이 틀린 JSON, 숫자가 아닌 `page`도 같은 400이다.
- `handleExceptionInternal`도 재정의해, `code`가 없는 `ProblemDetail`에 상태별 기본 `code`를 넣는다. 400은 `VALIDATION_FAILED`, 404는 `NOT_FOUND`, 그 밖은 `INTERNAL_ERROR`다.
- 처리하지 못한 예외는 500 `INTERNAL_ERROR`다.

| `code` | 상태 | 언제 |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | 요청 본문, 쿼리, 헤더, 경로 값이 계약에 맞지 않는다 |
| `UNAUTHORIZED` | 401 | 토큰이 없거나, 서명이 틀리거나, 만료되었다 |
| `INVALID_CREDENTIALS` | 401 | 로그인 이메일이나 비밀번호가 틀렸다 |
| `NOT_FOUND` | 404 | 자원이 없다. 다른 사용자의 주문도 404다 |
| `EMAIL_TAKEN` | 409 | 가입한 이메일이다 |
| `OUT_OF_STOCK` | 409 | 지정 수량이나 주문 수량이 재고보다 많다 |
| `CART_EMPTY` | 409 | 빈 장바구니로 주문했다 |
| `ORDER_NOT_PAYABLE` | 409 | `startPaymentCheckout`이나 `confirmPayment`를 받았는데 `PENDING_PAYMENT`가 아니거나 결제 기한이 지났다 |
| `PAYMENT_AMOUNT_MISMATCH` | 422 | `confirmPayment`의 `amount`나 `tossOrderId`가 주문과 다르다. 토스를 부르지 않는다 |
| `PAYMENT_REJECTED` | 409 | 토스가 승인을 거절했거나 입금을 기다리는 결제수단이다. `detail`은 토스 메시지, `tossCode`는 토스 코드다 |
| `ORDER_NOT_CANCELLABLE` | 409 | `SHIPPED`나 `DELIVERED`다 |
| `IDEMPOTENCY_KEY_REUSED` | 422 | 같은 키를 다른 요청 본문, 다른 주문, 다른 operation으로 보냈다 |
| `OAUTH_CODE_INVALID` | 400 | 소셜 로그인 1회용 코드가 없거나, 이미 썼거나, 60초가 지났다 |
| `INTERNAL_ERROR` | 500 | 그 밖의 서버 오류 |

## 인증

- `login`과 `signup`은 JWT `accessToken`, 초 단위 `expiresIn`, `user`를 준다. `signup`은 가입과 동시에 로그인된 토큰을 준다. 리프레시 토큰은 계약에 없다.
- 요청은 `Authorization: Bearer <accessToken>`으로 온다. `spring-boot-starter-oauth2-resource-server`의 `oauth2ResourceServer { jwt { } }`로 검증한다. HS256이면 `NimbusJwtDecoder.withSecretKey(key).build()`를 쓴다. `sub`에 사용자 id를 넣는다.
- 401 본문도 `ProblemDetail`과 `code: UNAUTHORIZED`다. 같은 `AuthenticationEntryPoint`를 `exceptionHandling`과 `oauth2ResourceServer` 양쪽에 건다. 그러지 않으면 만료 토큰에 본문 없는 401이 나간다.
- 비밀번호는 `BCryptPasswordEncoder`로 저장한다. 없는 이메일과 틀린 비밀번호는 같은 401 `INVALID_CREDENTIALS`와 같은 `detail`을 준다.
- 이메일은 소문자로 바꿔 저장하고 비교한다. 유일 제약을 건다.

## 소셜 로그인 (Google, Apple, 네이버)

Spring Security `oauth2Login`의 기본 경로를 그대로 쓴다. 브라우저는 프론트엔드 도메인만 본다.

1. 로그인 화면의 링크가 `/auth/oauth/{provider}?next=...`(Next.js)로 간다. Next.js는 `next`와 새 `binding`을 httpOnly 쿠키에 넣고 `/oauth2/authorization/{provider}?binding=...`로 302 한다.
2. Next.js가 `/oauth2/*`와 `/login/oauth2/*`를 `API_BASE_URL`로 프록시한다. 백엔드는 state와 `binding`을 인가 요청과 함께 저장하고 제공자 동의 화면으로 302 한다.
3. 제공자가 `{프론트엔드 origin}/login/oauth2/code/{provider}`로 돌려보낸다. Apple은 form POST로 온다. Next.js가 이것도 백엔드로 프록시한다.
4. 성공 핸들러가 사용자를 찾거나 만들고, `binding`에 묶은 1회용 코드를 발급해 `/auth/oauth/callback?code=...`로 302 한다. 실패 핸들러는 `/auth/oauth/callback?error={OAuthErrorCode}`로 302 한다. `Location`은 프론트엔드 상대 경로나 프론트엔드 origin의 절대 URL이다.
5. Next.js 서버가 쿠키의 `binding`과 코드를 `exchangeOAuthCode`(`POST /api/v1/auth/oauth/token`)에 `{code, binding}`으로 보내 `AuthResponse`로 바꾸고, 비밀번호 로그인과 같은 `session` 쿠키를 만든다.

액세스 토큰은 URL에 실리지 않는다. 1회용 코드만 URL에 실리고, 60초 안에 한 번만 쓸 수 있다.

### 프록시가 보내는 헤더

`server.forward-headers-strategy=framework`를 켠다. 그러면 `ForwardedHeaderFilter`가 `{baseUrl}`을 프론트엔드 origin으로 만들고, `redirect_uri`가 `{프론트엔드 origin}/login/oauth2/code/{registrationId}`가 된다. Next.js 프록시가 실제로 보내는 값은 다음과 같다. echo 서버를 백엔드로 두고 `next start`, `next dev`, Cloudflare 터널에서 확인했다.

| 헤더 | 값 |
| --- | --- |
| `Host` | 백엔드 주소. Next.js가 바꾼다 |
| `X-Forwarded-Host` | 브라우저가 보낸 `Host`. 포트도 들어 있다(`localhost:3000`) |
| `X-Forwarded-Proto` | 앞단 프록시가 보낸 값을 그대로 넘긴다. Cloudflare 터널은 `https`를 보낸다. 로컬 `http://localhost:3000`에서는 없으므로 `http`가 된다 |
| `X-Forwarded-Port` | 보내지 않는다. 포트는 `X-Forwarded-Host`에서 읽힌다 |
| `Cookie`, 요청 본문 | 그대로 넘긴다. POST 본문도 넘긴다 |

응답의 `Set-Cookie`(여러 개)와 `Location`은 바꾸지 않고 브라우저에 돌려준다. 302를 따라가지 않는다. 운영에서 Next.js 앞에 TLS를 끝내는 프록시를 둘 때는 그 프록시가 `X-Forwarded-Proto: https`를 보내야 한다. `ForwardedHeaderFilter`는 누가 보낸 헤더든 믿으므로 백엔드는 Next.js만 닿게 둔다.

`ForwardedHeaderFilter`는 상대 경로 redirect를 `X-Forwarded-Host` 기준 절대 URL로 바꾼다. `/auth/oauth/callback?code=...`가 `https://commerce.cheotmadi.app/auth/oauth/callback?code=...`가 되어도 브라우저는 같은 곳으로 가므로 괜찮다.

### 등록 정보

registration id는 `google`, `apple`, `naver`다. 계약의 `OAuthProvider` 값과 같다.

| 제공자 | 설정 |
| --- | --- |
| Google | Spring이 아는 제공자다. `spring.security.oauth2.client.registration.google.client-id`, `client-secret`, `scope=openid,profile,email`만 넣는다 |
| 네이버 | 직접 등록한다. `spring.security.oauth2.client.provider.naver.authorization-uri=https://nid.naver.com/oauth2.0/authorize`, `token-uri=https://nid.naver.com/oauth2.0/token`, `user-info-uri=https://openapi.naver.com/v1/nid/me`, `user-name-attribute=response`. registration에는 `authorization-grant-type=authorization_code`, `client-authentication-method=client_secret_post`, `redirect-uri={baseUrl}/login/oauth2/code/{registrationId}`를 넣는다 |
| Apple | 직접 등록한다. `authorization-uri=https://appleid.apple.com/auth/authorize`, `token-uri=https://appleid.apple.com/auth/token`, `jwk-set-uri=https://appleid.apple.com/auth/keys`, `user-name-attribute=sub`, `scope=openid,name,email`. 사용자 정보는 ID 토큰에서 읽는다(user-info-uri 없음) |

네이버 사용자 정보는 `{"resultcode":"00","response":{"id":...,"email":...,"name":...}}` 모양이다. `user-name-attribute=response`로 두고, `OAuth2UserService`에서 `response.id`를 제공자 사용자 id로 쓴다.

Apple은 세 가지를 더 챙긴다.

- **client_secret은 ES256 JWT다.** Apple 개발자 계정의 `.p8` 키로 서명한다. 헤더 `kid`는 Key ID, 클레임은 `iss`=Team ID, `sub`=Services ID(client id), `aud`=`https://appleid.apple.com`, `iat`, `exp`다. `exp`는 최대 6개월이고, 지나면 토큰 교환이 `invalid_client`로 실패한다. 설정 파일에 고정하지 말고 만료 전에 다시 만든다. Spring Security 6.4 이상이면 `RestClientAuthorizationCodeTokenResponseClient`의 parameters customizer에서 요청마다 `client_secret`을 넣을 수 있다.
- **`response_mode=form_post`.** `name`이나 `email` scope를 요청하면 Apple은 form POST로만 돌려보낸다. `DefaultOAuth2AuthorizationRequestResolver`의 authorization request customizer로 `response_mode=form_post`를 추가 파라미터에 넣는다. 이름은 첫 동의 때만 `user` 폼 필드(JSON)로 오고 ID 토큰에는 없다. 성공 핸들러에서 같은 요청의 `user` 파라미터를 읽어 저장한다. CSRF 보호를 켰다면 `/login/oauth2/code/*`를 CSRF 검사에서 뺀다.
- **SameSite 문제.** Apple의 POST는 `appleid.apple.com`에서 오는 cross-site 요청이다. 브라우저는 cross-site POST에 `SameSite=Lax` 쿠키를 보내지 않는다. 기본 `HttpSessionOAuth2AuthorizationRequestRepository`는 인가 요청을 세션에 두는데, 세션 쿠키(`JSESSIONID`)가 오지 않으니 `authorization_request_not_found`로 실패한다. 둘 중 하나로 고친다. 세션 쿠키를 `server.servlet.session.cookie.same-site=none`과 `server.servlet.session.cookie.secure=true`로 두거나, 인가 요청을 자기 쿠키(`SameSite=None; Secure; HttpOnly`, path `/login/oauth2/code`, 몇 분짜리)에 두는 `AuthorizationRequestRepository`를 직접 만든다. API가 JWT로 상태 없이 돌아가므로 쿠키 저장소를 권한다. 그러면 세션을 만들지 않아도 된다. Chrome은 SameSite 속성이 없는 막 만든 쿠키를 2분 동안 cross-site POST에도 보내 주기 때문에 Chrome에서만 우연히 통과할 수 있다. Safari로도 확인한다.

### 성공과 실패 핸들러

- `oauth2Login`의 `successHandler`(`AuthenticationSuccessHandler`)는 `(provider, 제공자 사용자 id)`로 사용자를 찾고, 없으면 만든다. 같은 이메일이 비밀번호나 다른 제공자로 이미 가입되어 있으면 계정을 잇지 않고 `/auth/oauth/callback?error=EMAIL_TAKEN`으로 보낸다.
- 1회용 코드는 32바이트 이상의 난수를 base64url로 쓴다. 해시만 저장하고 사용자 id, 만료 시각(60초), 인가 요청의 `binding`을 함께 둔다. `exchangeOAuthCode`는 조회와 삭제를 한 번에 해서(조건부 `DELETE`) 두 요청이 같은 코드를 동시에 써도 하나만 성공하게 한다. 없거나, 썼거나, 만료되었거나, `binding`이 다른 코드는 모두 400 `OAUTH_CODE_INVALID`다. 성공하면 `login`과 같은 JWT로 200 `AuthResponse`를 준다. `binding` 처리는 아래 "코드를 시작한 브라우저에 묶기" 절에 있다.
- `failureHandler`(`AuthenticationFailureHandler`)는 `OAuth2AuthenticationException`의 `error.errorCode`가 `access_denied`면 `OAUTH_CANCELLED`, 사용자 서비스가 던진 `EMAIL_TAKEN`이면 `EMAIL_TAKEN`, 그 밖에는(`authorization_request_not_found`, `invalid_state_parameter`, 제공자 오류) `OAUTH_FAILED`로 `/auth/oauth/callback?error=...`에 보낸다.
- `oauth2Login`을 켜면 인증이 필요한 요청을 로그인 페이지로 302 하는 진입점이 생긴다. "인증" 절의 401 `AuthenticationEntryPoint`를 `exceptionHandling`에 걸어 API가 계속 401 `ProblemDetail`을 주게 한다. `/api/v1/auth/oauth/token`은 `permitAll`이다.

### 코드를 시작한 브라우저에 묶기

1회용 코드만으로는 어느 브라우저가 로그인을 시작했는지 알 수 없다. 공격자는 자기 계정으로 동의해 받은 `/auth/oauth/callback?code=...`를 열지 않고 피해자에게 열게 할 수 있다. 그러면 피해자는 공격자 계정으로 로그인되고, 피해자가 넣는 배송지와 주문이 공격자 계정에 쌓인다. 이 공격을 login CSRF라고 한다. state는 제공자 왕복만 지키고, 백엔드가 프론트엔드로 보내는 마지막 302는 지키지 않는다.

그래서 Next.js가 `binding`을 만든다. `binding`은 32바이트 난수를 base64url로 쓴 43자 문자열이다. Next.js는 같은 값을 httpOnly 쿠키 `oauth_binding`(`SameSite=Lax`, 10분)에 두고 `/oauth2/authorization/{provider}?binding=...`로 보낸다. 콜백에서는 쿠키의 값을 `exchangeOAuthCode`에 보낸다. 쿠키가 없으면 교환하지 않고 `OAUTH_FAILED`로 끝낸다. 백엔드는 다음 네 가지를 한다.

1. 인가 요청에 `binding`을 보관한다. `DefaultOAuth2AuthorizationRequestResolver`를 감싸는 `OAuth2AuthorizationRequestResolver`를 만들고 `oauth2Login`의 `authorizationEndpoint`에 `authorizationRequestResolver`로 건다. 감싼 resolver가 만든 `OAuth2AuthorizationRequest`를 `OAuth2AuthorizationRequest.from(...)`으로 복사하고, `attributes`에 `binding` 쿼리 값을 넣는다. `additionalParameters`에는 넣지 않는다. `additionalParameters`는 제공자 인가 URL의 쿼리로 나가므로 `binding`이 제공자에게 간다. 감싼 `DefaultOAuth2AuthorizationRequestResolver`에는 위의 Apple용 authorization request customizer를 그대로 둔다.
2. `binding`이 없거나 `^[A-Za-z0-9_-]{43}$`에 맞지 않으면 인가 요청을 만들지 않는다. `addFilterBefore`로 `OAuth2AuthorizationRequestRedirectFilter` 앞에 둔 필터에서 400 `VALIDATION_FAILED` `ProblemDetail`을 주면 된다. 목 서버도 이렇게 답한다.
3. 성공 핸들러에서 `binding`을 읽어 코드에 묶는다. `OAuth2LoginAuthenticationFilter`는 인증 전에 `AuthorizationRequestRepository.removeAuthorizationRequest`로 인가 요청을 꺼내고 지운다. 그래서 성공 핸들러가 저장소를 다시 읽으면 비어 있다. 직접 만든 `AuthorizationRequestRepository`의 `removeAuthorizationRequest`가 꺼낸 인가 요청을 `HttpServletRequest` 속성에 남기고, 성공 핸들러가 같은 요청에서 그 속성의 `attributes`를 읽는다. 위 SameSite 문제 때문에 만드는 쿠키 저장소라면 `attributes`도 쿠키에 직렬화한다. 성공 핸들러는 코드 해시와 함께 `binding`을 저장한다.
4. 교환할 때 상수 시간으로 비교하고, 틀리면 코드를 버린다. `OAuthTokenRequest`의 `binding`은 필수이고, 빠지거나 형식이 틀리면 다른 본문처럼 400 `VALIDATION_FAILED`다. 코드를 조건부 `DELETE`로 먼저 꺼내고 나서 `MessageDigest.isEqual`로 저장한 `binding`과 비교한다. `String.equals`는 앞에서부터 다른 글자를 만나면 멈추므로 쓰지 않는다. 다르면 400 `OAUTH_CODE_INVALID`다. 코드는 이미 지웠으므로 맞는 `binding`으로 다시 보내도 같은 오류다.

목 서버의 `mock-server/oauth.ts`가 이 규칙을 그대로 따른다. e2e 테스트 `oauth: a code started in another browser is rejected (login CSRF)`가 다른 브라우저에서 연 코드를 거절하는지 확인한다.

### 콘솔에 등록할 redirect URI

| 제공자 | 등록할 주소 |
| --- | --- |
| Google | `https://commerce.cheotmadi.app/login/oauth2/code/google`, `http://localhost:3000/login/oauth2/code/google` |
| 네이버 | `https://commerce.cheotmadi.app/login/oauth2/code/naver`, `http://localhost:3000/login/oauth2/code/naver` |
| Apple | `https://commerce.cheotmadi.app/login/oauth2/code/apple`. Services ID의 도메인에 `commerce.cheotmadi.app`도 넣는다 |

Apple은 `localhost`와 `http` 주소를 받지 않는다. Apple 로그인은 `npm run dev:all`(목 서버 포함) 또는 `npm run dev:tunnel:fe`(백엔드는 `API_BASE_URL`)로 띄운 `https://commerce.cheotmadi.app`에서 시험한다.

### 목 서버와 다른 점

목 서버는 제공자 역할까지 한다. `/oauth2/authorization/{provider}`가 제공자로 302 하지 않고 가짜 동의 화면을 바로 보여 준다. 동의 화면이 같은 사이트에 있으므로 Apple의 form POST도 same-site 요청이 되어, 위의 SameSite 문제는 목 서버로 재현되지 않는다. 실제 Apple로 확인한다.

## 장바구니

- `setCartItem`은 수량을 더하지 않고 지정한다. 같은 요청을 여러 번 받아도 결과가 같다.
- `quantity`가 1보다 작거나 `maxPerOrder`보다 크면 400, `stockQuantity`보다 크면 409 `OUT_OF_STOCK`, 상품이 없으면 404다.
- `CartItem.maxQuantity`는 응답을 만들 때의 `min(stockQuantity, maxPerOrder)`다. 재고가 0이면 0이다. 장바구니 수량은 재고를 잡지 않으므로, 다른 주문이 재고를 가져가면 다음 응답에서 `maxQuantity`가 `quantity`보다 작아질 수 있다. 그래도 `quantity`는 그대로 둔다.
- 프론트엔드는 `maxQuantity`에서 수량 버튼을 멈춘다. 그 사이 재고가 줄면 `setCartItem`의 409 `OUT_OF_STOCK`이 여전히 마지막 검사다.
- `removeCartItem`은 항목이 없어도 200과 현재 장바구니를 준다.
- 두 요청 모두 변경 후 장바구니 전체를 돌려준다.
- 항목은 처음 담은 순서대로 준다. 수량을 바꿔도 순서는 그대로다.
- 사용자마다 `cart` 행을 하나 두고 `setCartItem`, `removeCartItem`, `createOrder`가 모두 이 행을 `SELECT ... FOR UPDATE`로 잠근다. 주문이 읽는 장바구니와 비우는 장바구니가 같아진다.

금액은 서버가 계산한다. 프론트엔드는 계산하지 않는다.

| 필드 | 계산 |
| --- | --- |
| `lineTotal` | `unitPrice × quantity`. `unitPrice`는 현재 상품 가격이다 |
| `subtotal` | `lineTotal`의 합 |
| `freeShippingThreshold` | 무료 배송 기준 금액. 지금은 50,000. 설정값 하나에서 읽고 `shippingFee` 계산에도 같은 값을 쓴다. 프론트엔드는 이 값으로 안내 문구를 만든다 |
| `shippingFee` | `subtotal`이 0이거나 `freeShippingThreshold` 이상이면 0, 아니면 3,000 |
| `total` | `subtotal + shippingFee` |
| `itemCount` | `quantity`의 합 |

주문을 만들 때 이 값과 상품명, 가격, 썸네일을 주문에 복사해 둔다. 나중에 상품 가격이 바뀌어도 주문 금액은 바뀌지 않는다.

## 주문 생성과 Idempotency-Key

키는 사용자별로 유일하다. 테이블은 다음과 같다(PostgreSQL 기준).

```sql
create table idempotency_record (
    user_id         bigint      not null,
    idempotency_key uuid        not null,
    operation       varchar(20) not null, -- CREATE_ORDER, CONFIRM_PAYMENT
    request_hash    char(64)    not null, -- 요청 본문의 SHA-256 16진수. CONFIRM_PAYMENT는 orderId도 넣는다
    order_id        bigint,
    created_at      timestamptz not null default now(),
    primary key (user_id, idempotency_key)
);
```

`request_hash`는 파싱한 요청 DTO를 같은 `ObjectMapper`로 다시 직렬화한 바이트의 SHA-256이다. 행은 24시간 넘게 보관한다.

`createOrder`는 다음 순서로 한 트랜잭션(`@Transactional`) 안에서 처리한다.

1. `insert into idempotency_record (...) values (...) on conflict (user_id, idempotency_key) do nothing`을 실행한다. 같은 키의 다른 트랜잭션이 진행 중이면 이 문장은 그 트랜잭션이 끝날 때까지 기다린다.
2. 넣은 행이 0개면 기존 행을 읽는다. `operation`과 `request_hash`가 같으면 `order_id`의 주문을 200으로 준다. 다르면 422 `IDEMPOTENCY_KEY_REUSED`를 준다. 여기서 끝난다.
3. 사용자의 `cart` 행을 `SELECT ... FOR UPDATE`로 잠그고 항목을 읽는다. 항목이 없으면 409 `CART_EMPTY`로 롤백한다.
4. 항목마다 상품 id 오름차순으로 재고를 예약한다(아래 "재고 예약"). 하나라도 실패하면 409 `OUT_OF_STOCK`으로 롤백한다.
5. 주문을 `PENDING_PAYMENT`로, `payment_due_at = now() + 30분`으로 넣고 주문 항목을 복사해 넣는다.
6. `idempotency_record.order_id`를 채운다.
7. 장바구니 항목을 지운다.
8. 커밋하고 201을 준다.

3과 4에서 롤백하면 1에서 넣은 키 행도 사라진다. 그래서 실패한 요청의 키로 다시 보내면 처음부터 다시 처리한다. `Checkout.tla`의 `CreateOrder`도 실패하면 아무것도 남기지 않는다.

## 재고 예약

재고는 읽고 나서 쓰지 않는다. 조건부 UPDATE 한 문장으로 확인과 차감을 같이 한다.

```sql
update product
   set stock_quantity = stock_quantity - :quantity
 where id = :productId
   and stock_quantity >= :quantity
```

- 바뀐 행이 0개면 재고가 부족하다. 트랜잭션 전체를 롤백한다.
- 여러 상품은 상품 id 오름차순으로 갱신한다. 두 주문이 같은 상품들을 반대 순서로 잠가 교착되는 일을 막는다.
- `check (stock_quantity >= 0)` 제약을 마지막 방어선으로 둔다.
- 취소와 만료는 상태를 바꾸는 트랜잭션 안에서 `stock_quantity = stock_quantity + :quantity`로 재고를 돌려준다.
- `SHIPPED`, `DELIVERED` 주문의 재고는 돌려주지 않는다.

## 주문 상태

| 상태 | `allowedActions` | 다음 상태 | 누가 바꾸나 |
| --- | --- | --- | --- |
| `PENDING_PAYMENT` | `[PAY, CANCEL]` | `PAID`, `CANCELLED` | 사용자(`confirmPayment`, `cancelOrder`), 만료 작업 |
| `PAID` | `[CANCEL]` | `CANCELLED`(토스 환불), `SHIPPED` | 사용자(`cancelOrder`), 관리자 |
| `SHIPPED` | `[]` | `DELIVERED` | 관리자 |
| `DELIVERED` | `[]` | 없음 | |
| `CANCELLED` | `[]` | 없음 | |

`allowedActions`와 상태 검사는 같은 값에서 나온다.

`OrderStatus` enum이 상태마다 허용 행동 목록을 속성으로 가진다. 응답의 `allowedActions`와 결제, 취소 요청의 상태 검사가 모두 이 속성을 읽는다. 위 표가 그 값이다.

결제, 취소, 만료는 주문 행을 잠그고 처리한다. 같은 주문에 세 요청이 동시에 와도 하나씩 처리된다.

주문 조회 메서드에 `@Lock(LockModeType.PESSIMISTIC_WRITE)`를 붙이고, 주문 id와 사용자 id로 함께 조회한다. 남의 주문은 찾지 못하므로 404가 된다.

- `startPaymentCheckout`은 `PENDING_PAYMENT`이고 `payment_due_at > now()`일 때만 200이고, 상태를 바꾸지 않는다.
- `confirmPayment`: 처리 순서, 토스 호출, 멱등 규칙은 "토스페이먼츠 결제" 절에 있다. 승인되면 `PAID`, `paid_at`과 `payment` 행을 쓴다. 이미 같은 `paymentKey`로 `PAID`면 200과 현재 주문이다. 그 밖의 상태는 409 `ORDER_NOT_PAYABLE`이다.
  - `Idempotency-Key`가 없거나 UUID가 아니거나, `paymentKey`가 비었거나 200자를 넘거나, `tossOrderId`가 형식에 맞지 않거나, `amount`가 0 이상의 정수가 아니면 400 `VALIDATION_FAILED`다.
  - 409와 422로 끝나면 롤백하므로 키 행이 남지 않는다. 같은 키로 다시 보내면 처음부터 처리한다.
- `cancelOrder`: `CANCELLED`면 200과 현재 주문을 준다. `PENDING_PAYMENT`나 `PAID`면 `CANCELLED`, `cancelled_at`을 쓰고 재고를 돌려준다. `PAID`였다면 먼저 토스 결제 취소 API로 환불하고, 환불이 실패하면 아무것도 바꾸지 않는다("결제한 주문 취소와 환불"). `SHIPPED`, `DELIVERED`는 409 `ORDER_NOT_CANCELLABLE`이다.
- 다른 사용자의 주문은 잠그기 전 조회에서 걸러 404를 준다.
- `paymentDueAt`은 `PENDING_PAYMENT`일 때만 값이 있고 그 밖에는 `null`이다.

## 토스페이먼츠 결제

결제는 토스페이먼츠 결제위젯(주문서형 결제, SDK v2)으로 한다. 브라우저는 토스 결제창에서 결제를 인증만 하고, 돈을 실제로 옮기는 승인은 백엔드가 시크릿 키로 한다. 프론트엔드는 토스 API를 부르지 않는다.

1. 결제 화면을 열면 Next.js 서버가 `startPaymentCheckout`을 부른다. 위젯은 응답의 `clientKey`, `customerKey`, `amount`로 그려진다.
2. 구매자가 결제하면 위젯이 `requestPayment`에 `tossOrderId`, `orderName`, `customerEmail`, `customerName`, `successUrl`, `failUrl`을 넘긴다. 두 주소는 화면 origin 기준 절대 주소(`{origin}/orders/{orderId}/payment/success`, `.../fail`)다. 터널 주소에서도 그대로 돌아온다.
3. 토스가 `successUrl?paymentType=NORMAL&orderId=...&paymentKey=...&amount=...`로 돌려보낸다. Next.js Route Handler가 `confirmPayment`를 `{paymentKey, tossOrderId, amount}`로 부른다. `Idempotency-Key`는 `paymentKey`에서 만든 UUID v5라서, 구매자가 이 주소를 새로 고치면 같은 키가 다시 온다.
4. 결제창을 닫거나 인증이 실패하면 토스가 `failUrl?code=...&message=...`로 보낸다. 이 경우 백엔드는 아무 요청도 받지 않는다. `PAY_PROCESS_CANCELED`는 구매자가 취소한 것이다.

### 참고한 토스 문서

- 주문서형 결제 연동: https://docs.tosspayments.com/guides/v2/payment-widget/integration
- JavaScript SDK(주문서형): https://docs.tosspayments.com/sdk/v2/js/payment-widget
- 결제 승인, 조회, 취소 API와 Payment 객체: https://docs.tosspayments.com/reference
- 인증 헤더와 멱등키: https://docs.tosspayments.com/reference/using-api/authorization
- API 키: https://docs.tosspayments.com/reference/using-api/api-keys
- 코어 API 에러 코드: https://docs.tosspayments.com/reference/error-codes
- SDK 에러 코드: https://docs.tosspayments.com/sdk/v2/error-codes
- 결제 취소: https://docs.tosspayments.com/guides/v2/cancel-payment
- 테스트 환경과 에러 재현 헤더: https://docs.tosspayments.com/guides/v2/get-started/environment
- LLM Quick Reference(금액 검증, 키 노출 규칙): https://docs.tosspayments.com/guides/v2/get-started/llms-quick-reference
- 문서용 공개 테스트 키가 든 공식 샘플: https://github.com/tosspayments/tosspayments-sample

### 키

- 키는 "주문서형, 결제창형 연동 키"를 쓴다. 클라이언트 키는 `test_gck_` 또는 `live_gck_`, 시크릿 키는 `test_gsk_` 또는 `live_gsk_`로 시작한다. API 개별 연동 키(`test_ck_`, `test_sk_`)와 섞으면 위젯이 `NOT_SUPPORTED_API_INDIVIDUAL_KEY`로 실패한다.
- 두 키 모두 백엔드 설정에만 둔다. `@ConfigurationProperties(prefix = "toss")` 클래스에 `toss.client-key`, `toss.secret-key`를 두고 값은 환경 변수(`TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY`)에서 읽는다. 클라이언트 키는 `startPaymentCheckout` 응답으로만 나간다. 그래서 키를 바꿀 때 프론트엔드를 다시 배포하지 않는다.
- 시크릿 키는 백엔드 밖으로 나가지 않는다. 응답, 로그, 오류 `detail`, 저장소에 넣지 않는다. 토스 SDK는 브라우저에서 시크릿 키를 보면 `INSECURE_KEY_USAGE`로 거부한다.
- 인증 헤더는 `Authorization: Basic ` 뒤에 "시크릿 키와 콜론(`:`)"을 base64로 인코딩한 값이다. 콜론을 빠뜨리면 `UNAUTHORIZED_KEY`가 온다. 비밀번호 자리가 비었다는 뜻의 콜론이다. 인코딩할 때 UTF-8 BOM이 끼면 결과가 `77u/`로 시작하므로 BOM 없이 인코딩한다.
- 계약 전 개발에는 토스 문서용 공개 테스트 키를 쓸 수 있다. 클라이언트 키 `test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm`, 시크릿 키 `test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6`이다. 누구나 쓰는 키라서 같은 `tossOrderId`를 다른 사람이 이미 썼을 수 있다. 개발자센터에서 받은 내 테스트 키로 바꾸면 결제 내역도 내 개발자센터에 남는다. 문서용 키로는 가상계좌를 시험할 수 없다.
- 시크릿 키로 운영 환경 IP만 허용하려면 개발자센터의 API 키 접근 정책을 쓴다.

### startPaymentCheckout

상태를 바꾸지 않는 조회다. `PENDING_PAYMENT`가 아니거나 기한이 지났으면 409 `ORDER_NOT_PAYABLE`이다.

| 필드 | 만드는 법 |
| --- | --- |
| `clientKey` | `toss.client-key` |
| `customerKey` | 사용자마다 한 번 만든 UUID를 사용자 행에 저장해 계속 쓴다. 이메일, 전화번호, 일련번호처럼 추측할 수 있는 값을 쓰지 않는다. 토스 규칙은 영문 대소문자, 숫자, `-`, `_`, `=`, `.`, `@`로 된 문자열이다 |
| `tossOrderId` | 주문마다 한 번 만들어 주문 행에 저장한다. `^[A-Za-z0-9_-]{6,64}# 백엔드 구현 가이드

이 문서는 `contract/openapi.yaml`을 Spring Boot(Kotlin)로 구현할 때 지킬 규칙을 모은 참조 문서다. 계약과 이 문서가 다르면 계약이 맞다. 규칙마다 그 규칙을 검사하는 TLA+ 속성을 마지막 표에 적었다. 명세는 `spec/tla/`에 있고 `bash scripts/verify-specs.sh`가 검사한다.

## 엔드포인트

모든 경로는 `/api/v1` 아래에 있다. 오류는 모두 `application/problem+json`이고 `code`로 구분한다.

| 메서드 | 경로 | operationId | 인증 | 성공 | 오류 `code` |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/signup` | `signup` | 없음 | 201 `AuthResponse` | 400 `VALIDATION_FAILED`, 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | `login` | 없음 | 200 `AuthResponse` | 400 `VALIDATION_FAILED`, 401 `INVALID_CREDENTIALS` |
| POST | `/auth/oauth/token` | `exchangeOAuthCode` | 없음 | 200 `AuthResponse` | 400 `OAUTH_CODE_INVALID` 또는 `VALIDATION_FAILED` |
| GET | `/me` | `getMe` | Bearer | 200 `User` | 401 `UNAUTHORIZED` |
| GET | `/categories` | `listCategories` | 없음 | 200 `Category[]` | 500 `INTERNAL_ERROR` |
| GET | `/products` | `listProducts` | 없음 | 200 `ProductPage` | 400 `VALIDATION_FAILED` |
| GET | `/products/{productId}` | `getProduct` | 없음 | 200 `ProductDetail` | 404 `NOT_FOUND` |
| GET | `/cart` | `getCart` | Bearer | 200 `Cart` | 401 `UNAUTHORIZED` |
| PUT | `/cart/items/{productId}` | `setCartItem` | Bearer | 200 `Cart` | 400 `VALIDATION_FAILED`, 401, 404 `NOT_FOUND`, 409 `OUT_OF_STOCK` |
| DELETE | `/cart/items/{productId}` | `removeCartItem` | Bearer | 200 `Cart` | 401 `UNAUTHORIZED` |
| GET | `/orders` | `listOrders` | Bearer | 200 `OrderPage` | 401 `UNAUTHORIZED` |
| POST | `/orders` | `createOrder` | Bearer, `Idempotency-Key` | 201 `Order`, 재전송이면 200 `Order` | 400, 401, 409 `CART_EMPTY` 또는 `OUT_OF_STOCK`, 422 `IDEMPOTENCY_KEY_REUSED` |
| GET | `/orders/{orderId}` | `getOrder` | Bearer | 200 `Order` | 401, 404 `NOT_FOUND` |
| POST | `/orders/{orderId}/payment/checkout` | `startPaymentCheckout` | Bearer | 200 `PaymentCheckout` | 401, 404, 409 `ORDER_NOT_PAYABLE` |
| POST | `/orders/{orderId}/payment/confirm` | `confirmPayment` | Bearer, `Idempotency-Key` | 200 `Order` | 400, 401, 404, 409 `ORDER_NOT_PAYABLE` 또는 `PAYMENT_REJECTED`, 422 `PAYMENT_AMOUNT_MISMATCH` 또는 `IDEMPOTENCY_KEY_REUSED` |
| POST | `/orders/{orderId}/cancel` | `cancelOrder` | Bearer | 200 `Order` | 401, 404, 409 `ORDER_NOT_CANCELLABLE` |

브라우저는 백엔드를 직접 부르지 않는다. Next.js 서버만 부르므로 CORS 설정은 필요 없다. 결제의 토스 API 호출도 백엔드만 한다("토스페이먼츠 결제" 절). 예외는 소셜 로그인의 브라우저 경로 두 개(`/oauth2/authorization/{provider}`, `/login/oauth2/code/{provider}`)다. 이것도 브라우저는 프론트엔드 도메인으로 오고, Next.js가 백엔드로 프록시한다. "소셜 로그인" 절을 본다.

## 값 형식

| 값 | 규칙 |
| --- | --- |
| 금액 | `Money { amount, currency }`. `amount`는 원 단위 정수(Kotlin `Long`, DB `bigint`), `currency`는 항상 `"KRW"`다. `Double`과 `BigDecimal` 소수 연산을 쓰지 않는다 |
| 시각 | ISO-8601 문자열에 오프셋을 붙인다. 예 `2026-11-24T10:00:00+09:00`. DTO 필드는 `OffsetDateTime`, DB는 `timestamptz`다. 숫자 타임스탬프로 보내지 않는다 |
| 빈 값 | `paymentDueAt`, `paidAt`, `cancelledAt`, `payment`는 값이 없으면 `null`로 보낸다. `payment.receiptUrl`도 토스가 주지 않으면 `null`이다 |
| id | `Long`. 경로의 id가 1보다 작거나 숫자가 아니면 400 `VALIDATION_FAILED` |
| `stockStatus` | `stockQuantity`가 10 이상이면 `IN_STOCK`, 1에서 9면 `LOW_STOCK`, 0이면 `SOLD_OUT` |

## 페이지

목록 응답은 Spring Data `PagedModel` 형식이다.

설정 클래스 하나에 `@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)`를 붙인다.

이 설정이 있으면 컨트롤러가 돌려준 `Page<T>`가 다음 JSON이 된다.

```json
{ "content": [], "page": { "size": 20, "number": 0, "totalElements": 45, "totalPages": 3 } }
```

- `page`는 0부터 센다. 프론트엔드는 URL의 `?page=N`(1부터)을 `N-1`로 바꿔 보낸다.
- `size`는 기본 20, 최소 1, 최대 60이다. 범위 밖이면 값을 잘라 쓰지 않고 400 `VALIDATION_FAILED`를 준다.
- 범위를 넘는 `page`는 200, 빈 `content`, 정상 `page` 메타데이터다.
- 컨트롤러 인자로 `Pageable`을 받지 않는다. `PageableHandlerMethodArgumentResolver`가 `sort=NEWEST`를 정렬 속성 이름으로 읽어 오류가 난다. `page`, `size`, `sort`를 `@RequestParam`으로 받고 `PageRequest.of(page, size, sort)`를 직접 만든다.

`listProducts` 컨트롤러는 다섯 값을 `@RequestParam`으로 받는다.

- `page`: 기본 0, `@Min(0)`
- `size`: 기본 20, `@Min(1)`, `@Max(60)`
- `category`: 선택
- `q`: 선택, `@Size(max = 100)`. 앞뒤 공백을 지우고 빈 문자열이면 없는 값으로 본다.
- `sort`: 기본 `NEWEST`, `ProductSort` enum

이 값으로 `PageRequest.of(page, size, sort)`를 만들어 조회하고 `Page<ProductSummary>`를 돌려준다.

정렬은 항상 마지막에 `id DESC`를 붙인다. 동점 기준이 없으면 같은 상품이 두 페이지에 나오거나 어느 페이지에도 나오지 않는다.

| 목록 | `sort` | `ORDER BY` |
| --- | --- | --- |
| `listProducts` | `NEWEST` (기본) | `created_at DESC, id DESC` |
| `listProducts` | `PRICE_ASC` | `price ASC, id DESC` |
| `listProducts` | `PRICE_DESC` | `price DESC, id DESC` |
| `listOrders` | 없음 | `created_at DESC, id DESC` |

필터 규칙은 다음과 같다.

- `q`는 앞뒤 공백을 빼고, 빈 문자열이면 무시한다. 상품명 부분 일치이고 대소문자를 구분하지 않는다. `%`, `_`, `\`는 이스케이프한다. 101자 이상이면 400이다.
- `category`는 `Category.slug`다. 없는 slug면 200과 빈 페이지를 준다.
- 정렬 enum에 없는 `sort` 값이면 400이다.

## 오류 응답

오류 본문은 Spring `ProblemDetail`에 `code`와 `errors` 속성을 더한 것이다. `PAYMENT_REJECTED`에는 토스 오류 코드인 `tossCode` 속성도 넣는다.

`ProblemDetail.forStatusAndDetail(status, detail)`로 만들고 `title`에 상태 코드의 reason phrase를 넣는다. `setProperty("code", ...)`로 `ErrorCode` 이름을 넣고, 필드 오류가 있으면 `setProperty("errors", ...)`로 `FieldError` 목록을 넣는다. 모든 오류 응답을 이 함수 하나로 만든다.

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "입력값을 확인해 주세요.",
  "code": "VALIDATION_FAILED",
  "errors": [{ "field": "shippingAddress.phone", "message": "휴대폰 번호 형식이 아닙니다." }]
}
```

- `detail`과 `errors[].message`는 사용자에게 그대로 보이는 한국어 문장이다. 예외 메시지, SQL, 스택 트레이스를 넣지 않는다.
- `errors[].field`는 요청 JSON 경로다. `@Valid @RequestBody`가 만든 `BindingResult.fieldErrors[].field`가 이미 `shippingAddress.phone` 형식이다.
- `@RestControllerAdvice` 클래스가 `ResponseEntityExceptionHandler`를 상속한다. `handleMethodArgumentNotValid`와 `handleHandlerMethodValidationException`을 재정의해 `VALIDATION_FAILED`와 `errors`를 넣는다. 빠진 `Idempotency-Key` 헤더, 형식이 틀린 JSON, 숫자가 아닌 `page`도 같은 400이다.
- `handleExceptionInternal`도 재정의해, `code`가 없는 `ProblemDetail`에 상태별 기본 `code`를 넣는다. 400은 `VALIDATION_FAILED`, 404는 `NOT_FOUND`, 그 밖은 `INTERNAL_ERROR`다.
- 처리하지 못한 예외는 500 `INTERNAL_ERROR`다.

| `code` | 상태 | 언제 |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | 요청 본문, 쿼리, 헤더, 경로 값이 계약에 맞지 않는다 |
| `UNAUTHORIZED` | 401 | 토큰이 없거나, 서명이 틀리거나, 만료되었다 |
| `INVALID_CREDENTIALS` | 401 | 로그인 이메일이나 비밀번호가 틀렸다 |
| `NOT_FOUND` | 404 | 자원이 없다. 다른 사용자의 주문도 404다 |
| `EMAIL_TAKEN` | 409 | 가입한 이메일이다 |
| `OUT_OF_STOCK` | 409 | 지정 수량이나 주문 수량이 재고보다 많다 |
| `CART_EMPTY` | 409 | 빈 장바구니로 주문했다 |
| `ORDER_NOT_PAYABLE` | 409 | `startPaymentCheckout`이나 `confirmPayment`를 받았는데 `PENDING_PAYMENT`가 아니거나 결제 기한이 지났다 |
| `PAYMENT_AMOUNT_MISMATCH` | 422 | `confirmPayment`의 `amount`나 `tossOrderId`가 주문과 다르다. 토스를 부르지 않는다 |
| `PAYMENT_REJECTED` | 409 | 토스가 승인을 거절했거나 입금을 기다리는 결제수단이다. `detail`은 토스 메시지, `tossCode`는 토스 코드다 |
| `ORDER_NOT_CANCELLABLE` | 409 | `SHIPPED`나 `DELIVERED`다 |
| `IDEMPOTENCY_KEY_REUSED` | 422 | 같은 키를 다른 요청 본문, 다른 주문, 다른 operation으로 보냈다 |
| `OAUTH_CODE_INVALID` | 400 | 소셜 로그인 1회용 코드가 없거나, 이미 썼거나, 60초가 지났다 |
| `INTERNAL_ERROR` | 500 | 그 밖의 서버 오류 |

## 인증

- `login`과 `signup`은 JWT `accessToken`, 초 단위 `expiresIn`, `user`를 준다. `signup`은 가입과 동시에 로그인된 토큰을 준다. 리프레시 토큰은 계약에 없다.
- 요청은 `Authorization: Bearer <accessToken>`으로 온다. `spring-boot-starter-oauth2-resource-server`의 `oauth2ResourceServer { jwt { } }`로 검증한다. HS256이면 `NimbusJwtDecoder.withSecretKey(key).build()`를 쓴다. `sub`에 사용자 id를 넣는다.
- 401 본문도 `ProblemDetail`과 `code: UNAUTHORIZED`다. 같은 `AuthenticationEntryPoint`를 `exceptionHandling`과 `oauth2ResourceServer` 양쪽에 건다. 그러지 않으면 만료 토큰에 본문 없는 401이 나간다.
- 비밀번호는 `BCryptPasswordEncoder`로 저장한다. 없는 이메일과 틀린 비밀번호는 같은 401 `INVALID_CREDENTIALS`와 같은 `detail`을 준다.
- 이메일은 소문자로 바꿔 저장하고 비교한다. 유일 제약을 건다.

## 소셜 로그인 (Google, Apple, 네이버)

Spring Security `oauth2Login`의 기본 경로를 그대로 쓴다. 브라우저는 프론트엔드 도메인만 본다.

1. 로그인 화면의 링크가 `/auth/oauth/{provider}?next=...`(Next.js)로 간다. Next.js는 `next`와 새 `binding`을 httpOnly 쿠키에 넣고 `/oauth2/authorization/{provider}?binding=...`로 302 한다.
2. Next.js가 `/oauth2/*`와 `/login/oauth2/*`를 `API_BASE_URL`로 프록시한다. 백엔드는 state와 `binding`을 인가 요청과 함께 저장하고 제공자 동의 화면으로 302 한다.
3. 제공자가 `{프론트엔드 origin}/login/oauth2/code/{provider}`로 돌려보낸다. Apple은 form POST로 온다. Next.js가 이것도 백엔드로 프록시한다.
4. 성공 핸들러가 사용자를 찾거나 만들고, `binding`에 묶은 1회용 코드를 발급해 `/auth/oauth/callback?code=...`로 302 한다. 실패 핸들러는 `/auth/oauth/callback?error={OAuthErrorCode}`로 302 한다. `Location`은 프론트엔드 상대 경로나 프론트엔드 origin의 절대 URL이다.
5. Next.js 서버가 쿠키의 `binding`과 코드를 `exchangeOAuthCode`(`POST /api/v1/auth/oauth/token`)에 `{code, binding}`으로 보내 `AuthResponse`로 바꾸고, 비밀번호 로그인과 같은 `session` 쿠키를 만든다.

액세스 토큰은 URL에 실리지 않는다. 1회용 코드만 URL에 실리고, 60초 안에 한 번만 쓸 수 있다.

### 프록시가 보내는 헤더

`server.forward-headers-strategy=framework`를 켠다. 그러면 `ForwardedHeaderFilter`가 `{baseUrl}`을 프론트엔드 origin으로 만들고, `redirect_uri`가 `{프론트엔드 origin}/login/oauth2/code/{registrationId}`가 된다. Next.js 프록시가 실제로 보내는 값은 다음과 같다. echo 서버를 백엔드로 두고 `next start`, `next dev`, Cloudflare 터널에서 확인했다.

| 헤더 | 값 |
| --- | --- |
| `Host` | 백엔드 주소. Next.js가 바꾼다 |
| `X-Forwarded-Host` | 브라우저가 보낸 `Host`. 포트도 들어 있다(`localhost:3000`) |
| `X-Forwarded-Proto` | 앞단 프록시가 보낸 값을 그대로 넘긴다. Cloudflare 터널은 `https`를 보낸다. 로컬 `http://localhost:3000`에서는 없으므로 `http`가 된다 |
| `X-Forwarded-Port` | 보내지 않는다. 포트는 `X-Forwarded-Host`에서 읽힌다 |
| `Cookie`, 요청 본문 | 그대로 넘긴다. POST 본문도 넘긴다 |

응답의 `Set-Cookie`(여러 개)와 `Location`은 바꾸지 않고 브라우저에 돌려준다. 302를 따라가지 않는다. 운영에서 Next.js 앞에 TLS를 끝내는 프록시를 둘 때는 그 프록시가 `X-Forwarded-Proto: https`를 보내야 한다. `ForwardedHeaderFilter`는 누가 보낸 헤더든 믿으므로 백엔드는 Next.js만 닿게 둔다.

`ForwardedHeaderFilter`는 상대 경로 redirect를 `X-Forwarded-Host` 기준 절대 URL로 바꾼다. `/auth/oauth/callback?code=...`가 `https://commerce.cheotmadi.app/auth/oauth/callback?code=...`가 되어도 브라우저는 같은 곳으로 가므로 괜찮다.

### 등록 정보

registration id는 `google`, `apple`, `naver`다. 계약의 `OAuthProvider` 값과 같다.

| 제공자 | 설정 |
| --- | --- |
| Google | Spring이 아는 제공자다. `spring.security.oauth2.client.registration.google.client-id`, `client-secret`, `scope=openid,profile,email`만 넣는다 |
| 네이버 | 직접 등록한다. `spring.security.oauth2.client.provider.naver.authorization-uri=https://nid.naver.com/oauth2.0/authorize`, `token-uri=https://nid.naver.com/oauth2.0/token`, `user-info-uri=https://openapi.naver.com/v1/nid/me`, `user-name-attribute=response`. registration에는 `authorization-grant-type=authorization_code`, `client-authentication-method=client_secret_post`, `redirect-uri={baseUrl}/login/oauth2/code/{registrationId}`를 넣는다 |
| Apple | 직접 등록한다. `authorization-uri=https://appleid.apple.com/auth/authorize`, `token-uri=https://appleid.apple.com/auth/token`, `jwk-set-uri=https://appleid.apple.com/auth/keys`, `user-name-attribute=sub`, `scope=openid,name,email`. 사용자 정보는 ID 토큰에서 읽는다(user-info-uri 없음) |

네이버 사용자 정보는 `{"resultcode":"00","response":{"id":...,"email":...,"name":...}}` 모양이다. `user-name-attribute=response`로 두고, `OAuth2UserService`에서 `response.id`를 제공자 사용자 id로 쓴다.

Apple은 세 가지를 더 챙긴다.

- **client_secret은 ES256 JWT다.** Apple 개발자 계정의 `.p8` 키로 서명한다. 헤더 `kid`는 Key ID, 클레임은 `iss`=Team ID, `sub`=Services ID(client id), `aud`=`https://appleid.apple.com`, `iat`, `exp`다. `exp`는 최대 6개월이고, 지나면 토큰 교환이 `invalid_client`로 실패한다. 설정 파일에 고정하지 말고 만료 전에 다시 만든다. Spring Security 6.4 이상이면 `RestClientAuthorizationCodeTokenResponseClient`의 parameters customizer에서 요청마다 `client_secret`을 넣을 수 있다.
- **`response_mode=form_post`.** `name`이나 `email` scope를 요청하면 Apple은 form POST로만 돌려보낸다. `DefaultOAuth2AuthorizationRequestResolver`의 authorization request customizer로 `response_mode=form_post`를 추가 파라미터에 넣는다. 이름은 첫 동의 때만 `user` 폼 필드(JSON)로 오고 ID 토큰에는 없다. 성공 핸들러에서 같은 요청의 `user` 파라미터를 읽어 저장한다. CSRF 보호를 켰다면 `/login/oauth2/code/*`를 CSRF 검사에서 뺀다.
- **SameSite 문제.** Apple의 POST는 `appleid.apple.com`에서 오는 cross-site 요청이다. 브라우저는 cross-site POST에 `SameSite=Lax` 쿠키를 보내지 않는다. 기본 `HttpSessionOAuth2AuthorizationRequestRepository`는 인가 요청을 세션에 두는데, 세션 쿠키(`JSESSIONID`)가 오지 않으니 `authorization_request_not_found`로 실패한다. 둘 중 하나로 고친다. 세션 쿠키를 `server.servlet.session.cookie.same-site=none`과 `server.servlet.session.cookie.secure=true`로 두거나, 인가 요청을 자기 쿠키(`SameSite=None; Secure; HttpOnly`, path `/login/oauth2/code`, 몇 분짜리)에 두는 `AuthorizationRequestRepository`를 직접 만든다. API가 JWT로 상태 없이 돌아가므로 쿠키 저장소를 권한다. 그러면 세션을 만들지 않아도 된다. Chrome은 SameSite 속성이 없는 막 만든 쿠키를 2분 동안 cross-site POST에도 보내 주기 때문에 Chrome에서만 우연히 통과할 수 있다. Safari로도 확인한다.

### 성공과 실패 핸들러

- `oauth2Login`의 `successHandler`(`AuthenticationSuccessHandler`)는 `(provider, 제공자 사용자 id)`로 사용자를 찾고, 없으면 만든다. 같은 이메일이 비밀번호나 다른 제공자로 이미 가입되어 있으면 계정을 잇지 않고 `/auth/oauth/callback?error=EMAIL_TAKEN`으로 보낸다.
- 1회용 코드는 32바이트 이상의 난수를 base64url로 쓴다. 해시만 저장하고 사용자 id, 만료 시각(60초), 인가 요청의 `binding`을 함께 둔다. `exchangeOAuthCode`는 조회와 삭제를 한 번에 해서(조건부 `DELETE`) 두 요청이 같은 코드를 동시에 써도 하나만 성공하게 한다. 없거나, 썼거나, 만료되었거나, `binding`이 다른 코드는 모두 400 `OAUTH_CODE_INVALID`다. 성공하면 `login`과 같은 JWT로 200 `AuthResponse`를 준다. `binding` 처리는 아래 "코드를 시작한 브라우저에 묶기" 절에 있다.
- `failureHandler`(`AuthenticationFailureHandler`)는 `OAuth2AuthenticationException`의 `error.errorCode`가 `access_denied`면 `OAUTH_CANCELLED`, 사용자 서비스가 던진 `EMAIL_TAKEN`이면 `EMAIL_TAKEN`, 그 밖에는(`authorization_request_not_found`, `invalid_state_parameter`, 제공자 오류) `OAUTH_FAILED`로 `/auth/oauth/callback?error=...`에 보낸다.
- `oauth2Login`을 켜면 인증이 필요한 요청을 로그인 페이지로 302 하는 진입점이 생긴다. "인증" 절의 401 `AuthenticationEntryPoint`를 `exceptionHandling`에 걸어 API가 계속 401 `ProblemDetail`을 주게 한다. `/api/v1/auth/oauth/token`은 `permitAll`이다.

### 코드를 시작한 브라우저에 묶기

1회용 코드만으로는 어느 브라우저가 로그인을 시작했는지 알 수 없다. 공격자는 자기 계정으로 동의해 받은 `/auth/oauth/callback?code=...`를 열지 않고 피해자에게 열게 할 수 있다. 그러면 피해자는 공격자 계정으로 로그인되고, 피해자가 넣는 배송지와 주문이 공격자 계정에 쌓인다. 이 공격을 login CSRF라고 한다. state는 제공자 왕복만 지키고, 백엔드가 프론트엔드로 보내는 마지막 302는 지키지 않는다.

그래서 Next.js가 `binding`을 만든다. `binding`은 32바이트 난수를 base64url로 쓴 43자 문자열이다. Next.js는 같은 값을 httpOnly 쿠키 `oauth_binding`(`SameSite=Lax`, 10분)에 두고 `/oauth2/authorization/{provider}?binding=...`로 보낸다. 콜백에서는 쿠키의 값을 `exchangeOAuthCode`에 보낸다. 쿠키가 없으면 교환하지 않고 `OAUTH_FAILED`로 끝낸다. 백엔드는 다음 네 가지를 한다.

1. 인가 요청에 `binding`을 보관한다. `DefaultOAuth2AuthorizationRequestResolver`를 감싸는 `OAuth2AuthorizationRequestResolver`를 만들고 `oauth2Login`의 `authorizationEndpoint`에 `authorizationRequestResolver`로 건다. 감싼 resolver가 만든 `OAuth2AuthorizationRequest`를 `OAuth2AuthorizationRequest.from(...)`으로 복사하고, `attributes`에 `binding` 쿼리 값을 넣는다. `additionalParameters`에는 넣지 않는다. `additionalParameters`는 제공자 인가 URL의 쿼리로 나가므로 `binding`이 제공자에게 간다. 감싼 `DefaultOAuth2AuthorizationRequestResolver`에는 위의 Apple용 authorization request customizer를 그대로 둔다.
2. `binding`이 없거나 `^[A-Za-z0-9_-]{43}$`에 맞지 않으면 인가 요청을 만들지 않는다. `addFilterBefore`로 `OAuth2AuthorizationRequestRedirectFilter` 앞에 둔 필터에서 400 `VALIDATION_FAILED` `ProblemDetail`을 주면 된다. 목 서버도 이렇게 답한다.
3. 성공 핸들러에서 `binding`을 읽어 코드에 묶는다. `OAuth2LoginAuthenticationFilter`는 인증 전에 `AuthorizationRequestRepository.removeAuthorizationRequest`로 인가 요청을 꺼내고 지운다. 그래서 성공 핸들러가 저장소를 다시 읽으면 비어 있다. 직접 만든 `AuthorizationRequestRepository`의 `removeAuthorizationRequest`가 꺼낸 인가 요청을 `HttpServletRequest` 속성에 남기고, 성공 핸들러가 같은 요청에서 그 속성의 `attributes`를 읽는다. 위 SameSite 문제 때문에 만드는 쿠키 저장소라면 `attributes`도 쿠키에 직렬화한다. 성공 핸들러는 코드 해시와 함께 `binding`을 저장한다.
4. 교환할 때 상수 시간으로 비교하고, 틀리면 코드를 버린다. `OAuthTokenRequest`의 `binding`은 필수이고, 빠지거나 형식이 틀리면 다른 본문처럼 400 `VALIDATION_FAILED`다. 코드를 조건부 `DELETE`로 먼저 꺼내고 나서 `MessageDigest.isEqual`로 저장한 `binding`과 비교한다. `String.equals`는 앞에서부터 다른 글자를 만나면 멈추므로 쓰지 않는다. 다르면 400 `OAUTH_CODE_INVALID`다. 코드는 이미 지웠으므로 맞는 `binding`으로 다시 보내도 같은 오류다.

목 서버의 `mock-server/oauth.ts`가 이 규칙을 그대로 따른다. e2e 테스트 `oauth: a code started in another browser is rejected (login CSRF)`가 다른 브라우저에서 연 코드를 거절하는지 확인한다.

### 콘솔에 등록할 redirect URI

| 제공자 | 등록할 주소 |
| --- | --- |
| Google | `https://commerce.cheotmadi.app/login/oauth2/code/google`, `http://localhost:3000/login/oauth2/code/google` |
| 네이버 | `https://commerce.cheotmadi.app/login/oauth2/code/naver`, `http://localhost:3000/login/oauth2/code/naver` |
| Apple | `https://commerce.cheotmadi.app/login/oauth2/code/apple`. Services ID의 도메인에 `commerce.cheotmadi.app`도 넣는다 |

Apple은 `localhost`와 `http` 주소를 받지 않는다. Apple 로그인은 `npm run dev:all`(목 서버 포함) 또는 `npm run dev:tunnel:fe`(백엔드는 `API_BASE_URL`)로 띄운 `https://commerce.cheotmadi.app`에서 시험한다.

### 목 서버와 다른 점

목 서버는 제공자 역할까지 한다. `/oauth2/authorization/{provider}`가 제공자로 302 하지 않고 가짜 동의 화면을 바로 보여 준다. 동의 화면이 같은 사이트에 있으므로 Apple의 form POST도 same-site 요청이 되어, 위의 SameSite 문제는 목 서버로 재현되지 않는다. 실제 Apple로 확인한다.

## 장바구니

- `setCartItem`은 수량을 더하지 않고 지정한다. 같은 요청을 여러 번 받아도 결과가 같다.
- `quantity`가 1보다 작거나 `maxPerOrder`보다 크면 400, `stockQuantity`보다 크면 409 `OUT_OF_STOCK`, 상품이 없으면 404다.
- `CartItem.maxQuantity`는 응답을 만들 때의 `min(stockQuantity, maxPerOrder)`다. 재고가 0이면 0이다. 장바구니 수량은 재고를 잡지 않으므로, 다른 주문이 재고를 가져가면 다음 응답에서 `maxQuantity`가 `quantity`보다 작아질 수 있다. 그래도 `quantity`는 그대로 둔다.
- 프론트엔드는 `maxQuantity`에서 수량 버튼을 멈춘다. 그 사이 재고가 줄면 `setCartItem`의 409 `OUT_OF_STOCK`이 여전히 마지막 검사다.
- `removeCartItem`은 항목이 없어도 200과 현재 장바구니를 준다.
- 두 요청 모두 변경 후 장바구니 전체를 돌려준다.
- 항목은 처음 담은 순서대로 준다. 수량을 바꿔도 순서는 그대로다.
- 사용자마다 `cart` 행을 하나 두고 `setCartItem`, `removeCartItem`, `createOrder`가 모두 이 행을 `SELECT ... FOR UPDATE`로 잠근다. 주문이 읽는 장바구니와 비우는 장바구니가 같아진다.

금액은 서버가 계산한다. 프론트엔드는 계산하지 않는다.

| 필드 | 계산 |
| --- | --- |
| `lineTotal` | `unitPrice × quantity`. `unitPrice`는 현재 상품 가격이다 |
| `subtotal` | `lineTotal`의 합 |
| `freeShippingThreshold` | 무료 배송 기준 금액. 지금은 50,000. 설정값 하나에서 읽고 `shippingFee` 계산에도 같은 값을 쓴다. 프론트엔드는 이 값으로 안내 문구를 만든다 |
| `shippingFee` | `subtotal`이 0이거나 `freeShippingThreshold` 이상이면 0, 아니면 3,000 |
| `total` | `subtotal + shippingFee` |
| `itemCount` | `quantity`의 합 |

주문을 만들 때 이 값과 상품명, 가격, 썸네일을 주문에 복사해 둔다. 나중에 상품 가격이 바뀌어도 주문 금액은 바뀌지 않는다.

## 주문 생성과 Idempotency-Key

키는 사용자별로 유일하다. 테이블은 다음과 같다(PostgreSQL 기준).

```sql
create table idempotency_record (
    user_id         bigint      not null,
    idempotency_key uuid        not null,
    operation       varchar(20) not null, -- CREATE_ORDER, CONFIRM_PAYMENT
    request_hash    char(64)    not null, -- 요청 본문의 SHA-256 16진수. CONFIRM_PAYMENT는 orderId도 넣는다
    order_id        bigint,
    created_at      timestamptz not null default now(),
    primary key (user_id, idempotency_key)
);
```

`request_hash`는 파싱한 요청 DTO를 같은 `ObjectMapper`로 다시 직렬화한 바이트의 SHA-256이다. 행은 24시간 넘게 보관한다.

`createOrder`는 다음 순서로 한 트랜잭션(`@Transactional`) 안에서 처리한다.

1. `insert into idempotency_record (...) values (...) on conflict (user_id, idempotency_key) do nothing`을 실행한다. 같은 키의 다른 트랜잭션이 진행 중이면 이 문장은 그 트랜잭션이 끝날 때까지 기다린다.
2. 넣은 행이 0개면 기존 행을 읽는다. `operation`과 `request_hash`가 같으면 `order_id`의 주문을 200으로 준다. 다르면 422 `IDEMPOTENCY_KEY_REUSED`를 준다. 여기서 끝난다.
3. 사용자의 `cart` 행을 `SELECT ... FOR UPDATE`로 잠그고 항목을 읽는다. 항목이 없으면 409 `CART_EMPTY`로 롤백한다.
4. 항목마다 상품 id 오름차순으로 재고를 예약한다(아래 "재고 예약"). 하나라도 실패하면 409 `OUT_OF_STOCK`으로 롤백한다.
5. 주문을 `PENDING_PAYMENT`로, `payment_due_at = now() + 30분`으로 넣고 주문 항목을 복사해 넣는다.
6. `idempotency_record.order_id`를 채운다.
7. 장바구니 항목을 지운다.
8. 커밋하고 201을 준다.

3과 4에서 롤백하면 1에서 넣은 키 행도 사라진다. 그래서 실패한 요청의 키로 다시 보내면 처음부터 다시 처리한다. `Checkout.tla`의 `CreateOrder`도 실패하면 아무것도 남기지 않는다.

## 재고 예약

재고는 읽고 나서 쓰지 않는다. 조건부 UPDATE 한 문장으로 확인과 차감을 같이 한다.

```sql
update product
   set stock_quantity = stock_quantity - :quantity
 where id = :productId
   and stock_quantity >= :quantity
```

- 바뀐 행이 0개면 재고가 부족하다. 트랜잭션 전체를 롤백한다.
- 여러 상품은 상품 id 오름차순으로 갱신한다. 두 주문이 같은 상품들을 반대 순서로 잠가 교착되는 일을 막는다.
- `check (stock_quantity >= 0)` 제약을 마지막 방어선으로 둔다.
- 취소와 만료는 상태를 바꾸는 트랜잭션 안에서 `stock_quantity = stock_quantity + :quantity`로 재고를 돌려준다.
- `SHIPPED`, `DELIVERED` 주문의 재고는 돌려주지 않는다.

## 주문 상태

| 상태 | `allowedActions` | 다음 상태 | 누가 바꾸나 |
| --- | --- | --- | --- |
| `PENDING_PAYMENT` | `[PAY, CANCEL]` | `PAID`, `CANCELLED` | 사용자(`confirmPayment`, `cancelOrder`), 만료 작업 |
| `PAID` | `[CANCEL]` | `CANCELLED`(토스 환불), `SHIPPED` | 사용자(`cancelOrder`), 관리자 |
| `SHIPPED` | `[]` | `DELIVERED` | 관리자 |
| `DELIVERED` | `[]` | 없음 | |
| `CANCELLED` | `[]` | 없음 | |

`allowedActions`와 상태 검사는 같은 값에서 나온다.

`OrderStatus` enum이 상태마다 허용 행동 목록을 속성으로 가진다. 응답의 `allowedActions`와 결제, 취소 요청의 상태 검사가 모두 이 속성을 읽는다. 위 표가 그 값이다.

결제, 취소, 만료는 주문 행을 잠그고 처리한다. 같은 주문에 세 요청이 동시에 와도 하나씩 처리된다.

주문 조회 메서드에 `@Lock(LockModeType.PESSIMISTIC_WRITE)`를 붙이고, 주문 id와 사용자 id로 함께 조회한다. 남의 주문은 찾지 못하므로 404가 된다.

- `startPaymentCheckout`은 `PENDING_PAYMENT`이고 `payment_due_at > now()`일 때만 200이고, 상태를 바꾸지 않는다.
- `confirmPayment`: 처리 순서, 토스 호출, 멱등 규칙은 "토스페이먼츠 결제" 절에 있다. 승인되면 `PAID`, `paid_at`과 `payment` 행을 쓴다. 이미 같은 `paymentKey`로 `PAID`면 200과 현재 주문이다. 그 밖의 상태는 409 `ORDER_NOT_PAYABLE`이다.
  - `Idempotency-Key`가 없거나 UUID가 아니거나, `paymentKey`가 비었거나 200자를 넘거나, `tossOrderId`가 형식에 맞지 않거나, `amount`가 0 이상의 정수가 아니면 400 `VALIDATION_FAILED`다.
  - 409와 422로 끝나면 롤백하므로 키 행이 남지 않는다. 같은 키로 다시 보내면 처음부터 처리한다.
- `cancelOrder`: `CANCELLED`면 200과 현재 주문을 준다. `PENDING_PAYMENT`나 `PAID`면 `CANCELLED`, `cancelled_at`을 쓰고 재고를 돌려준다. `PAID`였다면 먼저 토스 결제 취소 API로 환불하고, 환불이 실패하면 아무것도 바꾸지 않는다("결제한 주문 취소와 환불"). `SHIPPED`, `DELIVERED`는 409 `ORDER_NOT_CANCELLABLE`이다.
- 다른 사용자의 주문은 잠그기 전 조회에서 걸러 404를 준다.
- `paymentDueAt`은 `PENDING_PAYMENT`일 때만 값이 있고 그 밖에는 `null`이다.

. 토스는 이 값으로 결제를 하나로 묶으므로 주문마다 달라야 한다. 목 서버는 `orderNumber`에 난수 접미사를 붙인다(예 `20261124-000031-EkPZz5QC`). DB를 초기화해도 문서용 공개 키에서 겹치지 않게 하려는 것이다 |
| `orderName` | 첫 상품명과 "외 N건", 100자 이하 |
| `amount` | 주문의 `total`. 주문을 만들 때 복사해 둔 금액이고 지금 상품 가격으로 다시 계산하지 않는다 |
| `customerName`, `customerEmail` | 사용자 정보. 토스가 결제 내역 메일을 보낸다 |

### confirmPayment

계약이 정한 순서를 그대로 따른다. 주문 행을 `@Lock(LockModeType.PESSIMISTIC_WRITE)`로 잠그고 처리하므로, 같은 주문의 승인, 취소, 만료가 동시에 와도 하나씩 처리된다.

1. `Idempotency-Key`를 `operation = CONFIRM_PAYMENT`로 `idempotency_record`에 넣는다. `request_hash`는 경로의 `orderId`와 본문을 함께 해시한다. 같은 키, 같은 본문이면 기록된 주문을 200으로 준다. 같은 키에 다른 본문이나 다른 주문이면 422 `IDEMPOTENCY_KEY_REUSED`다.
2. 주문이 이미 `PAID`이고 저장한 `payment_key`가 본문의 `paymentKey`와 같으면 토스를 부르지 않고 200으로 현재 주문을 준다. 키가 다른 요청(새로 고침이 아니라 새 `Idempotency-Key`로 온 같은 결제)도 이 규칙으로 한 번만 결제된다.
3. `PENDING_PAYMENT`가 아니거나 `payment_due_at <= now()`면 409 `ORDER_NOT_PAYABLE`이다. 토스를 부르지 않는다.
4. `tossOrderId`가 저장한 값과 다르거나 `amount`가 주문 `total`과 다르면 422 `PAYMENT_AMOUNT_MISMATCH`다. 토스를 부르지 않는다. 브라우저 콘솔에서 위젯 금액을 바꾸면 토스 인증은 바뀐 금액으로 끝나고 `successUrl`에도 그 금액이 온다. 이 검사가 그 결제를 막는 유일한 곳이다. 토스 승인 API는 인증 때와 다른 금액만 막는다.
5. 토스를 부르기 전에 승인 시도를 별도 트랜잭션(`@Transactional(propagation = Propagation.REQUIRES_NEW)`)으로 먼저 커밋한다(`payment` 행에 `payment_key`, `toss_order_id`, `amount`, 상태 `CONFIRMING`). 응답을 받기 전에 서버가 죽어도 어떤 `paymentKey`를 승인하려 했는지 남기기 위해서다.
6. `POST https://api.tosspayments.com/v1/payments/confirm`에 `{paymentKey, orderId: tossOrderId, amount}`를 보낸다. 헤더는 인증 헤더, `Content-Type: application/json`, 토스용 `Idempotency-Key`다(아래).
7. 200이고 응답 `status`가 `DONE`이면 주문을 `PAID`로, `paid_at`을 지금으로 바꾸고 `payment` 행에 `method`, `approvedAt`, `receipt.url`을 적는다. 응답의 `Order.payment`가 이 값이다.
8. 200이지만 `status`가 `DONE`이 아니면(가상계좌의 `WAITING_FOR_DEPOSIT`) 그 결제를 바로 토스 취소 API로 취소하고 409 `PAYMENT_REJECTED`를 준다. 이 서비스는 입금을 기다리는 결제수단을 받지 않는다. 운영 계약 뒤에는 결제 어드민에서 가상계좌를 결제 UI에서 빼 둔다.
9. 토스가 4xx와 `{code, message}`로 거절하면 409 `PAYMENT_REJECTED`다. `detail`은 토스 `message` 그대로, 확장 필드 `tossCode`는 토스 `code`다(예 `REJECT_CARD_COMPANY`, `NOT_FOUND_PAYMENT_SESSION`). 주문은 `PENDING_PAYMENT`로 남고, 1에서 넣은 키 행은 롤백되어 남지 않는다. 프론트엔드는 실패 화면에 `detail`과 "오류 코드 {tossCode}"를 보여 주고 다시 결제하게 한다.

토스 식별자(`paymentKey`, 거래 키, 영수증 키)는 내용을 해석하지 않는 문자열이다. 대소문자를 구분하는 `varchar(200)` ASCII 열에 받은 그대로 저장하고, 접두사나 정규식으로 검사하지 않는다. 프론트엔드도 공백 없는 ASCII 200자 이하인지만 본다.

### 토스용 Idempotency-Key

토스 API도 `Idempotency-Key` 헤더를 받는다. 같은 시크릿 키, 같은 주소, 같은 메서드에 같은 키를 다시 보내면 토스는 다시 처리하지 않고 처음 응답을 준다. 키는 300자 이하이고 15일 동안 유효하다.

- 승인에는 `paymentKey`에서 만든 키를 쓴다(예 `"confirm:" + paymentKey`의 SHA-256 16진수). 같은 결제를 다시 승인해도 키가 같으므로 토스는 두 번 승인하지 않는다.
- 취소에는 `"cancel:" + paymentKey`로 같은 방식의 키를 쓴다. 환불이 두 번 나가지 않는다.
- 우리 계약의 `Idempotency-Key`(프론트엔드가 보내는 UUID)와는 다른 값이다. 우리 키는 우리 API의 재전송을, 토스 키는 토스 API의 재전송을 막는다.
- 토스는 키를 바꿔 같은 요청을 다시 보내는 것을 위험하다고 적어 둔다. 오류가 나면 같은 키로 다시 보내거나 결제를 조회한다. 첫 요청이 아직 처리 중이면 409 `IDEMPOTENT_REQUEST_PROCESSING`이 오고, 잠시 뒤 같은 키로 다시 보내면 된다.

### 타임아웃과 응답을 못 받은 승인

`RestClient`에 연결 타임아웃과 읽기 타임아웃을 둔다(목 서버는 10초). 타임아웃, 연결 오류, 토스 5xx는 거절이 아니다. 결제가 승인되었는지 모르는 상태다.

- 승인 요청은 같은 토스 `Idempotency-Key`로 다시 보낸다. 이미 승인되었다면 토스는 첫 응답(200)을 준다.
- 또는 `GET https://api.tosspayments.com/v1/payments/{paymentKey}`로 조회한다. `status`가 `DONE`이고 금액과 `orderId`가 맞으면 7번처럼 `PAID`로 적는다. `ABORTED`, `EXPIRED`이거나 결제가 없으면 주문은 `PENDING_PAYMENT`로 둔다.
- 주문번호로 조회하는 `GET /v1/payments/orders/{orderId}`는 주문서형 시크릿 키(`test_gsk`, `live_gsk`)로는 부를 수 없다(API 개별 연동 키가 필요하다). 그래서 5번에서 저장한 `paymentKey`로 조회한다.
- 다시 보내거나 조회해도 결과를 모르면 500 `INTERNAL_ERROR`를 준다. 프론트엔드 실패 화면이 "결제 승인 다시 요청"으로 같은 `successUrl`을 다시 열고, 같은 키로 다시 온다.
- `CONFIRMING`에 머문 `payment` 행은 예약 작업이 위 방법으로 정리한다. 토스는 인증 뒤 10분 안에 승인하지 않은 결제를 만료시킨다.
- 결제 기한 만료 작업은 `CONFIRMING` 행이 있는 주문을 바로 취소하지 않는다. 먼저 조회해 `DONE`이면 `PAID`로 적거나(그 뒤에는 취소 규칙대로 환불한다) 승인 안 된 것을 확인한 뒤 취소한다. 그러지 않으면 돈은 빠져나갔는데 주문은 취소된 상태가 생긴다.

`Checkout.tla`는 승인을 "토스 승인과 주문 갱신이 함께 일어나는 한 단계"로 본다. 위 정리 규칙이 그 가정을 지킨다. 중간에 멈춘 승인은 결국 승인된 쪽이나 시작하지 않은 쪽으로 끝난다.

### 결제한 주문 취소와 환불

- `cancelOrder`가 `PAID` 주문을 받으면 잠근 상태에서 먼저 `POST https://api.tosspayments.com/v1/payments/{paymentKey}/cancel`에 `{cancelReason}`을 보낸다. `cancelAmount`를 빼면 전액 취소다. 헤더에는 위의 취소용 토스 `Idempotency-Key`를 넣는다.
- 환불이 성공하거나 `ALREADY_CANCELED_PAYMENT`가 오면 주문을 `CANCELLED`로 바꾸고 재고를 돌려준다.
- 환불이 실패하면 주문을 `PAID`로 두고 500 `INTERNAL_ERROR`와 이유를 담은 `detail`을 준다. 환불 없이 취소만 되는 상태를 만들지 않는다.
- 가상계좌 환불은 `refundReceiveAccount`가 필요하지만 가상계좌를 받지 않으므로 다루지 않는다.

### 영수증과 결제 정보

- `PaymentSummary.method`는 토스 응답 `method`를 그대로 준다(`카드`, `간편결제`, `계좌이체`, `휴대폰` 등). 프론트엔드는 이 문자열을 그대로 보여 준다.
- `approvedAt`은 토스 응답의 `approvedAt`이다.
- `receiptUrl`은 토스 응답 `receipt.url`이다. 없으면 `null`이다. 테스트 환경에서도 주소는 나오지만 실제 내용은 없다. 프론트엔드는 `https:` 주소일 때만 링크를 그린다.
- 결제 전 주문의 `payment`는 `null`이다.

### 에러 재현

테스트 시크릿 키로 승인 API를 부를 때 `TossPayments-Test-Code: REJECT_CARD_PAYMENT` 같은 헤더를 붙이면 토스가 그 오류를 그대로 돌려준다. `PAYMENT_REJECTED`와 `tossCode` 처리를 이 헤더로 시험할 수 있다. 라이브 키에서는 무시된다.

### 목 서버와 다른 점

목 서버는 `MOCK_TOSS`로 토스 쪽을 고른다.

- `sandbox`(`npm run dev:all`의 기본): 문서용 공개 테스트 키로 실제 토스 테스트 API의 승인과 취소를 부른다. `MOCK_TOSS_CLIENT_KEY`, `MOCK_TOSS_SECRET_KEY`로 내 테스트 키를 쓸 수 있다. 위의 승인 순서, 토스 `Idempotency-Key`, 환불, 5xx 처리를 따른다. 응답을 못 받은 승인의 정리 작업과 `CONFIRMING` 기록은 없다.
- `fake`(Playwright): 네트워크를 쓰지 않는다. 어떤 `paymentKey`든 카드 결제로 승인하고, `fail_`로 시작하는 `paymentKey`는 `REJECT_CARD_PAYMENT`로 거절한다.

## 결제 기한 만료

결제 기한은 주문 생성 시각에서 30분이다.

- `@Scheduled(fixedDelay = 60_000)` 작업이 `status = 'PENDING_PAYMENT' and payment_due_at <= now()`인 주문을 찾는다. 주문마다 트랜잭션 하나에서 행을 잠그고, 상태와 기한을 다시 확인하고, `CANCELLED`로 바꾸고, 재고를 돌려준다. 승인 중(`CONFIRMING`)인 결제가 있는 주문은 토스에 먼저 조회한다("타임아웃과 응답을 못 받은 승인").
- `getOrder`, `listOrders`, `startPaymentCheckout`, `confirmPayment`, `cancelOrder`는 기한이 지난 `PENDING_PAYMENT` 주문을 만나면 같은 만료 처리를 먼저 하고 응답한다. 계약(`Order.paymentDueAt`)이 이 규칙을 정한다. 응답의 `PENDING_PAYMENT` 주문은 항상 `paymentDueAt`이 미래이고, `allowedActions`의 `PAY`가 실제로 성공한다.
- 목 서버는 모든 요청 앞에서 만료 처리를 한다. 그래서 목 서버에서는 만료로 돌아온 재고가 `getProduct`와 `setCartItem`에 바로 보인다. 백엔드는 이 두 경로에서 예약 작업 주기(60초)만큼 늦을 수 있고, 계약은 이를 허용한다.

## 호환성 확인

백엔드가 계약을 지키는지는 프론트엔드 e2e 테스트로 확인한다. 테스트에는 다음 시드 데이터가 필요하다.

- 사용자 `demo@example.com`, 비밀번호 `demo1234!`
- 카테고리 6개 이상
- 상품 45개 이상. `size=20`에서 3페이지 이상이 된다
- `stockQuantity`가 1인 상품 1개 이상. 재고 부족 테스트가 쓴다
- `stockQuantity`가 2 이상 `maxPerOrder` 이하인 상품 1개 이상. 장바구니를 연 뒤 재고가 줄어드는 테스트가 쓴다

다음 순서로 확인한다.

1. 시드 데이터를 넣고 백엔드를 8080 포트로 띄운다.
2. 프론트엔드 저장소에서 `npm ci`를 실행한다.
3. `API_BASE_URL=http://localhost:8080 npm run test:e2e`를 실행한다.
4. 실패한 테스트 제목의 앞부분(예 `CO-05`)으로 `docs/planning/`에서 인수 조건을 찾는다.

테스트는 주문을 만들고 재고를 바꾼다. 매번 같은 결과를 보려면 실행 전에 시드 데이터를 다시 넣는다.

소셜 로그인은 다음 e2e 테스트가 실제 백엔드에서도 확인한다. 가짜 동의 화면을 쓰는 `e2e/oauth.spec.ts`의 나머지 테스트는 `API_BASE_URL`을 주면 건너뛴다.

- `oauth: the proxy sends the frontend origin to the backend for redirect_uri and passes Set-Cookie`: `X-Forwarded-Proto: https`로 `/oauth2/authorization/google?binding=...`을 부르면 `Location`의 `redirect_uri`가 `https://localhost:3100/login/oauth2/code/google`이고 `Set-Cookie`가 있다.
- `oauth: the proxy passes a form POST callback and returns the backend's redirect to /auth/oauth/callback unfollowed`: state 없는 form POST에 302를 준다. `Location`은 `/auth/oauth/callback?error=OAUTH_FAILED`이거나 같은 경로의 프론트엔드 origin 절대 URL이다.
- `oauth: the token exchange refuses an unknown code with 400 OAUTH_CODE_INVALID`: 형식이 맞는 `binding`과 없는 코드를 보내면 400 `OAUTH_CODE_INVALID`다.

실제 제공자와의 왕복은 자동 테스트가 없다. 터널 주소에서 세 제공자로 한 번씩 로그인해 본다.

토스 결제는 `e2e/payment.spec.ts`가 확인한다. Playwright가 토스 SDK 스크립트(`https://js.tosspayments.com/v2/standard`)를 작은 가짜로 바꿔, 결제 버튼이 `successUrl`이나 `failUrl`로 바로 이동한다. 백엔드는 진짜 토스 테스트 API를 부르므로, 가짜가 만든 `paymentKey`는 토스가 거절한다. 그래서 실제 백엔드에서는 다음 테스트가 돈다.

- `payment: a tampered amount in the successUrl is refused with PAYMENT_AMOUNT_MISMATCH and the order stays PENDING_PAYMENT`: 금액 검사가 토스 호출보다 먼저인지 본다. 토스를 먼저 부르면 `PAYMENT_REJECTED`가 와서 실패한다.
- `payment: a Toss rejection at confirm shows the Toss message and keeps the order payable`: 토스가 만든 적 없는 `paymentKey`를 토스가 거절하면(`NOT_FOUND_PAYMENT_SESSION`) 409 `PAYMENT_REJECTED`와 `tossCode`가 오고 주문이 `PENDING_PAYMENT`로 남는지 본다.
- `payment: an order that is no longer payable shows ORDER_NOT_PAYABLE instead of the widget`: 취소한 주문의 `startPaymentCheckout`이 409 `ORDER_NOT_PAYABLE`인지 본다.
- `payment: closing the Toss window lands on the fail page as a cancel with a retry link`, `payment: the pay button waits for the widgets, and a failed SDK load offers a reload`: `startPaymentCheckout` 응답으로 위젯을 그린다.

승인이 성공하는 두 테스트(`payment: paying through the Toss widget shows PAID with the payment summary`, `payment: loading the successUrl again replays the confirm with the same Idempotency-Key and charges once`)는 가짜 승인이 필요해서 `API_BASE_URL`을 주면 건너뛴다. 실제 승인은 `npm run dev:all`로 띄운 화면에서 토스 테스트 결제창으로 한 번 결제해 확인한다. 퀵계좌이체의 테스트 비밀번호는 `000000`이다. 결제한 주문을 취소해 환불까지 본다.

## 규칙과 TLA+ 속성

| 규칙 | TLA+ 속성 | 모델 |
| --- | --- | --- |
| `createOrder`는 재고 예약, 주문 생성, 장바구니 비우기를 한 트랜잭션에서 한다 | `CartClearedAfterOrder`, `StockConservation` | `Checkout.cfg` |
| `(user_id, idempotency_key)` 유일 제약, 재전송은 첫 주문을 돌려준다 | `AtMostOneOrderPerKey` | `Checkout.cfg` |
| 재고는 조건부 UPDATE로만 줄인다 | `StockNonNegative` | `Checkout.cfg` |
| 취소와 만료는 같은 트랜잭션에서 재고를 돌려주고, 두 번 돌려주지 않는다 | `StockConservation` | `Checkout.cfg` |
| 상태는 "주문 상태" 표의 전이만 한다 | `ValidTransitions` | `Checkout.cfg` |
| `allowedActions`는 서버가 실제로 받는 행동과 같다 | `AllowedActionsMatchStatus` | `Checkout.cfg` |
| `confirmPayment`는 주문 `total`과 같은 금액만 토스로 승인한다 | `PaidAtOrderTotal` | `Checkout.cfg` |
| 토스는 주문이 결제 상태인 동안에만 돈을 갖고 있다. 재전송은 두 번 승인하지 않고, 결제한 주문의 취소는 환불한다 | `ChargedIffPaid` | `Checkout.cfg` |
| 만료 작업이 돌아 결제 대기 주문이 끝난다 | `PendingPaymentEnds` | `Checkout.cfg` |
| 정렬은 결정적이고 `id DESC`로 동점을 가른다 | `NoItemSkipped`, `NoDuplicateItems` | `InfiniteFeed.cfg`, `InfiniteFeed_insert.cfg` |
| `page.number`는 0부터, `totalPages`는 정확하다 | `ExhaustedOnlyAtEnd`, `ContiguousPages` | `InfiniteFeed.cfg` |

`InfiniteFeed` 모델은 같은 조건이면 서버가 늘 같은 순서로 상품을 준다고 가정한다. 동점 기준이 없는 정렬은 이 가정을 깬다. `Checkout` 모델은 서버 액션 하나를 원자적 단계 하나로 본다. 위의 트랜잭션과 잠금 규칙이 그 가정을 지킨다.

`setCartItem`의 값 지정 규칙에는 따로 속성이 없다. 모델에서 같은 지정을 다시 받으면 상태가 바뀌지 않는다.
