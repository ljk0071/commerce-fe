---
name: 모아 상점
description: 한국어 쇼핑객을 위한 데모 패션 편집숍의 커머스 화면
colors:
  evergreen-ink: "#1d5c47"
  evergreen-ink-deep: "#164a39"
  evergreen-ink-night: "#86d3b3"
  evergreen-wash: "#e3f0ea"
  on-evergreen: "#ffffff"
  counter-paper: "#faf9f6"
  counter-paper-night: "#121314"
  card-white: "#ffffff"
  card-night: "#1c1d20"
  sunken-linen: "#f1efea"
  sunken-night: "#26282c"
  receipt-ink: "#1b1c1f"
  receipt-ink-night: "#ececee"
  muted-graphite: "#575a61"
  muted-graphite-night: "#a9acb3"
  hairline: "#dcd9d1"
  hairline-night: "#3a3d42"
  control-stroke: "#74777e"
  control-stroke-night: "#8d9097"
  alert-red: "#b3261e"
  alert-red-night: "#ffb4ab"
  alert-wash: "#fceeee"
  low-stock-amber: "#8a4b00"
  in-stock-green: "#1d6b33"
  focus-blue: "#0b57d0"
  focus-blue-night: "#a8c7fa"
  dialog-scrim: "rgb(0 0 0 / 0.45)"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "clamp(1.5rem, 1.25rem + 1vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.3
  title:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
  amount:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.3
    fontFeature: "tnum"
  decision:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-small:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  price:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    fontFeature: "tnum"
  label:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4
  badge:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  small: "0.5rem"
  base: "0.75rem"
  pill: "999px"
spacing:
  page-inline: "clamp(1rem, 0.5rem + 2.5vw, 2rem)"
  target: "24px"
  target-touch: "44px"
  control: "2.75rem"
  control-touch: "3rem"
  control-large: "3.25rem"
  header: "3.75rem"
components:
  button-primary:
    backgroundColor: "{colors.evergreen-ink}"
    textColor: "{colors.on-evergreen}"
    rounded: "{rounded.small}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control}"
  button-primary-hover:
    backgroundColor: "{colors.evergreen-ink-deep}"
    textColor: "{colors.on-evergreen}"
  button-decision:
    backgroundColor: "{colors.evergreen-ink}"
    textColor: "{colors.on-evergreen}"
    typography: "{typography.decision}"
    rounded: "{rounded.small}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control-large}"
  button-secondary:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.receipt-ink}"
    rounded: "{rounded.small}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control}"
  button-danger:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.alert-red}"
    rounded: "{rounded.small}"
    padding: "0.5rem 1.25rem"
  button-danger-solid:
    backgroundColor: "{colors.alert-red}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.small}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control-large}"
  input:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.receipt-ink}"
    rounded: "{rounded.small}"
    padding: "0.5rem 0.875rem"
    height: "{spacing.control}"
  chip:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.receipt-ink}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.875rem"
    height: "2.25rem"
  chip-selected:
    backgroundColor: "{colors.receipt-ink}"
    textColor: "{colors.counter-paper}"
    rounded: "{rounded.pill}"
  card:
    backgroundColor: "{colors.card-white}"
    rounded: "{rounded.base}"
  product-media:
    backgroundColor: "{colors.sunken-linen}"
    rounded: "{rounded.base}"
  empty-state:
    backgroundColor: "{colors.card-white}"
    rounded: "{rounded.base}"
    padding: "3rem 1.5rem"
---

# Design System: 모아 상점

## Overview

**Creative North Star: "The Edit Counter"**

편집숍의 계산대처럼, 고른 물건을 정갈하게 놓고 거래를 또렷하게 끝내는 화면이다. 미색 바탕(counter-paper) 위에 흰 카드와 상품 사진이 놓이고, 색은 상록 잉크 하나만 쓴다. 장식은 없고, 상품명과 가격과 다음 행동이 화면의 전부다.

