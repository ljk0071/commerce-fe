---
id: checkout-payment
title: 주문과 결제
status: ready
api: [getCart, createOrder, getOrder, startPaymentCheckout, confirmPayment]
spec: spec/tla/Checkout.tla
properties: [StockNonNegative, StockConservation, AtMostOneOrderPerKey, CartClearedAfterOrder, AllowedActionsMatchStatus, ValidTransitions, PendingPaymentEnds, PaidAtOrderTotal, ChargedIffPaid]
---

# 주문과 결제

구매자가 장바구니 전체로 주문을 만들고 30분 안에 토스페이먼츠 결제위젯(SDK v2)으로 결제한다. 주문을 만들면 재고가 예약되고 장바구니가 빈다. 주문 화면의 버튼은 `Order.allowedActions`만 보고 그린다. 결제 금액은 서버가 정하고, 결제 승인과 금액 확인은 백엔드가 토스 시크릿 키로 한다. 규칙은 [spec/tla/Checkout.tla](../../spec/tla/Checkout.tla)가 검증한다.

결제는 세 화면을 거친다.

1. `/orders/{orderId}/payment`: 서버가 `startPaymentCheckout`을 부르고, 클라이언트 컴포넌트가 결제수단 위젯과 약관 위젯을 그린다. 결제 버튼은 `requestPayment`를 부른다.
2. `/orders/{orderId}/payment/success`: 토스가 `paymentKey`, `orderId`, `amount`를 붙여 돌려보내는 Route Handler다. `confirmPayment`를 부르고 주문 화면이나 실패 화면으로 보낸다.
3. `/orders/{orderId}/payment/fail`: 토스가 `code`, `message`를 붙여 돌려보내는 화면이다. 승인 거절도 이 화면으로 온다.

## 사용자 스토리

- 구매자로서 배송지를 적고 장바구니를 한 번에 주문하고 싶다.
- 구매자로서 버튼을 두 번 누르거나 네트워크가 끊겨도 주문이 하나만 생기기를 바란다.
- 구매자로서 결제 기한을 알고 그 안에 결제하고 싶다.
- 구매자로서 결제창을 닫거나 카드가 거절되어도 주문을 잃지 않고 다시 결제하고 싶다.
- 구매자로서 결제 완료 화면을 새로 고쳐도 두 번 결제되지 않기를 바란다.

## 인수 조건

### CO-01 주문서

- Given 로그인했고 장바구니에 상품이 있다
- When 사용자가 `/checkout`을 연다
- Then 서버가 계산한 주문 요약과 배송지 폼이 보인다. 입력의 `autocomplete`는 `name`, `tel`, `postal-code`, `address-line1`, `address-line2`다
- Then 장바구니가 비었으면 `/cart`로 이동한다
- 검증: e2e: CO-01 주문서에 주문 요약과 배송지 폼이 보인다

### CO-02 주문 생성

- Given 주문서 폼이 마운트될 때 UUID 하나를 `Idempotency-Key`로 만들었다
- When 사용자가 "주문하기"를 누르고 `createOrder`가 201을 준다
- Then 주문은 `PENDING_PAYMENT`이고 재고가 예약되며 장바구니가 빈다. 화면은 `/orders/{orderId}`로 이동한다
- 검증: tla: CartClearedAfterOrder, StockConservation
- 검증: e2e: CO-02 주문하면 결제 대기 주문 화면으로 이동한다

### CO-03 두 번 누르기와 재전송

- Given 주문 요청을 보냈고 응답이 오지 않았다
- When 사용자가 "주문하기"를 다시 누르거나 클라이언트가 재전송한다
- Then 같은 `Idempotency-Key`를 보내므로 주문은 하나만 생긴다. 서버가 200으로 돌려준 처음 주문 화면으로 이동한다
- 검증: tla: AtMostOneOrderPerKey
- 검증: e2e: CO-03 주문하기를 두 번 눌러도 주문이 하나만 생긴다

### CO-04 배송지 입력 오류

- Given 전화번호 형식이 틀렸다
- When `createOrder`가 400 `VALIDATION_FAILED`와 `errors: [{ field: "shippingAddress.phone" }]`를 준다
- Then 전화번호 입력 아래에 `message`가 보이고 `aria-invalid="true"`가 붙는다. 포커스는 첫 오류 입력으로 간다
- 검증: e2e: CO-04 배송지 오류가 입력 옆에 보이고 첫 오류에 포커스가 간다

### CO-05 마지막 재고를 다른 사용자가 먼저 주문

