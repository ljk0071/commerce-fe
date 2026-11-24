---
id: orders
title: 주문 내역
status: ready
api: [listOrders, getOrder, cancelOrder]
spec: spec/tla/Checkout.tla
properties: [AllowedActionsMatchStatus, ValidTransitions, StockConservation, ChargedIffPaid]
---

# 주문 내역

구매자가 지난 주문을 최신순으로 보고, 상세를 열고, 취소한다. 목록은 상품 목록과 같은 `ResponsiveList`다. 데스크톱은 페이지 링크, 모바일은 무한 스크롤이다. 무한 스크롤 리듀서의 규칙은 [catalog-browse.md](catalog-browse.md)의 CB-09부터 CB-15까지와 같다. 결제는 [checkout-payment.md](checkout-payment.md)에 있다.

## 사용자 스토리

- 구매자로서 내 주문과 상태를 최신순으로 보고 싶다.
- 구매자로서 결제 전이나 배송 전 주문을 취소하고 싶다.
- 구매자로서 남이 내 주문을 볼 수 없기를 바란다.

## 인수 조건

### OR-01 데스크톱 주문 목록

- Given 데스크톱 화면이고 주문이 21개 이상 있다
- When 사용자가 `/orders`를 연다
- Then 최신 주문부터 20개와 페이지 링크가 보인다. 행마다 `orderNumber`, 주문 시각, 상태, `total`, "`firstLineName` 외 N건"이 있다
- 검증: e2e: OR-01 주문 목록이 최신순으로 20개씩 보인다

### OR-02 모바일 주문 목록

- Given 모바일 화면이고 주문이 21개 이상 있다
- When 사용자가 목록 끝까지 스크롤한다
- Then 다음 주문 20개가 이어 붙는다. 중복과 늦은 응답 처리는 상품 목록과 같다
- 검증: e2e: OR-02 모바일 주문 목록은 스크롤하면 이어 붙는다

### OR-03 주문 없음

- Given 주문이 없다
- When 사용자가 `/orders`를 연다
- Then "아직 주문이 없습니다"와 상품 목록 링크가 보인다
- 검증: e2e: OR-03 주문이 없으면 빈 상태를 보여 준다

### OR-04 주문 상세

- Given 내 주문이 있다
- When 사용자가 `/orders/{orderId}`를 연다
- Then 주문 시점 상품명과 가격(`OrderLine`), `subtotal`, `shippingFee`, `total`, 배송지, 상태, 시각이 보인다
- Then 버튼은 `allowedActions`에 있는 것만 그린다. `status`로 버튼을 계산하지 않는다
- Then `paymentDueAt`, `paidAt`, `cancelledAt`, `payment`는 늘 오고, 값이 없으면 `null`이다. `null`인 항목은 화면에 그리지 않는다
- 검증: tla: AllowedActionsMatchStatus
- 검증: e2e: OR-04 주문 상세는 allowedActions에 있는 버튼만 보여 준다

### OR-05 주문 취소

- Given 주문이 `PENDING_PAYMENT`나 `PAID`다
- When 사용자가 "취소"를 누르고 확인 대화 상자에서 "주문 취소"를 누른다
- Then `cancelOrder` 뒤 상태는 `CANCELLED`, `allowedActions`는 `[]`이고 예약한 재고가 돌아간다. `PAID`였다면 백엔드가 같은 요청 안에서 토스 결제 취소 API로 환불한다(OR-11)
- Then 확인 대화 상자는 모달 `<dialog>`다. 열리면 포커스가 "돌아가기" 버튼으로 가고, `Esc`로 닫히고, 닫히면 포커스가 "취소" 버튼으로 돌아온다
- 검증: tla: ValidTransitions, StockConservation
- 검증: e2e: OR-05 주문을 취소하면 취소됨이 되고 버튼이 사라진다

### OR-06 취소 재전송

- Given 취소 요청을 보냈고 응답이 오지 않았다
- When 클라이언트가 같은 취소 요청을 다시 보낸다
- Then `cancelOrder`는 200으로 현재 `CANCELLED` 주문을 주고, 재고는 한 번만 돌아간다
- 검증: tla: StockConservation
- 검증: e2e: OR-06 취소를 다시 보내도 재고는 한 번만 돌아간다

### OR-07 취소할 수 없는 주문

- Given 화면을 연 뒤 주문이 `SHIPPED`가 되었다
- When 사용자가 "취소"를 누르고 `cancelOrder`가 409 `ORDER_NOT_CANCELLABLE`을 준다
- Then `Problem.detail` 문장을 보여 주고 주문을 다시 불러온다. 버튼은 새 `allowedActions`로 그린다
- 검증: tla: AllowedActionsMatchStatus
- 검증: e2e: OR-07 취소할 수 없는 주문이면 안내 뒤 주문을 다시 그린다

### OR-08 다른 사용자의 주문

- Given 다른 사용자의 주문 id를 안다
- When 사용자가 그 주문 주소를 연다
- Then `getOrder`가 404 `NOT_FOUND`를 주고 "주문을 찾을 수 없습니다" 화면이 보인다. 주문이 있는지 알려 주지 않는다
- 검증: e2e: OR-08 다른 사용자의 주문은 404 화면을 보여 준다

### OR-09 상태 이름

- Given 주문 상태가 다섯 가지다
- When 사용자가 목록이나 상세를 본다
- Then `PENDING_PAYMENT`는 "결제 대기", `PAID`는 "결제 완료", `SHIPPED`는 "배송 중", `DELIVERED`는 "배송 완료", `CANCELLED`는 "취소됨"으로 보인다. 색만으로 상태를 구분하지 않는다
- 검증: e2e: OR-09 주문 상태가 한국어 이름으로 보인다

### OR-10 결제 정보

- Given 주문이 토스로 결제되었다
- When 사용자가 주문 상세를 연다
- Then "결제 정보"에 `Order.payment.method`(토스 응답 그대로, 예 "카드", "계좌이체"), `approvedAt`, 영수증 링크가 보인다. 영수증 링크는 `receiptUrl`이 `https:` 주소일 때만 그린다
- Then 결제 전 주문은 `payment`가 `null`이라 이 영역을 그리지 않는다
- 검증: e2e: OR-10 payment: paying through the Toss widget shows PAID with the payment summary

### OR-11 결제한 주문 취소와 환불

- Given 주문이 `PAID`다
- When 사용자가 주문을 취소한다
- Then 백엔드가 토스 결제 취소 API로 전액을 환불하고 나서 주문을 `CANCELLED`로 바꾼다. 환불이 실패하면 주문은 `PAID`로 남고 `Problem.detail`이 보인다. 다시 취소해도 환불은 한 번만 된다
- 검증: tla: ChargedIffPaid, StockConservation

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 목록과 상세는 서버가 렌더링한다. 모바일 다음 페이지는 상품 목록과 같다. 취소 중에는 대화 상자의 "주문 취소" 버튼이 비활성이다 |
| empty | OR-03 |
| error | `listOrders`나 `getOrder`가 500이면 `error.tsx`가 "주문을 불러오지 못했습니다"와 "다시 시도"를 보여 준다. 취소 오류는 OR-07 |
| success | OR-01, OR-04 |