밀도는 중간이다. 목록은 사진 비율 4:5의 격자로 상품을 많이 보여 주고, 상세와 결제는 한 열로 좁혀 결정을 하나씩 받는다. 라이트와 다크 두 테마는 같은 역할 이름을 공유하고 `light-dark()`로 값만 바뀐다.

컴포넌트의 지향점은 "선명하고 단호함"이다. 결정을 받는 버튼(장바구니 담기, 주문하기, 결제하기, 주문 취소 확인)은 컨트롤보다 높은 단색 면과 굵은 글자로 화면에서 가장 무겁다. 칩과 페이지 링크 같은 컨트롤은 흐린 실선이 아니라 진한 컨트롤 선으로 그린다. 영수증의 끝인 합계 금액은 그 카드에서 가장 큰 글자다.

**Key Characteristics:**
- 강조색은 상록 잉크 하나다. 주 행동, 현재 위치, 링크에만 쓴다.
- 깊이는 그림자가 아니라 바탕, 카드, 움푹한 면(sunken)의 세 단계 색으로 만든다.
- 가격은 굵기 800과 고정폭 숫자로 쓴다. 합계와 결제할 금액은 1.5rem으로 그 카드에서 가장 크다.
- 결정 버튼은 컨트롤보다 높은 3.25rem에 1.125rem/700 라벨이다.
- 터치 화면에서는 누를 수 있는 모든 것이 44px 이상이다.
- 모든 색 조합은 라이트와 다크에서 WCAG 2.2 AA 대비를 넘는다.

## Colors

미색 종이 위에 짙은 상록 잉크 한 색을 쓰는 팔레트다. 상태 색(경고, 재고, 오류)은 정보를 전할 때만 나온다.

### Primary
- **상록 잉크 (Evergreen Ink)**: 주 버튼 면, 링크, 현재 메뉴 표시, 텍스트 커서, 체크박스와 라디오의 강조색. 다크 테마에서는 밝은 민트(evergreen-ink-night)로 바뀌고, 그 위 글자는 짙은 녹색이다.
- **깊은 상록 (Evergreen Ink Deep)**: 주 버튼과 링크의 hover.
- **상록 물빛 (Evergreen Wash)**: 장바구니에 담긴 상태 문구처럼, 성공을 조용히 남겨 두는 배경.

### Neutral
- **계산대 종이 (Counter Paper)**: 페이지 바탕. 흰 카드보다 한 단계 따뜻하다.
- **카드 흰색 (Card White)**: 카드, 입력란, 보조 버튼, 토스트의 면.
- **움푹한 리넨 (Sunken Linen)**: 상품 사진 자리, hover 배경, 비활성 버튼, 스크롤바 트랙.
- **영수증 잉크 (Receipt Ink)**: 본문 글자. 선택된 카테고리 칩의 면에도 쓴다.
- **흐린 흑연 (Muted Graphite)**: 보조 문구, 힌트, 고르지 않은 정렬 링크.
- **실선 (Hairline)**: 구분선과 카드 테두리.
- **컨트롤 선 (Control Stroke)**: 입력란, 버튼, 칩, 페이지 링크의 테두리. 실선보다 진해서 비텍스트 대비 3:1을 넘는다(라이트 4.48:1, 다크 5.27:1).

### Status
- **경보 빨강 (Alert Red)**: 오류 문구, 필수 표시, 위험 버튼 글자와 테두리, 되돌릴 수 없는 확인 버튼의 면. 오류 상자 배경은 경보 물빛(alert-wash).
- **품절 임박 호박색 (Low Stock Amber)**, **재고 있음 녹색 (In Stock Green)**: 재고 배지의 글자와 테두리에만 쓴다.
- **포커스 파랑 (Focus Blue)**: 키보드 포커스 테두리 3px. 상록 잉크와 구분되도록 일부러 다른 색이다.

### Named Rules
**The One Ink Rule.** 강조색은 상록 잉크 하나다. 두 번째 브랜드 색을 들이지 않는다. 상태 색은 상태를 말할 때만 쓴다.

**The Focus Is Not Brand Rule.** 포커스 테두리는 상록 잉크가 아니라 포커스 파랑이다. 주 버튼 위에서도 포커스가 보여야 하기 때문이다.

