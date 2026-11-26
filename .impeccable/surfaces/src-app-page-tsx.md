---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/products/[id]/page.tsx","src/app/cart/page.tsx","src/app/checkout/page.tsx","src/app/orders/page.tsx","src/app/orders/[id]/page.tsx","src/app/orders/[id]/payment/page.tsx","src/app/orders/[id]/payment/fail/page.tsx","src/app/login/page.tsx","src/app/signup/page.tsx","src/app/credits/page.tsx","src/app/not-found.tsx","src/app/error.tsx","src/app/layout.tsx"]
---

# 상점 화면 (OFFHOUR storefront)

## Scope and mode

- 대상: 상품 목록(데스크톱 페이지 번호, 모바일 무한 스크롤), 상품 상세, 장바구니, 주문서, 결제와 결제 결과, 주문 내역과 주문 상세(취소 확인 대화상자), 로그인, 회원가입, 사진 출처, 없는 페이지와 오류 화면, 헤더와 푸터, 토스트, 빈 상태와 오류 상태.
- Mode: Operate. 쇼핑객은 상품을 찾고, 담고, 적고, 결제하고, 취소한다. 화면은 먼저 이 범주의 일하는 상점이고, 배치·내비게이션·컨트롤은 웹 표준 그대로다.

## Audience, job, constraints

- 휴대폰으로 지하철이나 저녁 소파에서 둘러보는 쇼핑객과, 낮에 책상에서 PC로 비교하는 쇼핑객. 테마는 OS 설정을 따른다.
- 증거는 목 서버가 만든 가짜 상품과 Unsplash 라이선스 사진뿐이다. 후기와 판매량은 지어내지 않는다. 사진 출처는 `/credits`에 있다.
- 동작, 문구의 뜻, 계약, 소셜 버튼과 토스 위젯의 모양은 바꾸지 않는다. WCAG 2.2 AA, 44px 터치 대상, 320px 넘침 없음.

## Chosen direction: 국내 편집숍 정보형 (29CM, W컨셉)

운영자가 레퍼런스를 지정했다. 구조와 정보 순서는 29CM과 W컨셉, 절제된 시각은 Toteme와 Kith의 상품 목록이다. 이전 방향(크라프트 쇼핑백과 고무 도장)은 운영자가 거부해 걷어냈다. 이 회차에는 방향 탐색(세계관 주사위)을 하지 않았다.

- 흰 바탕, 거의 검정 글자. 색은 상품 사진에서만 나오고 체계가 칠하는 색은 할인율 빨강 하나다.
- 상품 사진 칸은 4:5, 옅은 회색 바탕, 테두리·그림자·둥근 모서리 없음.
- 글자는 작고 단정하다. 브랜드 12px 굵게, 상품명 13px 두 줄 말줄임, 가격 14px 굵게, 본문 14px, 페이지 제목 18~22px 굵게. 모두 rem이라 OS 글자 크기를 따른다.
- 면을 가르는 것은 1px 선이고, 칠해진 판은 화면의 결정 버튼 하나뿐이다.
- 상태는 색이 아니라 낱말이다. 품절은 사진 위 반투명 덮개, 재고 적음은 작은 회색 글자, 주문 상태는 회색 바탕 글자 칩이다.

## Direction contract

THESIS: 쇼핑객이 먼저 보는 것은 사진과 가격이다. 체계는 그 둘을 방해하지 않는 1px 선과 작은 글자로만 만들어지고, 할인율 하나에만 색을 쓴다.

OWN-WORLD: 흰 바탕(다크는 #111) 위에 1px 선으로 구획된 정보형 상점이다. 상품 사진은 4:5 옅은 회색 칸을 꽉 채우고, 그 아래 브랜드·상품명·가격이 같은 순서로 쌓인다. 버튼은 검정 꽉 찬 결정 하나와 흰 바탕 1px 테두리 보조뿐이다. 글꼴은 Pretendard 한 벌이고 위계는 크기와 굵기로만 만든다.

STORY: 쇼핑객은 헤더의 카테고리 메뉴나 검색으로 목록에 들어와, 4열 격자에서 사진과 가격을 훑고, 상세에서 왼쪽 큰 사진과 오른쪽 구매 열을 읽고, 모바일에서는 화면 아래 고정된 "장바구니 담기" 하나로 담는다. 주문서에서는 오른쪽 요약이 따라오고 금액 바로 아래가 결정 버튼이다.

FIRST VIEWPORT: 상품 목록, 1280x800. 흰 바탕. 헤더 첫 줄 왼쪽에 워드마크 "OFFHOUR"(1.125rem 700, 시그니처 블루), 가운데 22rem 검색칸과 보조 버튼, 오른쪽에 장바구니·주문 내역·로그인. 둘째 줄에 카테고리 텍스트 메뉴(현재 항목만 검정 700에 2px 밑선). 블록 아래 1px 선. 본문은 제목 "전체 상품"(1.375rem 700), 그 아래 "총 119개"(회색)와 오른쪽 정렬 링크를 1px 선이 받치고, 네 열 격자에 카드가 열 간격 0.75rem, 행 간격 2.25rem으로 놓인다. 주 행동은 카드 링크와 검색이다. 동작은 버튼 누름 0.98배, 토스트 0.2초, 아래로 스크롤할 때 헤더 숨김뿐이다.

FORM: 운영자 지정(국내 편집숍 정보형). 주사위를 굴리지 않았다.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- 상점 이름은 OFFHOUR로 정했고 데모 고지 문구도 확정됐다(PRODUCT.md).
- 상품 상세의 배송비 줄은 공개 엔드포인트가 없어 금액 없이 "주문 금액에 따라 장바구니에서 계산됩니다."로 둔다. 계약에 상점 설정(무료 배송 기준, 기본 배송비)이 생기면 금액을 적는다.