- Given 재고 1개인 상품을 내 장바구니에 담았고, 다른 사용자도 담았다
- When 다른 사용자가 먼저 주문하고, 내가 "주문하기"를 누른다
- Then `createOrder`가 409 `OUT_OF_STOCK`을 주고 "재고가 부족한 상품이 있습니다"와 장바구니 링크가 보인다. 재고, 장바구니, 주문은 바뀌지 않는다
- 검증: tla: StockNonNegative, StockConservation
- 검증: e2e: CO-05 다른 사용자가 마지막 재고를 먼저 주문하면 재고 부족 안내가 보인다

### CO-06 그 사이 비워진 장바구니

- Given 다른 탭에서 이미 주문해 장바구니가 비었다
- When 사용자가 이 탭에서 "주문하기"를 누르고 `createOrder`가 409 `CART_EMPTY`를 준다
- Then `/cart`로 이동하고 "장바구니가 비어 있어 주문하지 않았습니다"를 보여 준다
- 검증: e2e: CO-06 장바구니가 비었으면 주문하지 않고 장바구니로 보낸다

### CO-07 같은 키를 다른 배송지로 재전송

- Given 첫 주문 요청이 성공했지만 응답을 받지 못했고, 사용자가 배송지를 고쳤다
- When 같은 `Idempotency-Key`로 다시 보내 `createOrder`가 422 `IDEMPOTENCY_KEY_REUSED`를 준다
- Then "이미 접수된 주문이 있습니다"와 주문 목록 링크가 보인다. 새 키로 다시 보내지 않는다
- 검증: e2e: CO-07 같은 키로 다른 배송지를 보내면 이미 접수된 주문을 안내한다

### CO-10 결제 기한

- Given 주문이 `PENDING_PAYMENT`다
- When 사용자가 주문 화면을 본다
- Then `paymentDueAt`이 "11월 24일 10:30까지"처럼 날짜와 시각으로 보인다. 기한이 지나면 주문은 `CANCELLED`가 되고, 예약한 재고가 돌아가고, "결제하기" 링크가 사라진다
- Then 서버는 기한이 지난 `PENDING_PAYMENT` 주문을 응답 전에 취소한다. 그래서 응답의 `paymentDueAt`은 늘 미래이고, 프론트엔드는 기한을 직접 비교하지 않는다
- 검증: tla: PendingPaymentEnds, StockConservation
- 검증: e2e: CO-10 결제 기한이 지나면 주문이 취소되고 결제 버튼이 사라진다

### CO-13 결제 화면

- Given 주문이 `PENDING_PAYMENT`이고 `allowedActions`에 `PAY`가 있다
- When 사용자가 주문 화면의 "결제하기" 링크로 `/orders/{orderId}/payment`를 연다
- Then 서버가 `startPaymentCheckout`을 부르고, 위젯은 응답의 `clientKey`, `customerKey`로 초기화하고 `setAmount`에 응답의 `amount`를 그대로 넘긴다. 화면에 `orderName`과 결제할 금액이 보인다
- Then SDK를 불러오는 동안 "결제 수단을 불러오는 중"이 보이고, 결제 버튼은 `aria-disabled="true"`이며 이유를 `aria-describedby`로 읽는다. 결제수단과 약관 위젯이 모두 그려지고 필수 약관에 동의해 있어야 버튼이 켜진다
- Then SDK를 불러오지 못하면 `role="alert"`로 "결제 화면을 불러오지 못했습니다"와 "다시 불러오기"가 보인다
- 검증: e2e: CO-13 payment: the pay button waits for the widgets, and a failed SDK load offers a reload

### CO-14 결제 승인

- Given 결제 화면에서 결제 버튼을 눌렀다
- When 위젯이 `requestPayment`에 `tossOrderId`, `orderName`, 화면 origin 기준 절대 주소의 `successUrl`과 `failUrl`을 넘기고, 토스가 `successUrl`로 돌려보낸다
- Then Route Handler가 쿼리를 검사하고 `confirmPayment`를 부른다. `Idempotency-Key`는 `paymentKey`에서 만든 UUID v5다
- Then 200이면 `/orders/{orderId}?paid=1`로 303 이동하고, 상태 "결제 완료", "결제를 마쳤습니다", `Order.payment`의 결제 수단, 승인 시각, 영수증 링크가 보인다. "결제하기" 링크는 사라지고 "주문 취소"만 남는다
- 검증: tla: AllowedActionsMatchStatus, ValidTransitions, ChargedIffPaid
- 검증: e2e: CO-14 payment: paying through the Toss widget shows PAID with the payment summary

### CO-15 금액이 바뀐 결제

