---
id: checkout-payment
title: 주문과 결제
status: ready
api: [getCart, createOrder, getOrder, payOrder]
spec: spec/tla/Checkout.tla
properties: [StockNonNegative, StockConservation, AtMostOneOrderPerKey, CartClearedAfterOrder, AllowedActionsMatchStatus, ValidTransitions, PendingPaymentEnds]
---

# 주문과 결제

구매자가 장바구니 전체로 주문을 만들고 30분 안에 결제한다. 주문을 만들면 재고가 예약되고 장바구니가 빈다. 주문 화면의 버튼은 `Order.allowedActions`만 보고 그린다. 규칙은 [spec/tla/Checkout.tla](../../spec/tla/Checkout.tla)가 검증한다.

## 사용자 스토리

- 구매자로서 배송지를 적고 장바구니를 한 번에 주문하고 싶다.
- 구매자로서 버튼을 두 번 누르거나 네트워크가 끊겨도 주문이 하나만 생기기를 바란다.
- 구매자로서 결제 기한을 알고 그 안에 결제하고 싶다.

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

### CO-08 결제

- Given 주문이 `PENDING_PAYMENT`이고 `allowedActions`가 `[PAY, CANCEL]`이다
- When 사용자가 결제 수단(`CARD` 또는 `BANK_TRANSFER`)을 고르고 "결제하기"를 누른다
- Then `payOrder`가 `Idempotency-Key`와 함께 나가고, 응답 주문은 `PAID`, `allowedActions`는 `[CANCEL]`이다. 화면에는 "취소" 버튼만 남는다
- 검증: tla: AllowedActionsMatchStatus, ValidTransitions
- 검증: e2e: CO-08 결제하면 결제 완료가 되고 취소 버튼만 남는다

### CO-09 결제 재전송

- Given 결제 요청을 보냈고 응답이 오지 않았다
- When 클라이언트가 같은 결제 요청을 다시 보낸다
- Then `payOrder`는 200으로 현재 `PAID` 주문을 주고, 결제는 한 번만 일어난다
- 검증: tla: ValidTransitions
- 검증: e2e: CO-09 결제를 다시 보내도 결제 완료 주문 하나가 남는다

### CO-10 결제 기한

- Given 주문이 `PENDING_PAYMENT`다
- When 사용자가 주문 화면을 본다
- Then `paymentDueAt`이 "11월 24일 10:30까지"처럼 날짜와 시각으로 보인다. 기한이 지나면 주문은 `CANCELLED`가 되고, 예약한 재고가 돌아가고, "결제하기" 버튼이 사라진다
- Then 서버는 기한이 지난 `PENDING_PAYMENT` 주문을 응답 전에 취소한다. 그래서 응답의 `paymentDueAt`은 늘 미래이고, 프론트엔드는 기한을 직접 비교하지 않는다
- 검증: tla: PendingPaymentEnds, StockConservation
- 검증: e2e: CO-10 결제 기한이 지나면 주문이 취소되고 결제 버튼이 사라진다

### CO-11 결제할 수 없는 주문

- Given 화면을 연 뒤 주문이 기한 만료나 다른 탭의 취소로 `CANCELLED`가 되었다
- When 사용자가 "결제하기"를 누르고 `payOrder`가 409 `ORDER_NOT_PAYABLE`을 준다
- Then `Problem.detail` 문장을 보여 주고 주문을 다시 불러온다. 버튼은 새 `allowedActions`로 그린다
- 검증: tla: AllowedActionsMatchStatus
- 검증: e2e: CO-11 결제할 수 없는 주문이면 안내 뒤 주문을 다시 그린다

### CO-12 같은 결제 키를 다른 결제 수단으로 재전송

- Given 결제 요청이 성공했지만 응답을 받지 못했고, 사용자가 결제 수단을 바꿨다
- When 같은 `Idempotency-Key`로 다시 보내 `payOrder`가 422 `IDEMPOTENCY_KEY_REUSED`를 준다
- Then "이 결제는 이미 다른 결제 수단으로 처리되었습니다. 아래 주문 상태를 확인해 주세요"가 보이고 주문을 다시 불러온다. 버튼은 새 `allowedActions`로 그린다
- 검증: e2e: CO-12 같은 결제 키를 다른 결제 수단으로 보내면 이미 처리된 결제를 안내한다

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 제출 중에는 "주문하기"나 "결제하기"가 비활성이고 "처리 중"을 보여 준다. 폼 입력은 그대로 둔다 |
| empty | 장바구니가 비면 CO-01과 CO-06처럼 `/cart`로 보낸다 |
| error | 입력 오류는 CO-04. 409와 422는 CO-05, CO-06, CO-07, CO-11, CO-12. 네트워크 오류는 `role="alert"`로 "연결이 끊겼습니다"와 "다시 시도"를 보여 주고, 다시 시도는 같은 `Idempotency-Key`를 쓴다 |
| success | 주문 화면에 주문 번호, 상태 "결제 대기", 결제 기한, 결제 수단 선택, `allowedActions` 버튼이 보인다 |
