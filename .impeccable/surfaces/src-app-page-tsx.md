---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/products/[id]/page.tsx","src/app/cart/page.tsx","src/app/checkout/page.tsx","src/app/orders/page.tsx","src/app/orders/[id]/page.tsx","src/app/orders/[id]/payment/page.tsx","src/app/orders/[id]/payment/fail/page.tsx","src/app/login/page.tsx","src/app/signup/page.tsx","src/app/not-found.tsx","src/app/error.tsx","src/app/layout.tsx"]
---

# 상점 화면 (모아 상점 storefront)

## Scope and mode

- 대상: 상품 목록(데스크톱 페이지 번호, 모바일 무한 스크롤), 상품 상세, 장바구니, 주문서, 결제와 결제 결과, 주문 내역과 주문 상세(취소 확인 대화상자), 로그인, 회원가입, 없는 페이지와 오류 화면, 헤더와 푸터, 토스트, 빈 상태와 오류 상태.
- Mode: Operate. 쇼핑객은 상품을 찾고, 담고, 적고, 결제하고, 취소한다. 화면은 먼저 이 범주의 일하는 상점이고, 세계는 글꼴, 색, 밀도, 서명 동작 하나로만 들어온다. 배치, 내비게이션, 컨트롤은 웹 표준 그대로다.

## Audience, job, constraints

- 휴대폰으로 지하철이나 저녁 소파에서 둘러보는 쇼핑객과, 낮에 책상에서 PC로 비교하는 쇼핑객. 테마는 OS 설정을 따른다.
- 증거는 목 서버의 글자 SVG(파스텔 바탕에 상품명 첫 글자)뿐이다. 사진, 후기, 판매량은 지어내지 않는다.
- 동작, 문구의 뜻, 계약, 소셜 버튼과 토스 위젯의 모양은 바꾸지 않는다. WCAG 2.2 AA, 44px 터치 대상, 320px 넘침 없음.

## Chosen direction: 편집숍 크라프트 쇼핑백과 고무 도장

성수동 편집숍이 건네는 갈색 크라프트 쇼핑백, 그 위에 찍힌 도장, 안에 든 흰 라벨. 다크 테마는 같은 가게의 검은 크라프트 백이다.

- Raise (variable-font-specimen에서): 장식이 없다. 상품의 글자 타일과 도장 글자가 정체성을 모두 진다. 질감, 일러스트, 맛보기 아이콘을 넣지 않는다.
- Raise (emigre-bitmap-specimen에서): 잉크는 둘이다. 글자와 판은 먹, 도장은 군청. 그 밖의 색은 상품의 것이거나 상태(호박, 빨강)다.
- Raise (rw-manual-acetate-tab-board에서): 상태 어휘가 하나다. 고를 수 있음은 먹 외곽선, 현재와 선택은 안쪽에 선을 하나 더 두른 도장 자국, 누르는 중은 0.97배, 쓸 수 없음은 바랜 라벨, 오류는 빨간 테두리를 두른 라벨 쪽지.
- Raise (rw-timetable-slide-rack에서): 위계는 굵기, 반전, 선이 만든다. 화면의 결정 하나만 반전된 먹 판이다.
- Raise (pop-culture-shelf-vertical-video-feed-surface에서): 상품 사진은 제 칸을 직각으로 끝까지 채우고, 사진 위에는 상태 도장 말고 아무것도 얹지 않는다.
- 경쟁 대안(competitive): wayfinding-cartography-signage-midnight-transit-diagram. 주문 흐름을 노선과 역으로 그리면 주문 상태는 더 또렷하지만, 편집숍 쇼핑객이 알아보는 물건은 아니다.
- IMPECCABLE'S PICK(내 1순위 후보): 옷의 행택과 케어 라벨. 위험: 패션 쇼핑몰이 가장 흔히 쓰는 모티프라 익숙하다.
- 표준 출구(canon): 흰 바탕 미니멀 격자 상점. 고르지 않았다.
- 회의를 열 수 없는 위임 실행이라 결정 페이지를 띄우지 않았고, 운영자 지시대로 impeccable이 제시하는 배정 방향을 그대로 골랐다.

## Direction contract

THESIS: 서버가 정한 상태(재고, 주문 상태, 지금 고른 것)는 크라프트 백에 찍힌 도장 자국으로 읽힌다. 흰 바탕에 둥근 카드와 떠 있는 요약 상자를 늘어놓는 커머스 템플릿을 거부한다.

OWN-WORLD: 라이트는 갈색 크라프트 바탕, 다크는 검은 크라프트 바탕이 화면 전체를 덮는다. 글자, 링크, 결정 판은 먹 한 색, 도장은 군청 한 색이다. 일하는 면(입력칸, 요약, 토스트, 대화상자)은 직각으로 자른 라벨 종이다. 낮에는 흰 라벨, 밤에는 크라프트 라벨이다. 컨트롤은 2px 먹 외곽선의 직사각형이고, 둥근 알약과 그림자 카드가 없다. 제목과 도장은 Black Han Sans, 본문과 숫자는 기기 고딕이다.

STORY: 쇼핑객은 첫 화면에서 이 가게의 봉투와 도장을 알아보고, 상품을 골라 같은 단계로 담고, 배송지를 적고, 금액 바로 위의 결정 판을 눌러 결제한다. 재고와 주문 상태는 언제나 도장으로 읽힌다.

FIRST VIEWPORT: 상품 목록, 1280x800. 크라프트 바탕. 맨 위 3.75rem 헤더의 왼쪽에 −2° 기운 군청 이중 테두리 도장 "모아 상점", 오른쪽에 메뉴 링크, 아래에 2px 먹 선. 그 아래 Black Han Sans 2.25rem 제목 "전체 상품"과 흐린 먹 "상품 120개", 흰 라벨 검색칸과 먹 외곽선 검색 버튼, 직사각형 카테고리 태그(현재는 이중 테두리 도장 자국), 정렬 링크. 다섯 열 격자에 직각으로 자른 글자 타일, 품절 임박과 품절은 타일 왼쪽 아래 모서리에 −3° 기운 도장. 주 행동은 카드 링크와 검색이다. 서명 동작: 상태 도장. 동작 문법: 사용자의 행동으로 상태가 바뀔 때 도장이 180ms 동안 1.12배에서 1배로 눌려 찍힌다(exponential ease-out). 담기 뒤에는 쪽지 문장 속 수량 "N개" 도장이, 결제 완료 뒤에는 주문 상태 도장이 찍힌다. 무료 배송이 된 배송비 "무료"도 도장이다. 동작 줄이기 설정에서는 바로 나타난다.

FORM: 내 근거 후보 7개 중 6번(편집숍 크라프트 쇼핑백과 고무 도장). seed:beb0d93b2394b365

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- 상점 이름 "모아 상점"과 데모 고지 문구는 여전히 미정이다(PRODUCT.md).
