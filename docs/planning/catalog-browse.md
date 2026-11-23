---
id: catalog-browse
title: 상품 목록 탐색
status: ready
api: [listCategories, listProducts]
spec: spec/tla/InfiniteFeed.tla
properties: [AtMostOneInFlight, OneRequestWhileLoading, NoDuplicateItems, ContiguousPages, ExhaustedOnlyAtEnd, NoItemSkipped, StaleResponsesIgnored, FeedEventuallyExhausted]
---

# 상품 목록 탐색

구매자가 카테고리, 정렬, 검색어로 상품 목록을 좁혀 본다. 데스크톱은 페이지 번호 링크로, 모바일은 무한 스크롤로 다음 상품을 본다. 두 화면은 같은 `listProducts` 응답을 쓴다. 모바일 목록의 상태 기계는 [docs/architecture.md](../architecture.md)의 "무한 스크롤 상태 기계"와 [spec/tla/InfiniteFeed.tla](../../spec/tla/InfiniteFeed.tla)에 있다.

## 사용자 스토리

- 구매자로서 카테고리를 골라 그 종류의 상품만 보고 싶다.
- 구매자로서 최신순, 낮은 가격순, 높은 가격순으로 정렬하고 싶다.
- 구매자로서 상품명 일부로 검색하고 싶다.
- 데스크톱 구매자로서 페이지 번호로 원하는 위치에 바로 가고, 그 주소를 공유하고 싶다.
- 모바일 구매자로서 버튼을 누르지 않고 스크롤만으로 다음 상품을 보고 싶다.
- 키보드와 스크린 리더 사용자로서 스크롤 없이도 다음 상품을 불러오고 싶다.

## 인수 조건

화면 폭 768px 이상을 데스크톱, 768px 미만을 모바일로 본다. 시드 데이터는 상품 45개 이상, 카테고리 6개 이상이다. URL의 `page`는 1부터, API의 `page`는 0부터 센다.

### CB-01 카테고리 목록

- Given 카테고리가 6개 이상 있다
- When 사용자가 `/products`를 연다
- Then `listCategories` 응답 순서대로 카테고리 링크가 보이고, "전체" 링크에 `aria-current="page"`가 있다
- 검증: e2e: CB-01 카테고리 링크가 응답 순서대로 보인다

### CB-02 데스크톱 첫 페이지

- Given 데스크톱 화면이다
- When 사용자가 `/products`를 연다
- Then 상품 카드 20개와 페이지 번호 링크가 보이고, "1" 링크에 `aria-current="page"`가 있다
- Then 끝까지 스크롤해도 `/bff/` 요청이 나가지 않는다
- 검증: e2e: CB-02 데스크톱 첫 페이지에 상품 20개와 페이지 링크가 보인다

### CB-03 데스크톱 페이지 이동

- Given 데스크톱 화면에서 1페이지를 보고 있다
- When 사용자가 "2" 링크를 누른다
- Then URL이 `/products?page=2`가 되고, API에 `page=1`을 보낸 결과가 보인다
- Then 링크는 `<a href>`라서 JavaScript 없이도 같은 페이지가 열린다
- 검증: e2e: CB-03 페이지 링크를 누르면 URL과 목록이 바뀐다

### CB-04 잘못된 page 값

- Given 상품이 3페이지까지 있다
- When 사용자가 `/products?page=0`이나 `/products?page=abc`를 연다
- Then `/products`로 이동해 1페이지를 보여 준다
- When 사용자가 `/products?page=99`를 연다
- Then `listProducts`는 200, 빈 `content`, 정상 `page` 메타데이터를 준다. 빈 상태 문구와 "첫 페이지로" 링크가 보인다
- 검증: e2e: CB-04 잘못된 page 값은 1페이지로 보낸다

### CB-05 카테고리 필터

- Given 2페이지를 보고 있다
- When 사용자가 카테고리 링크 하나를 누른다
- Then URL에 `category=<slug>`가 붙고 `page`는 빠진다. 그 카테고리 상품만 1페이지부터 보인다
- 검증: e2e: CB-05 카테고리를 고르면 그 카테고리 상품만 1페이지부터 보인다

### CB-06 정렬

- Given 상품 목록을 보고 있다
- When 사용자가 정렬을 "낮은 가격순"으로 바꾼다
- Then URL에 `sort=PRICE_ASC`가 붙고 가격이 오름차순으로 보인다. 같은 가격이면 id가 큰 상품이 먼저다
- Then 같은 URL을 다시 열면 순서가 같다
- 검증: e2e: CB-06 낮은 가격순은 가격 오름차순이고 다시 열어도 순서가 같다

### CB-07 검색

