---
id: product-detail
title: 상품 상세
status: ready
api: [getProduct, getCart, setCartItem]
spec: none
properties: []
---

# 상품 상세

구매자가 상품 하나의 사진, 설명, 가격, 재고를 보고 원하는 수량을 장바구니에 담는다. 장바구니 규칙 자체는 [cart.md](cart.md)에 있다.

## 사용자 스토리

- 구매자로서 상품 사진과 설명을 보고 살지 정하고 싶다.
- 구매자로서 남은 재고를 보고 수량을 고르고 싶다.
- 구매자로서 상세 화면에서 바로 장바구니에 담고 싶다.

## 인수 조건

### PD-01 상세 보기

- Given 상품이 있다
- When 사용자가 `/products/{productId}`를 연다
- Then 상품명, 가격("39,000원"), 카테고리 링크, 재고 표시, 이미지(`Image.alt`를 `alt`로)가 보인다
- Then `description`은 평문으로 보이고 줄바꿈을 유지한다. HTML로 해석하지 않는다
- 검증: e2e: PD-01 상세 화면에 이름 가격 이미지 설명이 보인다

### PD-02 없는 상품

- Given `getProduct`가 404 `NOT_FOUND`를 준다
- When 사용자가 그 상품 주소를 연다
- Then HTTP 404 상태로 "상품을 찾을 수 없습니다" 화면과 상품 목록 링크가 보인다
- 검증: e2e: PD-02 없는 상품 주소는 404 화면을 보여 준다

### PD-03 수량 선택 범위

- Given 상품의 `stockQuantity`와 `maxPerOrder`가 있다
- When 사용자가 수량 입력을 본다
- Then 입력에 "수량" 레이블이 있고 범위는 1부터 `min(stockQuantity, maxPerOrder)`까지다
- 검증: e2e: PD-03 수량은 1부터 재고와 주문 한도 중 작은 값까지 고를 수 있다

### PD-04 재고 1개 상품

- Given 시드 데이터에 `stockQuantity`가 1인 상품이 있다
- When 사용자가 그 상품을 연다
- Then 재고 표시는 "품절 임박"이고 수량은 1보다 크게 고를 수 없다
- 검증: e2e: PD-04 재고 1개 상품은 수량을 1보다 크게 고를 수 없다

### PD-05 품절 상품

- Given 상품의 `stockStatus`가 `SOLD_OUT`이다
- When 사용자가 그 상품을 연다
- Then "품절" 문구가 보이고 수량 입력과 "장바구니 담기" 버튼은 비활성이다
- 검증: e2e: PD-05 품절 상품은 담기 버튼이 비활성이다

### PD-06 로그인 전 담기

- Given 로그인하지 않았다
- When 사용자가 "장바구니 담기"를 누른다
- Then `/login?returnTo=/products/{productId}`로 이동하고, 로그인 뒤 상세 화면으로 돌아온다
- 검증: e2e: PD-06 로그인 전에 담으면 로그인 뒤 상세 화면으로 돌아온다

### PD-07 장바구니 담기

- Given 로그인했고 장바구니에 이 상품이 `m`개 있다
- When 사용자가 수량 `n`을 고르고 "장바구니 담기"를 누른다
- Then Server Action이 `getCart`로 `m`을 읽고 `setCartItem`에 `min(m + n, maxPerOrder)`를 보낸다
- Then 헤더의 장바구니 수량이 바뀌고 `aria-live="polite"` 영역이 "장바구니에 담았습니다"를 읽는다
- 검증: e2e: PD-07 담기를 누르면 장바구니 수량이 늘고 안내가 읽힌다

### PD-08 담기 버튼 두 번 누르기

- Given 로그인했다
- When 사용자가 "장바구니 담기"를 빠르게 두 번 누른다
- Then 요청이 끝날 때까지 버튼이 비활성이라 수량은 한 번만 늘어난다. `setCartItem`은 값을 지정하므로, 같은 요청의 재전송은 결과를 바꾸지 않는다
- 검증: e2e: PD-08 담기를 두 번 눌러도 수량은 한 번만 늘어난다

### PD-09 담는 사이 재고 부족

- Given 화면을 연 뒤 다른 사용자의 주문으로 재고가 줄었다
- When 사용자가 "장바구니 담기"를 누르고 `setCartItem`이 409 `OUT_OF_STOCK`을 준다
- Then `Problem.detail` 문장이 버튼 옆에 보이고, 화면은 새 재고로 다시 그려진다
- 검증: e2e: PD-09 담는 사이 재고가 줄면 재고 부족 안내가 보인다

### PD-10 담은 뒤 알림과 장바구니 상태

- Given 로그인했다
- When 사용자가 "장바구니 담기"를 누르고 담기가 성공한다
- Then "알림" 영역에 "장바구니에 n개를 담았습니다." 토스트가 뜨고, 읽는 시간이 지나면 저절로 닫힌다. 읽는 시간은 1초에 공백을 뺀 글자마다 0.2초를 더한 값이고 5초보다 짧지 않다(`toastDuration`). 포인터나 키보드 포커스가 알림 영역에 있거나 탭이 가려져 있으면 시간이 멈추고, 돌아오면 남은 시간부터 다시 센다. 오류 토스트는 사용자가 닫을 때까지 남는다
- Then 토스트가 닫힌 뒤에도 담기 버튼 아래에 "장바구니에 n개 담겨 있습니다."와 "장바구니 보기" 링크가 남고, 포커스는 담기 버튼에 그대로 있다
- 검증: e2e: PD-10 toast: the add-to-cart toast closes on its own and the inline cart status stays on desktop

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 서버가 렌더링한다. 이미지 자리는 `Image.width`와 `Image.height` 비율로 미리 잡는다. 담기 요청 중에는 버튼이 비활성이고 "담는 중"을 보여 준다 |
| empty | 없다. 없는 상품은 PD-02 |
| error | `getProduct`가 500이면 `error.tsx`가 "상품을 불러오지 못했습니다"와 "다시 시도" 버튼을 보여 준다. 담기 실패는 PD-09 |
| success | PD-01, PD-07, PD-10 |
