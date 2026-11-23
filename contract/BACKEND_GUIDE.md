# 백엔드 구현 가이드

이 문서는 `contract/openapi.yaml`을 Spring Boot(Kotlin)로 구현할 때 지킬 규칙을 모은 참조 문서다. 계약과 이 문서가 다르면 계약이 맞다. 규칙마다 그 규칙을 검사하는 TLA+ 속성을 마지막 표에 적었다. 명세는 `spec/tla/`에 있고 `bash scripts/verify-specs.sh`가 검사한다.

## 엔드포인트

모든 경로는 `/api/v1` 아래에 있다. 오류는 모두 `application/problem+json`이고 `code`로 구분한다.

| 메서드 | 경로 | operationId | 인증 | 성공 | 오류 `code` |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/signup` | `signup` | 없음 | 201 `AuthResponse` | 400 `VALIDATION_FAILED`, 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | `login` | 없음 | 200 `AuthResponse` | 400 `VALIDATION_FAILED`, 401 `INVALID_CREDENTIALS` |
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
| POST | `/orders/{orderId}/payment` | `payOrder` | Bearer, `Idempotency-Key` | 200 `Order` | 400, 401, 404, 409 `ORDER_NOT_PAYABLE`, 422 `IDEMPOTENCY_KEY_REUSED` |
| POST | `/orders/{orderId}/cancel` | `cancelOrder` | Bearer | 200 `Order` | 401, 404, 409 `ORDER_NOT_CANCELLABLE` |

브라우저는 백엔드를 직접 부르지 않는다. Next.js 서버만 부르므로 CORS 설정은 필요 없다.

## 값 형식

| 값 | 규칙 |
| --- | --- |
| 금액 | `Money { amount, currency }`. `amount`는 원 단위 정수(Kotlin `Long`, DB `bigint`), `currency`는 항상 `"KRW"`다. `Double`과 `BigDecimal` 소수 연산을 쓰지 않는다 |
| 시각 | ISO-8601 문자열에 오프셋을 붙인다. 예 `2026-11-24T10:00:00+09:00`. DTO 필드는 `OffsetDateTime`, DB는 `timestamptz`다. 숫자 타임스탬프로 보내지 않는다 |
| 빈 값 | `paymentDueAt`, `paidAt`, `cancelledAt`, `paymentMethod`는 값이 없으면 `null`로 보낸다 |
| id | `Long`. 경로의 id가 1보다 작거나 숫자가 아니면 400 `VALIDATION_FAILED` |
| `stockStatus` | `stockQuantity`가 10 이상이면 `IN_STOCK`, 1에서 9면 `LOW_STOCK`, 0이면 `SOLD_OUT` |

## 페이지

목록 응답은 Spring Data `PagedModel` 형식이다.

```kotlin
@Configuration
@EnableSpringDataWebSupport(pageSerializationMode = EnableSpringDataWebSupport.PageSerializationMode.VIA_DTO)
class WebConfig
```

이 설정이 있으면 컨트롤러가 돌려준 `Page<T>`가 다음 JSON이 된다.

```json
{ "content": [], "page": { "size": 20, "number": 0, "totalElements": 45, "totalPages": 3 } }
```

- `page`는 0부터 센다. 프론트엔드는 URL의 `?page=N`(1부터)을 `N-1`로 바꿔 보낸다.
- `size`는 기본 20, 최소 1, 최대 60이다. 범위 밖이면 값을 잘라 쓰지 않고 400 `VALIDATION_FAILED`를 준다.
- 범위를 넘는 `page`는 200, 빈 `content`, 정상 `page` 메타데이터다.
- 컨트롤러 인자로 `Pageable`을 받지 않는다. `PageableHandlerMethodArgumentResolver`가 `sort=NEWEST`를 정렬 속성 이름으로 읽어 오류가 난다. `page`, `size`, `sort`를 `@RequestParam`으로 받고 `PageRequest.of(page, size, sort)`를 직접 만든다.

```kotlin
@GetMapping("/api/v1/products")
fun listProducts(
    @RequestParam(defaultValue = "0") @Min(0) page: Int,
    @RequestParam(defaultValue = "20") @Min(1) @Max(60) size: Int,
    @RequestParam(required = false) category: String?,
    @RequestParam(required = false) @Size(max = 100) q: String?,
    @RequestParam(defaultValue = "NEWEST") sort: ProductSort,
): Page<ProductSummary> = productQuery.list(category, q?.trim()?.ifEmpty { null }, PageRequest.of(page, size, sort.toSort()))
```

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

오류 본문은 Spring `ProblemDetail`에 `code`와 `errors` 속성을 더한 것이다.

```kotlin
fun problem(status: HttpStatus, code: ErrorCode, detail: String, errors: List<FieldErrorDto>? = null) =
    ProblemDetail.forStatusAndDetail(status, detail).apply {
        title = status.reasonPhrase
        setProperty("code", code.name)
        if (errors != null) setProperty("errors", errors)
    }