## Typography

**Body Font:** system-ui (Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic 순으로 대체)

**Character:** 기기의 한글 시스템 글꼴 한 벌로 모든 글을 쓴다. 위계는 크기보다 굵기로 만든다.

### Hierarchy
- **Headline** (700, clamp 1.5rem to 2rem, 1.3): 페이지 제목. 한 화면에 하나.
- **Title** (700, 1.25rem, 1.3): 결제 금액, 배송지 같은 구역 제목과 주문서의 배송지 legend. 빈 상태의 안내 문장도 이 크기다.
- **Amount** (800, 1.5rem, tabular-nums): 상품 상세 가격, 합계, 결제할 금액. 라벨("합계", "결제할 금액")은 1rem/700으로 같은 기준선에 둔다.
- **Decision** (700, 1.125rem): 폭을 채우는 결정 버튼의 라벨. 헤더의 상점 이름도 이 크기를 굵기 800으로 쓴다.
- **Body** (400, 1rem, 1.6): 본문과 상품 설명. 단어 중간에서 줄을 바꾸지 않는다(`word-break: keep-all`).
- **Body small** (400, 0.9375rem, 1.6): 메뉴, 칩, 정렬 링크, 날짜, 보조 문구.
- **Price** (800, 1rem, tabular-nums): 목록 카드, 장바구니와 주문 상품 줄의 가격. 목록에서 세로로 맞아야 한다.
- **Label** (600, 0.875rem): 폼 라벨, 힌트, 이동 경로. 주문 상태 배지는 같은 크기를 굵기 700으로 쓴다.
- **Badge** (700, 0.8125rem): 재고 배지.

### Named Rules
**The Weight Before Size Rule.** 위계는 굵기(400, 600, 700, 800)로 먼저 만든다. 새 글자 크기를 더하기 전에 굵기로 해결되는지 본다.

**The Receipt Total Rule.** 합계 금액은 그 카드에서 가장 큰 글자(Amount)다. 카드 제목이나 라벨이 금액보다 크거나 무거우면 안 된다.

**The Never Shrink Input Rule.** 입력란 글자는 `max(1rem, 1em)`보다 작게 두지 않는다. iOS가 확대하지 않게 하려는 것이다.

## Layout

- 콘텐츠 최대 폭은 76rem이고, 좌우 여백은 `page-inline`(1rem부터 2rem까지 유동)이다.
- 기본 분기점은 `48em`이다. 기본 글자 크기에서 768px이고, OS 글자 크기를 키우면 함께 움직인다. 그보다 좁으면 목록이 무한 스크롤, 넓으면 페이지 번호 링크다. 상품 상세의 두 열과 취소 확인 버튼의 가로 배치도 이 분기점을 따른다.
- 요약 카드가 옆에 서는 두 열(장바구니, 주문서, 주문 상세, 결제)은 `60em`(기본 960px)부터다. 그보다 좁으면 한 열이다.
- 상품 격자는 `auto-fill`이다. 모바일은 최소 10rem 칸으로 두 열, 데스크톱은 최소 13rem 칸으로 네다섯 열이다. 행 간격이 열 간격보다 넓다(모바일 1.75rem, 1rem / 데스크톱 2.25rem, 1.5rem). 목록과 페이지 번호(모바일은 "더 보기") 사이는 2.5rem으로 행 간격보다 넓다.
- 상세와 주문 화면은 데스크톱에서 본문과 오른쪽 요약 카드의 두 열(요약 22rem), 모바일에서 한 열이다.
- 주문서는 32rem 폼 바로 옆에 4rem 간격으로 요약 열을 둔다. 모바일에서는 주문 상품과 결제 예정 금액이 폼보다 먼저 온다.
- 상품 상세의 정보 열과 주문서의 요약 열은 스크롤해도 헤더 아래 1.5rem에 붙어 있다(`position: sticky`).
- 헤더는 3.75rem 높이로 위에 붙어 있고, 아래로 스크롤하면 숨는다.
- 320px 폭에서도 가로로 넘치지 않는다.

