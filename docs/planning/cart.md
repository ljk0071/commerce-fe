---
id: cart
title: 장바구니
status: ready
api: [getCart, setCartItem, removeCartItem, removeCartItems]
spec: spec/tla/Checkout.tla
properties: [CartClearedAfterOrder]
---

# 장바구니

로그인한 구매자가 담은 상품의 수량을 바꾸고 지운다. 금액, 배송비, 합계는 모두 서버가 계산한 `Cart` 값을 그대로 보여 준다. 프론트엔드는 금액을 계산하지 않는다.

## 사용자 스토리

- 구매자로서 담은 상품과 합계를 한눈에 보고 싶다.
- 구매자로서 수량을 바꾸거나 상품을 빼고 싶다.
- 구매자로서 무료배송까지 얼마가 남았는지 알고 싶다.

## 인수 조건

### CT-01 장바구니 보기

- Given 로그인했고 장바구니에 상품이 2개 있다
- When 사용자가 `/cart`를 연다
- Then 담은 순서대로 상품명, 썸네일, `unitPrice`, `quantity`, `lineTotal`이 보이고, 아래에 `subtotal`, `shippingFee`, `total`이 보인다
- 검증: e2e: CT-01 장바구니에 담은 순서대로 항목과 합계가 보인다

### CT-02 수량 지정

- Given 장바구니에 상품 하나가 1개 있다
- When 사용자가 수량을 3으로 바꾼다
- Then `setCartItem`에 `quantity: 3`을 보내고, 응답의 `Cart`로 화면을 다시 그린다
- Then 같은 항목에 요청이 진행 중일 때 수량을 또 바꾸면, 앞 요청이 끝난 뒤 마지막 값 하나만 보낸다
- 검증: e2e: CT-02 수량을 바꾸면 서버가 준 합계로 다시 그린다

### CT-03 장바구니를 연 뒤 줄어든 재고

- Given 장바구니를 열 때 `maxQuantity`가 2였고, 그 뒤 다른 주문이 재고를 가져가 남은 재고가 1개다
- When 사용자가 수량을 2로 늘리고 `setCartItem`이 409 `OUT_OF_STOCK`을 준다
- Then `Problem.detail` 문장이 그 항목 옆에 보이고, 수량은 서버 값으로 돌아간다
- Then 장바구니를 다시 읽어 새 `maxQuantity`로 수량 버튼을 그린다. CT-10처럼 "+" 버튼이 멈춘다
- 검증: e2e: CT-03 장바구니를 연 뒤 재고가 줄면 재고 부족 안내와 새 상한이 보인다

### CT-04 항목 삭제

- Given 장바구니에 상품이 2개 있다
- When 사용자가 첫 항목의 "삭제"를 누른다
- Then 그 항목이 사라지고 `aria-live="polite"` 영역이 "<상품명>을 뺐습니다"를 읽는다. 포커스는 다음 항목의 수량 입력으로, 마지막 항목이었다면 장바구니 제목으로 간다
- Then 이미 없는 항목을 다시 지워도 `removeCartItem`은 200이고 화면은 바뀌지 않는다
- 검증: e2e: CT-04 항목을 지우면 목록에서 빠지고 포커스가 이어진다

### CT-05 배송비

- Given `subtotal`이 `Cart.freeShippingThreshold`(현재 50,000원)보다 적다
- When 사용자가 장바구니를 본다
- Then 배송비 3,000원과 "50,000원 이상 무료 배송까지 N원 남았습니다"가 보인다. 기준 금액과 N은 `freeShippingThreshold`와 `subtotal`에서 나온다. 프론트엔드는 기준 금액을 코드에 두지 않는다
- Then `subtotal`이 기준 금액 이상이면 배송비는 0원이다
- 검증: e2e: CT-05 소계에 따라 배송비가 3000원 또는 0원이다

### CT-06 빈 장바구니