```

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
| `ORDER_NOT_PAYABLE` | 409 | `PENDING_PAYMENT`가 아니거나 결제 기한이 지났다 |
| `ORDER_NOT_CANCELLABLE` | 409 | `SHIPPED`나 `DELIVERED`다 |
| `IDEMPOTENCY_KEY_REUSED` | 422 | 같은 키를 다른 요청 본문, 다른 주문, 다른 operation으로 보냈다 |
| `INTERNAL_ERROR` | 500 | 그 밖의 서버 오류 |

## 인증

- `login`과 `signup`은 JWT `accessToken`, 초 단위 `expiresIn`, `user`를 준다. `signup`은 가입과 동시에 로그인된 토큰을 준다. 리프레시 토큰은 계약에 없다.
- 요청은 `Authorization: Bearer <accessToken>`으로 온다. `spring-boot-starter-oauth2-resource-server`의 `oauth2ResourceServer { jwt { } }`로 검증한다. HS256이면 `NimbusJwtDecoder.withSecretKey(key).build()`를 쓴다. `sub`에 사용자 id를 넣는다.
- 401 본문도 `ProblemDetail`과 `code: UNAUTHORIZED`다. 같은 `AuthenticationEntryPoint`를 `exceptionHandling`과 `oauth2ResourceServer` 양쪽에 건다. 그러지 않으면 만료 토큰에 본문 없는 401이 나간다.
- 비밀번호는 `BCryptPasswordEncoder`로 저장한다. 없는 이메일과 틀린 비밀번호는 같은 401 `INVALID_CREDENTIALS`와 같은 `detail`을 준다.
- 이메일은 소문자로 바꿔 저장하고 비교한다. 유일 제약을 건다.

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
    operation       varchar(20) not null, -- CREATE_ORDER, PAY_ORDER
    request_hash    char(64)    not null, -- 요청 본문의 SHA-256 16진수. PAY_ORDER는 orderId도 넣는다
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
| `PENDING_PAYMENT` | `[PAY, CANCEL]` | `PAID`, `CANCELLED` | 사용자(`payOrder`, `cancelOrder`), 만료 작업 |
| `PAID` | `[CANCEL]` | `CANCELLED`(환불), `SHIPPED` | 사용자(`cancelOrder`), 관리자 |
| `SHIPPED` | `[]` | `DELIVERED` | 관리자 |
| `DELIVERED` | `[]` | 없음 | |
| `CANCELLED` | `[]` | 없음 | |

`allowedActions`와 상태 검사는 같은 값에서 나온다.

```kotlin
enum class OrderAction { PAY, CANCEL }