## Elevation & Depth

평평한 체계다. 깊이는 바탕(counter-paper), 카드(card-white), 움푹한 면(sunken-linen) 세 단계의 색 차이와 1px 실선으로 만든다. 그림자는 화면 위에 떠 있는 토스트 하나에만 있다. 헤더는 그림자 대신 반투명 바탕과 8px 흐림을 쓴다. 확인 대화상자 뒤는 45% 검은 막(dialog-scrim)으로 덮는다.

### Shadow Vocabulary
- **떠 있는 알림** (`box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.18)`): 토스트 전용.

### Named Rules
**The Flat Counter Rule.** 카드와 버튼에는 그림자를 쓰지 않는다. 그림자는 페이지 위 레이어(top layer)에 떠 있는 요소만 가진다.

## Shapes

모서리는 두 단계다. 컨트롤(버튼, 입력란, 메뉴 링크)은 0.5rem, 큰 면(카드, 상품 사진, 토스트)은 0.75rem이다. 칩과 배지는 알약 모양(999px)이다. 테두리는 1px이고, 오류가 난 입력란만 2px로 굵어진다.

## Components

### Buttons
결정을 받는 자리다. 지향점은 선명하고 단호함이다.
- **Shape:** 살짝 둥근 모서리 (0.5rem). 높이는 컨트롤 크기(2.75rem, 터치 3rem).
- **Primary:** 상록 잉크 면에 흰 글자, 굵기 700. 한 화면의 주 행동 하나에만 쓴다.
- **Decision:** 폭을 채우는 주 버튼(장바구니 담기, 주문하기, 결제하기)은 컨트롤보다 높은 3.25rem(`--control-large`)에 1.125rem 라벨이다.
- **Secondary:** 흰 면에 컨트롤 선 테두리, 굵기 600. 목록 검색 버튼도 보조 버튼이라, 검색 결과가 없을 때는 빈 상태의 회복 버튼이 화면의 유일한 주 버튼이다.
- **Danger:** 흰 면에 경보 빨강 글자와 테두리, 굵기 700. 주문 취소처럼 되돌릴 수 없는 행동에 쓰고, 확인 대화상자를 연다.
- **Danger solid:** 확인 대화상자의 "주문 취소하기". 경보 빨강 면에 카드 색 글자(라이트 흰 글자 6.54:1, 다크 어두운 글자 9.93:1), 굵기 700, 높이 3.25rem. hover는 글자 색을 15% 섞은 면이다. 48em 미만에서는 "돌아가기"와 함께 가로를 채워 쌓고, 확인이 아래에 온다.
- **Recovery:** 빈 상태와 오류 화면의 회복 행동 하나는 주 버튼이다. 모바일 목록의 "더 보기"는 보조 버튼이고, 불러오기에 실패한 동안에만 주 버튼 "다시 시도"가 된다.
- **Hover / Press:** hover는 한 단계 진한 면, 누르는 동안 0.97배로 줄어든다(0.1s, 동작 줄이기 설정에서는 즉시).
- **Disabled:** `disabled` 대신 `aria-disabled`를 써서 포커스를 받는다. 움푹한 면과 흐린 글자로 표시한다.

### Chips
- **Style:** 흰 면, 컨트롤 선 테두리, 알약 모양, 높이 2.25rem(터치 44px). hover는 움푹한 면이다.
- **Selected:** 영수증 잉크 면에 종이색 글자, 굵기 700. 현재 카테고리를 `aria-current`로 표시한다.

### Cards / Containers
- **Corner Style:** 0.75rem.
- **Background:** 카드 흰색. 상품 카드는 테두리 없이 사진과 글자만 있다.
- **Shadow Strategy:** 없음 (The Flat Counter Rule).
- **Border:** 요약 카드, 배송지 카드, 빈 상태에 1px 실선.

### Inputs / Fields
- **Style:** 흰 면, 1px 컨트롤 선, 0.5rem 모서리, 라벨은 위에.
- **Focus:** 3px 포커스 파랑 테두리, 2px 띄움.
- **Error:** 사용자가 건드린 뒤에만(`:user-invalid`) 2px 경보 빨강 테두리와, 원형 "!" 아이콘으로 시작하는 오류 문장을 보인다.