- Given 누군가 `successUrl`의 `amount`를 바꿨거나, 브라우저 콘솔에서 위젯 금액을 바꿔 인증했다
- When Route Handler가 그 `amount`로 `confirmPayment`를 부른다
- Then 백엔드는 토스를 부르지 않고 422 `PAYMENT_AMOUNT_MISMATCH`를 주고, 화면은 실패 화면에 `Problem.detail`과 "오류 코드 PAYMENT_AMOUNT_MISMATCH"를 보여 준다. 주문은 `PENDING_PAYMENT`로 남는다
- 검증: tla: PaidAtOrderTotal
- 검증: e2e: CO-15 payment: a tampered amount in the successUrl is refused with PAYMENT_AMOUNT_MISMATCH and the order stays PENDING_PAYMENT

### CO-16 결제 완료 주소 새로 고침

- Given 결제가 승인되어 주문이 `PAID`다
- When 사용자가 `successUrl`을 새로 고치거나 뒤로 가기로 다시 연다
- Then 같은 `paymentKey`라서 같은 `Idempotency-Key`가 나가고, `confirmPayment`는 토스를 다시 부르지 않고 200으로 현재 주문을 준다. 결제는 한 번이고 승인 시각도 그대로다
- 검증: tla: ChargedIffPaid
- 검증: e2e: CO-16 payment: loading the successUrl again replays the confirm with the same Idempotency-Key and charges once

### CO-17 결제창 닫기

- Given 토스 결제창이 열려 있다
- When 사용자가 결제창을 닫아 토스가 `failUrl`로 `code=PAY_PROCESS_CANCELED`를 보낸다
- Then 실패 화면 제목은 오류가 아니라 "결제를 취소했습니다"이고 오류 코드를 보여 주지 않는다. 주문이 아직 `PAY`를 허용하면 결제 기한과 "다시 결제하기" 링크가 보인다
- 검증: e2e: CO-17 payment: closing the Toss window lands on the fail page as a cancel with a retry link

### CO-18 토스가 거절한 결제

- Given 결제 인증은 끝났다
- When `confirmPayment`가 409 `PAYMENT_REJECTED`와 `tossCode`를 준다
- Then 실패 화면에 "결제하지 못했습니다", 토스 메시지(`Problem.detail`), "오류 코드 {tossCode}"가 보인다. 주문은 `PENDING_PAYMENT`로 남고 "다시 결제하기" 링크가 보인다
- Then 실패 화면의 `code`와 `message`는 URL에서 온 값이다. 코드는 대문자와 밑줄만, 메시지는 제어 문자를 빼고 200자까지만 보여 준다
- 검증: e2e: CO-18 payment: a Toss rejection at confirm shows the Toss message and keeps the order payable

### CO-19 결제할 수 없는 주문

- Given 화면을 연 뒤 주문이 기한 만료나 다른 탭의 취소로 `CANCELLED`가 되었다
- When 사용자가 `/orders/{orderId}/payment`를 열어 `startPaymentCheckout`이 409 `ORDER_NOT_PAYABLE`을 주거나, 승인 단계에서 `confirmPayment`가 같은 오류를 준다
- Then 위젯 대신 `Problem.detail` 문장과 "주문 상세로" 링크가 보인다. 실패 화면에서는 "다시 결제하기" 링크를 그리지 않는다
- 검증: tla: AllowedActionsMatchStatus
- 검증: e2e: CO-19 payment: an order that is no longer payable shows ORDER_NOT_PAYABLE instead of the widget

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 제출 중에는 "주문하기"가 비활성이고 "처리 중"을 보여 준다. 폼 입력은 그대로 둔다. 결제 화면은 서버가 `startPaymentCheckout`을 기다리는 동안 `orders/loading.tsx`의 스피너를, 위젯을 그리는 동안 CO-13의 스피너와 비활성 결제 버튼을 보여 준다 |
| empty | 장바구니가 비면 CO-01과 CO-06처럼 `/cart`로 보낸다 |
| error | 입력 오류는 CO-04. 주문의 409와 422는 CO-05, CO-06, CO-07. 결제는 CO-13(SDK), CO-15, CO-18, CO-19. 네트워크 오류는 `role="alert"`로 "연결이 끊겼습니다"와 "다시 시도"를 보여 주고, 다시 시도는 같은 `Idempotency-Key`를 쓴다. 승인 요청이 서버 오류로 끝나면 실패 화면이 "결제 승인 다시 요청"으로 같은 `successUrl`을 다시 연다. 키가 같으므로 두 번 결제되지 않는다 |
| success | 주문 화면에 주문 번호, 상태 "결제 대기", 결제 기한, `allowedActions`에 맞는 "결제하기" 링크와 "주문 취소" 버튼이 보인다. 결제 뒤에는 CO-14 |