enum class OrderStatus(val allowedActions: List<OrderAction>) {
    PENDING_PAYMENT(listOf(OrderAction.PAY, OrderAction.CANCEL)),
    PAID(listOf(OrderAction.CANCEL)),
    SHIPPED(emptyList()),
    DELIVERED(emptyList()),
    CANCELLED(emptyList()),
}
```

결제, 취소, 만료는 주문 행을 잠그고 처리한다. 같은 주문에 세 요청이 동시에 와도 하나씩 처리된다.

```kotlin
@Lock(LockModeType.PESSIMISTIC_WRITE)
fun findByIdAndUserId(id: Long, userId: Long): OrderEntity?
```

- `payOrder`: `PAID`면 200과 현재 주문을 준다. `PENDING_PAYMENT`이고 `payment_due_at > now()`면 결제하고 `PAID`, `paid_at`, `payment_method`를 쓴다. 그 밖은 409 `ORDER_NOT_PAYABLE`이다.
- `payOrder`의 `Idempotency-Key`는 `operation = PAY_ORDER`로 같은 테이블에 저장한다. `request_hash`는 경로의 `orderId`와 본문을 함께 해시한다. `createOrder`와 같은 순서로 처리한다.
  - 같은 키, 같은 주문, 같은 `method`면 200과 현재 주문을 준다.
  - 같은 키를 다른 `method`나 다른 주문, 또는 `createOrder`에 쓴 키로 보내면 422 `IDEMPOTENCY_KEY_REUSED`다.
  - 409 `ORDER_NOT_PAYABLE`로 끝나면 롤백하므로 키 행이 남지 않는다. 같은 키로 다시 보내면 처음부터 처리한다.
  - `Idempotency-Key`가 없거나 UUID가 아니거나 `method`가 enum에 없으면 400 `VALIDATION_FAILED`다.
- PG를 부를 때 주문 id를 PG 쪽 멱등 키(가맹점 주문 번호)로 넘긴다. 재전송이 두 번 결제하지 않는다.
- `cancelOrder`: `CANCELLED`면 200과 현재 주문을 준다. `PENDING_PAYMENT`나 `PAID`면 `CANCELLED`, `cancelled_at`을 쓰고 재고를 돌려준다. `PAID`였다면 환불한다. `SHIPPED`, `DELIVERED`는 409 `ORDER_NOT_CANCELLABLE`이다.
- 다른 사용자의 주문은 잠그기 전 조회에서 걸러 404를 준다.
- `paymentDueAt`은 `PENDING_PAYMENT`일 때만 값이 있고 그 밖에는 `null`이다.

## 결제 기한 만료

결제 기한은 주문 생성 시각에서 30분이다.

- `@Scheduled(fixedDelay = 60_000)` 작업이 `status = 'PENDING_PAYMENT' and payment_due_at <= now()`인 주문을 찾는다. 주문마다 트랜잭션 하나에서 행을 잠그고, 상태와 기한을 다시 확인하고, `CANCELLED`로 바꾸고, 재고를 돌려준다.
- `getOrder`, `listOrders`, `payOrder`, `cancelOrder`는 기한이 지난 `PENDING_PAYMENT` 주문을 만나면 같은 만료 처리를 먼저 하고 응답한다. 계약(`Order.paymentDueAt`)이 이 규칙을 정한다. 응답의 `PENDING_PAYMENT` 주문은 항상 `paymentDueAt`이 미래이고, `allowedActions`의 `PAY`가 실제로 성공한다.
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

## 규칙과 TLA+ 속성

| 규칙 | TLA+ 속성 | 모델 |
| --- | --- | --- |
| `createOrder`는 재고 예약, 주문 생성, 장바구니 비우기를 한 트랜잭션에서 한다 | `CartClearedAfterOrder`, `StockConservation` | `Checkout.cfg` |
| `(user_id, idempotency_key)` 유일 제약, 재전송은 첫 주문을 돌려준다 | `AtMostOneOrderPerKey` | `Checkout.cfg` |
| 재고는 조건부 UPDATE로만 줄인다 | `StockNonNegative` | `Checkout.cfg` |
| 취소와 만료는 같은 트랜잭션에서 재고를 돌려주고, 두 번 돌려주지 않는다 | `StockConservation` | `Checkout.cfg` |
| 상태는 "주문 상태" 표의 전이만 한다 | `ValidTransitions` | `Checkout.cfg` |
| `allowedActions`는 서버가 실제로 받는 행동과 같다 | `AllowedActionsMatchStatus` | `Checkout.cfg` |
| 만료 작업이 돌아 결제 대기 주문이 끝난다 | `PendingPaymentEnds` | `Checkout.cfg` |
| 정렬은 결정적이고 `id DESC`로 동점을 가른다 | `NoItemSkipped`, `NoDuplicateItems` | `InfiniteFeed.cfg`, `InfiniteFeed_insert.cfg` |
| `page.number`는 0부터, `totalPages`는 정확하다 | `ExhaustedOnlyAtEnd`, `ContiguousPages` | `InfiniteFeed.cfg` |

`InfiniteFeed` 모델은 같은 조건이면 서버가 늘 같은 순서로 상품을 준다고 가정한다. 동점 기준이 없는 정렬은 이 가정을 깬다. `Checkout` 모델은 서버 액션 하나를 원자적 단계 하나로 본다. 위의 트랜잭션과 잠금 규칙이 그 가정을 지킨다.

`setCartItem`의 값 지정 규칙에는 따로 속성이 없다. 모델에서 같은 지정을 다시 받으면 상태가 바뀌지 않는다.