### Navigation
- **Style:** 글자 메뉴(0.9375rem). 현재 위치는 상록 잉크, 굵기 700, 2px 밑줄.
- **Mobile:** 360px부터 한 줄. 스크롤을 내리면 헤더가 숨고, 올리면 돌아온다. 키보드 포커스가 안에 있으면 숨지 않는다.
- **Targets:** 상점 이름, 메뉴, 정렬 링크는 `--target-size`를 지킨다. 이동 경로의 짧은 링크("홈")는 글자 자리를 그대로 두고 투명한 덧층으로 `--target-size` 폭을 받는다. 터치 화면에서는 구분자 간격을 0.75rem으로 넓혀 이웃 덧층과 겹치지 않는다.
- **Pagination:** 흰 칸에 컨트롤 선 테두리, hover는 움푹한 면. 현재 페이지는 상록 잉크 면에 굵기 700.

### Receipt Totals
영수증 은유가 끝나는 자리다. 장바구니, 주문서, 주문 상세, 결제에서 같은 모양이다.
- 항목 행은 왼쪽 이름, 오른쪽 고정폭 숫자다.
- 합계 행은 1px 실선 아래에 두고, 라벨은 1rem/700, 금액은 Amount(1.5rem/800)로 기준선을 맞춘다 (The Receipt Total Rule).

### Empty State
- 카드 흰색 면, 1px 실선, 0.75rem 모서리, 3rem 1.5rem 안쪽 여백, 가운데 정렬.
- 무엇이 비었는지 말하는 Title 크기 문장 하나와, 그 아래 회복 행동인 주 버튼 하나다.

### Product Card
목록의 신호 컴포넌트다.
- 4:5 사진(0.75rem 모서리, 움푹한 리넨 바탕), 두 줄까지의 상품명(600), 그 아래 가격(800)과 재고 배지.
- 카드 전체가 하나의 링크다. 포커스는 카드 바깥 4px에 테두리로 보인다.

### Toast
- 오른쪽 아래에 뜨는 흰 카드. 성공은 읽는 시간만큼 머물다 사라지고(최소 5초), 오류는 닫을 때까지 남는다. 마우스나 포커스가 올라 있으면 멈춘다.

### Third-party Surfaces
- 소셜 로그인 버튼(Google, Apple, 네이버)과 토스 결제위젯은 각 회사 가이드의 색과 모양을 따른다. 이 체계의 토큰으로 다시 칠하지 않는다.

## Do's and Don'ts

### Do:
- **Do** 한 화면의 주 행동 하나만 상록 잉크 면으로 칠한다.
- **Do** 금액은 굵기 800과 `tabular-nums`로 쓴다. 합계 금액은 1.5rem으로 그 카드에서 가장 크게 쓴다.
- **Do** 새 색을 쓰기 전에 `light-dark()` 쌍으로 라이트와 다크 값을 함께 정하고, 두 테마에서 AA 대비를 확인한다.
- **Do** 누를 수 있는 요소는 `--target-size`(터치 44px)와 `--control-size`를 지킨다.
- **Do** 버튼을 손볼 때는 대비가 강한 면과 굵은 글자 쪽으로 옮긴다.
- **Do** 되돌릴 수 없는 확인은 경보 빨강 면(Danger solid)으로 칠하고, 그 확인을 여는 버튼은 외곽선(Danger)으로 둔다.

### Don't:
- **Don't** 두 번째 브랜드 색이나 그라디언트를 들이지 않는다.
- **Don't** 카드와 버튼에 그림자를 넣지 않는다.
- **Don't** 포커스 테두리를 상록 잉크로 바꾸지 않는다.
- **Don't** 상품 사진이 없다고 꾸민 이미지나 가짜 후기로 빈자리를 채우지 않는다.
- **Don't** 소셜 로그인 버튼과 토스 결제위젯을 이 체계의 색으로 다시 칠하지 않는다.