- Given 장바구니가 비었다
- When 사용자가 `/cart`를 연다
- Then "장바구니가 비었습니다" 문구와 상품 목록 링크가 보인다. "주문하기" 버튼은 없다
- 검증: e2e: CT-06 빈 장바구니는 안내와 상품 목록 링크를 보여 준다

### CT-07 같은 요청 다시 보내기

- Given 수량 지정 응답이 네트워크 오류로 오지 않았다
- When 클라이언트가 같은 `setCartItem` 요청을 다시 보낸다
- Then 장바구니는 한 번 보낸 것과 같다. 수량은 더하지 않고 지정한다
- 검증: e2e: CT-07 같은 수량 지정을 두 번 보내도 결과가 같다

### CT-08 주문 뒤 빈 장바구니

- Given 장바구니에 상품이 있다
- When `createOrder`가 성공한다
- Then 같은 트랜잭션에서 장바구니가 비고, 헤더의 장바구니 수량은 0이다
- 검증: tla: CartClearedAfterOrder
- 검증: e2e: CT-08 주문하면 장바구니가 빈다

### CT-09 품절된 항목

- Given 장바구니의 항목 하나가 `stockStatus: SOLD_OUT`이다
- When 사용자가 장바구니를 본다
- Then 그 항목에 "품절" 표시와 "삭제" 버튼이 보이고, "주문하기" 버튼은 비활성이며 이유를 문장으로 보여 준다
- 검증: e2e: CT-09 품절 항목이 있으면 주문하기가 비활성이다

### CT-10 수량 상한

- Given 항목의 `CartItem.maxQuantity`는 장바구니를 읽은 때의 `min(재고, maxPerOrder)`다
- When 수량이 `maxQuantity`와 같다
- Then "+" 버튼은 `aria-disabled="true"`이고 눌러도 요청을 보내지 않는다. "최대 N개까지 담을 수 있습니다" 문구가 보이고 `aria-describedby`로 "+" 버튼에 연결된다
- When 수량이 `maxQuantity`보다 크다
- Then "지금은 최대 N개까지 주문할 수 있습니다. 수량을 줄여 주세요"가 보이고, "-" 버튼은 수량을 `maxQuantity`로 바로 줄인다
- When `maxQuantity`가 0이다
- Then "품절된 상품입니다. 삭제한 뒤 주문해 주세요"가 보인다
- 검증: e2e: CT-10 수량이 maxQuantity에 닿으면 + 버튼이 멈추고 상한 문구가 보인다

### CT-11 선택 삭제

- Given 장바구니에 상품이 3개 있다
- When 사용자가 두 항목의 체크박스를 고르고 "선택 삭제"를 누른다
- Then `removeCartItems`를 한 번 `?productId=…&productId=…`로 부르고, 응답의 `Cart`로 다시 그린다. 고른 두 항목이 함께 빠지고 하나만 남는다. 일부만 지워지는 일은 없다
- Then "상품 N개를 장바구니에서 삭제했습니다"를 읽고, 고른 표시는 비워지고, 포커스는 본문으로 간다
- Then 아무것도 고르지 않으면 "선택 삭제"는 `aria-disabled="true"`이고 눌러도 요청을 보내지 않는다
- Then "전체 선택"은 모든 항목을 고르고, 모두 고른 상태에서는 "전체 해제"로 바뀐다. 옆에 "N개 중 M개 선택"이 보인다
- Then 체크박스는 지울 항목을 고르는 데만 쓴다. "주문하기"는 여전히 장바구니 전체를 주문하므로 처음에는 아무것도 고르지 않은 상태다
- 검증: e2e: cart: ticked lines are removed together by 선택 삭제

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 첫 화면은 서버가 렌더링한다. 수량 변경 중에는 그 항목의 합계 자리에 "계산 중"을 보여 주고 나머지는 그대로 둔다 |
| empty | CT-06 |
| error | `getCart`가 실패하면 `error.tsx`가 "장바구니를 불러오지 못했습니다"와 "다시 시도"를 보여 준다. 항목 오류는 CT-03 |
| success | CT-01 |