- Given 상품명에 "코트"가 들어간 상품이 있다
- When 사용자가 검색창에 "  코트 "를 입력하고 제출한다
- Then URL에 `q=코트`가 붙고, 이름에 "코트"가 들어간 상품만 보인다
- Then 공백만 입력하고 제출하면 URL에 `q`가 붙지 않는다. 입력창은 `maxlength="100"`이다
- 검증: e2e: CB-07 검색어는 앞뒤 공백을 빼고 상품명 일부로 찾는다

### CB-08 검색 결과 없음

- Given 어떤 상품명에도 없는 검색어가 있다
- When 사용자가 그 검색어로 검색한다
- Then "검색 결과가 없습니다" 문구, 검색어, "전체 상품 보기" 링크가 보인다. 페이지 링크와 "더 보기" 버튼은 없다
- 검증: e2e: CB-08 결과가 없으면 빈 상태와 전체 상품 보기 링크가 보인다

### CB-09 모바일 무한 스크롤

- Given 모바일 화면에서 1페이지를 보고 있다
- When 사용자가 목록 끝까지 스크롤한다
- Then 다음 페이지 상품 20개가 목록 뒤에 붙고, 페이지 번호 링크는 보이지 않는다
- Then 응답을 기다리는 동안 더 스크롤해도 요청은 하나만 나간다
- 검증: tla: AtMostOneInFlight, OneRequestWhileLoading, ContiguousPages
- 검증: e2e: CB-09 모바일에서 끝까지 스크롤하면 다음 페이지가 붙는다

### CB-10 더 보기 버튼

- Given 모바일 화면에서 1페이지를 보고 있다
- When 키보드 사용자가 "더 보기" 버튼을 누른다
- Then 스크롤과 같은 `LOAD_MORE`가 일어나고 다음 페이지가 붙는다
- Then `aria-live="polite"` 영역이 "상품 20개를 더 불러왔습니다"를 읽고, 포커스는 새로 붙은 첫 상품 링크로 간다
- 검증: e2e: CB-10 더 보기 버튼으로 다음 페이지를 불러오고 새 첫 상품에 포커스가 간다

### CB-11 중복 상품 없음

- Given 모바일 목록을 내리는 사이에 새 상품이 등록되어 다음 페이지가 한 칸 밀린다
- When 다음 페이지가 도착한다
- Then 이미 보이는 상품은 다시 붙지 않는다
- 검증: tla: NoDuplicateItems

### CB-12 마지막 페이지

- Given 모바일 화면에서 마지막 바로 앞 페이지까지 받았다
- When 마지막 페이지가 도착한다
- Then 상태가 `exhausted`가 되고 "모든 상품을 봤습니다" 문구가 보인다. 감시 요소와 "더 보기" 버튼이 사라지고 요청이 더 나가지 않는다
- Then 시작 페이지부터 마지막 페이지까지의 상품이 하나도 빠지지 않는다
- 검증: tla: ExhaustedOnlyAtEnd, NoItemSkipped
- 검증: e2e: CB-12 마지막 페이지를 받으면 끝 문구가 보이고 요청이 멈춘다

### CB-13 다음 페이지 실패와 재시도

- Given 모바일 화면에서 다음 페이지 요청이 실패한다
- When 사용자가 "다시 시도" 버튼을 누른다
- Then 실패 전 목록은 그대로 있고, 같은 페이지를 다시 요청해 이어 붙인다. 자동 재시도는 하지 않는다
- 검증: tla: FeedEventuallyExhausted
- 검증: e2e: CB-13 다음 페이지 요청이 실패하면 다시 시도 버튼으로 이어서 받는다

### CB-14 조건을 바꾼 뒤 늦게 온 응답

- Given 모바일 화면에서 다음 페이지 응답을 기다리고 있다
- When 사용자가 정렬이나 검색어를 바꾼다
- Then 새 조건의 첫 페이지만 보인다. 나중에 도착한 옛 조건의 응답은 버린다
- 검증: tla: StaleResponsesIgnored
- 검증: e2e: CB-14 요청 중에 정렬을 바꾸면 옛 응답이 섞이지 않는다

### CB-15 감시 요소가 계속 보이는 경우

- Given 화면이 커서 다음 페이지를 붙인 뒤에도 감시 요소가 화면 안에 있다
- When 응답이 도착해 상태가 `idle`이 된다
- Then 사용자가 스크롤하지 않아도 다음 `LOAD_MORE`가 나간다. `IntersectionObserver`는 교차 여부가 바뀔 때만 알리므로, 상태가 `idle`이 될 때 감시 요소가 보이는지 다시 확인한다
- 검증: tla: FeedEventuallyExhausted
- 검증: e2e: CB-15 감시 요소가 계속 보이면 스크롤 없이 다음 페이지를 받는다

### CB-16 모바일에서 중간 페이지로 시작

- Given 모바일 화면이다
- When 사용자가 `/products?page=2`를 연다
- Then 2페이지 상품부터 보이고, 스크롤하면 3페이지가 이어 붙는다
- 검증: tla: ContiguousPages
- 검증: e2e: CB-16 모바일에서 page=2로 열면 2페이지부터 이어 붙인다

### CB-17 없는 카테고리

- Given 어떤 `Category.slug`와도 같지 않은 slug가 있다
- When 사용자가 `/products?category=<그 slug>`를 연다
- Then `listProducts`는 오류 대신 200과 빈 페이지를 준다. 제목은 "없는 카테고리", 개수는 "상품 0개"이고, 빈 상태 문구와 "전체 상품 보기" 링크가 보인다
- 검증: e2e: CB-17 없는 카테고리는 빈 목록과 전체 상품 링크를 보여 준다

## 화면 상태

| 상태 | 화면 |
| --- | --- |
| loading | 첫 페이지는 서버가 렌더링한다. 조건을 바꿀 때는 `loading.tsx`가 카드 자리 20개를 같은 비율로 그려 레이아웃이 밀리지 않는다. 모바일 다음 페이지는 목록 끝에 "불러오는 중" 표시를 두고 목록에 `aria-busy="true"`를 붙인다 |
| empty | CB-08의 빈 상태. 범위 밖 `page`는 CB-04, 없는 카테고리는 CB-17 |
| error | 첫 페이지가 실패하면 `error.tsx`가 "상품을 불러오지 못했습니다"와 "다시 시도" 버튼을 보여 준다. 모바일 다음 페이지 실패는 CB-13 |
| success | 카드마다 썸네일(`Image.alt`), 상품명, 가격("39,000원"), 재고 표시(`LOW_STOCK`은 "품절 임박", `SOLD_OUT`은 "품절")가 있다. 모바일 `exhausted`는 CB-12 |

## 검증 결과: 오프셋 페이지와 새 상품

`InfiniteFeed.cfg`는 상품이 바뀌지 않는 카탈로그를 검사한다. `InfiniteFeed_insert.cfg`는 서버가 페이지를 받는 사이에 새 상품을 목록 맨 앞(`sort=NEWEST`)에 넣는다. 두 모델 모두 이 문서의 `properties`를 통과한다.

- 새 상품이 맨 앞에 들어가면 다음 페이지가 한 칸 밀려, 이미 받은 상품을 다시 받는다. 리듀서가 id로 걸러 내므로 `NoDuplicateItems`는 성립한다.
- RESET 때 있던 상품은 모두 보인다(`NoItemSkipped`).
- 잃는 것은 둘이다. 피드가 시작된 뒤 맨 앞에 들어온 상품은 끝까지 내려도 보이지 않는다. 밀린 칸 수만큼 이미 본 상품을 다시 내려받는다.

TLC 반례는 [spec/tla/counterexamples/InfiniteFeed_insert_gap.cfg](../../spec/tla/counterexamples/InfiniteFeed_insert_gap.cfg)가 만든다. 상품 4개, 페이지 크기 2에서 `ShowsLatestResult`가 5단계 만에 깨진다.

1. 피드가 첫 페이지 `[4, 3]`을 보여 준다. 상태는 `idle`이다.
2. 서버가 상품 5를 맨 앞에 넣는다. 서버 목록은 `[5, 4, 3, 2, 1]`이 된다.
3. 사용자가 스크롤해 `page=1`을 요청한다.
4. 응답은 `[3, 2]`, `totalPages` 3이다. 3은 이미 있어 버리고 2만 붙인다. 목록은 `[4, 3, 2]`다.
5. 사용자가 다시 스크롤한다. `page=2` 응답 `[1]`이 마지막 페이지라 상태가 `exhausted`가 된다. 목록 `[4, 3, 2, 1]`에 상품 5가 없다.

반례를 다시 보려면 다음을 실행한다.

```sh
bash scripts/verify-specs.sh --model spec/tla/InfiniteFeed.tla spec/tla/counterexamples/InfiniteFeed_insert_gap.cfg
```

맨 앞 삽입만 보면 커서 페이지도 새 상품을 보여 주지 않는다. 커서 페이지로 바꿔서 줄어드는 것은 중복 전송이다. 오프셋 페이지가 상품을 건너뛰는 경우는 이미 받은 범위에서 상품이 빠질 때(삭제, 필터 제외)와 가격순 목록에서 가격이 바뀔 때다. 이 경우는 아직 모델에 없다. 커서 페이지를 정할 때 `InfiniteFeed.tla`에 삭제를 더해 확인한다.
