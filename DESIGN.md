---
name: 모아 상점
description: 크라프트 쇼핑백에 고무 도장을 찍는 데모 패션 편집숍의 상점 화면
colors:
  kraft-bag: "#cdae82"
  kraft-bag-night: "#1e1813"
  kraft-fold: "#c09f71"
  kraft-fold-night: "#2a221a"
  label-paper: "#ffffff"
  label-paper-night: "#4a3a28"
  label-sunken: "#f3ece0"
  label-sunken-night: "#574530"
  sumi-ink: "#1c1813"
  sumi-ink-night: "#f3ede2"
  faded-ink: "#4a3c2a"
  faded-ink-night: "#c7bba8"
  on-plate: "#ffffff"
  on-plate-night: "#1c1813"
  pencil-rule: "#d8cab2"
  pencil-rule-night: "#6b5841"
  ultramarine-stamp: "#1d3190"
  ultramarine-stamp-night: "#a9b9ff"
  stamp-wash: "#e5e9f8"
  stamp-wash-night: "#262d4a"
  stopped-red: "#7f1a12"
  stopped-red-night: "#ff9e92"
  red-wash: "#fbe9e6"
  red-wash-night: "#3d2220"
  waiting-amber: "#633400"
  waiting-amber-night: "#f3b660"
  bag-scrim: "rgb(28 24 19 / 0.55)"
typography:
  display:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "3rem"
    fontWeight: 400
    lineHeight: 1.25
  headline:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.25
  headline-small:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1.25
  title-large:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.3
  title:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.25
  title-small:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.25
  stamp:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.04em"
  stamp-large:
    fontFamily: "Black Han Sans, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.04em"
  price-hero:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
    fontFeature: "tnum"
  amount:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.3
    fontFeature: "tnum"
  decision:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.3
  lead:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.6
  body:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  price:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    lineHeight: 1.6
    fontFeature: "tnum"
  body-small:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.45
  label:
    fontFamily: "system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.6
rounded:
  cut: "0"
  stamp: "0.1875rem"
  stamp-inner: "1px"
spacing:
  stroke: "2px"
  page-inline: "clamp(1rem, 0.5rem + 2.5vw, 2rem)"
  content-max: "76rem"
  target: "24px"
  target-touch: "44px"
  control: "2.75rem"
  control-touch: "3rem"
  control-large: "3.25rem"
  header: "3.75rem"
components:
  button:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
    rounded: "{rounded.cut}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control}"
  button-hover:
    backgroundColor: "{colors.label-sunken}"
    textColor: "{colors.sumi-ink}"
  button-plate:
    backgroundColor: "{colors.sumi-ink}"
    textColor: "{colors.on-plate}"
    rounded: "{rounded.cut}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control}"
  button-decision:
    backgroundColor: "{colors.sumi-ink}"
    textColor: "{colors.on-plate}"
    typography: "{typography.decision}"
    rounded: "{rounded.cut}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control-large}"
    width: "100%"
  button-danger:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.stopped-red}"
    rounded: "{rounded.cut}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control}"
  button-danger-hover:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.stopped-red}"
  button-danger-solid:
    backgroundColor: "{colors.stopped-red}"
    textColor: "{colors.label-paper}"
    rounded: "{rounded.cut}"
    padding: "0.5rem 1.25rem"
    height: "{spacing.control-large}"
  button-disabled:
    backgroundColor: "{colors.label-sunken}"
    textColor: "{colors.faded-ink}"
  input:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
    rounded: "{rounded.cut}"
    padding: "0.5rem 0.875rem"
    height: "{spacing.control}"
  category-tag:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.cut}"
    padding: "0.25rem 0.875rem"
    height: "2.25rem"
  category-tag-hover:
    backgroundColor: "{colors.kraft-fold}"
    textColor: "{colors.sumi-ink}"
  category-tag-current:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
  stamp:
    textColor: "{colors.ultramarine-stamp}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "0.25rem 0.5rem 0.1875rem"
  stamp-large:
    textColor: "{colors.ultramarine-stamp}"
    typography: "{typography.stamp-large}"
    rounded: "{rounded.stamp}"
    padding: "0.375rem 0.75rem 0.3125rem"
  stamp-waiting:
    textColor: "{colors.waiting-amber}"
  stamp-stopped:
    textColor: "{colors.stopped-red}"
  slip:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
    rounded: "{rounded.cut}"
    padding: "0.75rem 1rem"
  label-sheet:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
    rounded: "{rounded.cut}"
    padding: "1.25rem"
  toast:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
    rounded: "{rounded.cut}"
    padding: "0.75rem 0.75rem 0.75rem 1rem"
  dialog:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.sumi-ink}"
    rounded: "{rounded.cut}"
    padding: "1.5rem"
  site-header:
    backgroundColor: "{colors.kraft-bag}"
    textColor: "{colors.sumi-ink}"
    height: "{spacing.header}"
  site-footer:
    backgroundColor: "{colors.kraft-fold}"
    textColor: "{colors.sumi-ink}"
    typography: "{typography.label}"
    padding: "1.25rem"
  product-tile:
    backgroundColor: "{colors.label-sunken}"
    rounded: "{rounded.cut}"
---

# Design System: 모아 상점

## Overview

**Creative North Star: "The Stamped Kraft Bag"**

성수동 편집숍이 건네는 크라프트 쇼핑백이다. 낮에는 갈색 크라프트(kraft-bag)가, 밤에는 같은 가게의 검은 크라프트(kraft-bag-night)가 화면 전체를 덮는다. 그 위에 일하는 면(입력칸, 요약, 쪽지, 토스트, 대화상자)이 직각으로 자른 라벨 종이로 놓인다. 낮의 라벨은 흰 종이, 밤의 라벨은 크라프트 종이다. 잉크는 둘뿐이다. 글자, 선, 결정 판은 먹(sumi-ink)이고, 서버가 정한 상태는 군청 도장(ultramarine-stamp)으로 찍힌다. 그 밖의 색은 상품 그림의 것이거나 상태(호박, 빨강)의 것이다.

장식은 없다. 질감, 일러스트, 그라디언트, 그림자 카드가 없고, 상품의 글자 타일과 도장 글자가 정체성을 모두 진다. 위계는 굵기, 반전, 선으로 만든다. 2px 먹 선이 헤더 아래, 필터 아래, 목록 위, 합계 위, 푸터 위를 가르고, 화면의 결정 하나만 반전된 먹 판이다. 제목과 도장은 Black Han Sans 한 벌로, 본문과 숫자는 기기 고딕으로 찍는다.

라이트와 다크는 같은 역할 이름을 공유하고 `light-dark()`로 값만 바뀐다. 배치, 내비게이션, 컨트롤은 웹 표준 그대로이고, 세계는 글꼴, 색, 선, 도장으로만 들어온다.

**Key Characteristics:**
- 화면 전체를 덮는 크라프트 바탕과 직각으로 자른 라벨 종이 면.
- 먹과 군청 두 잉크. 상태만 호박과 빨강을 쓴다.
- 모든 모서리는 직각(0)이고, 도장만 0.1875rem으로 살짝 무르다.
- 컨트롤은 2px 먹 외곽선의 직사각형. 화면의 결정 하나만 반전된 먹 판.
- 재고, 주문 상태, 무료 배송, 담은 수량은 기울어진 이중 테두리 도장으로 읽힌다.
- 그림자는 토스트와 확인 대화상자에만 있다.

## Colors

크라프트 두 장(낮의 갈색, 밤의 검정)에 먹과 군청 두 잉크를 찍는 팔레트다. 모든 색은 라이트와 다크 쌍으로 `globals.css`의 `--*-light`, `--*-dark` 변수에 있고, 역할 변수가 `light-dark()`로 둘 중 하나를 고른다. `light-dark()`를 모르는 브라우저는 `prefers-color-scheme: dark`에서 같은 다크 값으로 덮어쓴다.

### Primary
- **Sumi Ink** (sumi-ink / sumi-ink-night, `--ink`): 본문, 제목, 링크, 2px 외곽선과 구분선, 그리고 화면당 하나뿐인 결정 판의 면. 링크도 먹으로 찍고 밑줄(1px, hover 2px)로 구분한다. 크라프트 위 대비 8.38:1(낮), 15.08:1(밤).
- **On Plate** (on-plate / on-plate-night, `--on-ink`): 먹 판 위의 글자. 낮에는 흰색, 밤에는 먹 판이 밝아지므로 짙은 먹색이다.

### Secondary
- **Ultramarine Stamp** (ultramarine-stamp / ultramarine-stamp-night, `--stamp`): 가게 도장 "모아 상점", 확정 상태 도장(재고 있음, 결제 완료, 배송 중, 배송 완료, 무료 배송, 담은 수량), 확정 쪽지의 테두리, 포커스 테두리(`--focus`), 입력 커서, 텍스트 선택 면.
- **Stamp Wash** (stamp-wash / stamp-wash-night, `--stamp-soft`): 가게 도장에 마우스를 올렸을 때의 옅은 면. 그 밖에는 쓰지 않는다.

### Tertiary
- **Waiting Amber** (waiting-amber / waiting-amber-night, `--warning`): 기다리는 상태 도장(품절 임박, 결제 대기)의 잉크. 면으로 칠하지 않는다.
- **Stopped Red** (stopped-red / stopped-red-night, `--danger`): 멈춘 상태 도장(품절, 주문 취소), 오류 쪽지와 잘못된 입력칸의 테두리, 오류 문장, 필수 표시, 위험 버튼의 선과 글자, 되돌릴 수 없는 확인 판의 면.
- **Red Wash** (red-wash / red-wash-night, `--danger-soft`): 위험 외곽선 버튼의 hover 면.

### Neutral
- **Kraft Bag** (kraft-bag / kraft-bag-night, `--kraft`): 페이지 바탕과 헤더 면. 브라우저 `theme-color`도 이 두 값이다.
- **Kraft Fold** (kraft-fold / kraft-fold-night, `--kraft-deep`): 백의 접힌 아랫단. 푸터 면, 크라프트 위에 놓인 외곽선 컨트롤(카테고리 태그, 페이지 번호, 메뉴 링크)의 hover 면, 스크롤바 홈.
- **Label Paper** (label-paper / label-paper-night, `--paper`): 라벨 종이. 입력칸, 요약, 주문 카드, 폼 시트, 쪽지, 토스트, 대화상자, 기본 버튼, 현재 상태 표시의 면.
- **Label Sunken** (label-sunken / label-sunken-night, `--paper-sunken`): 라벨 위 버튼의 hover 면, 쓸 수 없는 컨트롤의 바랜 면, 상품 그림이 오기 전의 바탕.
- **Faded Ink** (faded-ink / faded-ink-night, `--ink-muted`): 보조 글자(상품 수, 요약 항목 이름, 힌트, 주문 날짜, 선택 안 된 정렬 링크, 이동 경로), 쓸 수 없는 컨트롤의 글자, 자리 표시 글자. 크라프트 위 5.06:1(낮), 라벨 위 5.76:1(밤).
- **Pencil Rule** (pencil-rule / pencil-rule-night, `--rule`): 장식 없는 가는 선. 수량 단추 사이의 1px 칸막이, 쓸 수 없는 버튼의 테두리, 조용한 쪽지의 테두리. 정보를 가르는 선은 이것이 아니라 2px 먹이다.
- **Bag Scrim** (bag-scrim, `--scrim`): 확인 대화상자 뒤를 덮는 먹색 55% 막.

### Named Rules
**The Two Inks Rule.** 글자와 판은 먹, 도장은 군청이다. 호박과 빨강은 상태를 말할 때만 쓰고, 새 장식 색이나 그라디언트는 들이지 않는다.

**The Paired Ink Rule.** 새 색은 `--name-light`와 `--name-dark` 쌍으로 정의하고 `light-dark()`로 묶는다. 두 테마에서 글자는 4.5:1, 선과 도장 테두리는 3:1을 넘겨야 한다.

**The Daylight Picture Rule.** 상품 그림은 어느 테마에서나 옅은 파스텔이다. 그림 위에 찍는 도장은 다크 테마에서도 낮의 잉크(`--stamp-light`, `--warning-light`, `--danger-light`)와 흰 라벨 90% 바탕을 쓴다.

## Typography

**Display Font:** Black Han Sans (next/font로 자체 호스팅, `--font-display-face`; Apple SD Gothic Neo, Malgun Gothic 대체)
**Body Font:** 기기 고딕 (system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic)

**Character:** 고무 도장처럼 두껍고 네모난 한 벌짜리 제목 글꼴과, 가격표를 읽듯 담백한 기기 고딕의 짝이다. Black Han Sans는 굵기가 400 하나뿐이라 제목 위계는 크기로만 만들고, 가짜 굵게를 쓰지 않는다. 고딕 쪽은 600, 700, 800 세 굵기가 위계를 진다.

### Hierarchy
- **Display** (Black Han Sans 400, 3rem, 1.25): 없는 페이지, 오류, 결제 성공과 실패 화면의 큰 도장 제목. 48em 미만에서는 2.25rem.
- **Headline** (Black Han Sans 400, 2.25rem, 1.25): 48em 이상 페이지 제목(h1). "전체 상품", "장바구니", "주문 2026…".
- **Headline Small** (Black Han Sans 400, 1.75rem, 1.25): 48em 미만 페이지 제목(h1), 48em 이상 빈 상태 문장.
- **Title Large** (Black Han Sans 400, 1.5rem, 1.3): 취소 확인 대화상자 제목, 48em 미만 빈 상태 문장.
- **Title** (Black Han Sans 400, 1.25rem, 1.25): 섹션 제목(h2), 폼 묶음 제목(legend), 48em 이상 가게 도장 "모아 상점".
- **Title Small** (Black Han Sans 400, 1.125rem, 1.25): 작은 섹션 제목(h3).
- **Stamp** (Black Han Sans 400, 0.9375rem, 자간 0.04em): 상태 도장과 문장 속 수량 도장. 큰 도장(주문 상세의 주문 상태, 카드의 품절)은 Stamp Large 1.125rem. 가게 도장은 48em 미만 1rem(자간 0.03em), 이상 1.25rem(자간 0.06em).
- **Price Hero** (고딕 800, 1.75rem, 1.2, `tabular-nums`): 상품 상세 가격.
- **Amount** (고딕 800, 1.5rem, `tabular-nums`): 요약의 합계 금액. 그 라벨에서 가장 큰 글자다.
- **Decision** (고딕 800, 1.125rem): 결정 판의 글자. 주문 카드 합계(1.125rem/800)도 이 크기다.
- **Lead** (고딕 600, 1.125rem): 상태 화면에서 무슨 일이 있었는지 말하는 문장.
- **Body** (고딕 400, 1rem, 1.6): 본문. 상품 설명은 60ch까지. 장바구니 상품명(700), 주문 카드 제목(700), 14rem 이상 상품 카드 이름은 이 크기다. 입력과 버튼 글자는 `max(1rem, 1em)`으로 1rem 아래로 내려가지 않는다.
- **Price** (고딕 800, 1rem, `tabular-nums`): 목록 가격, 장바구니 줄 합계, 요약 항목 금액(700).
- **Body Small** (고딕 600, 0.9375rem): 메뉴 링크, 정렬 링크, 카테고리 태그(700), 좁은 상품 카드 이름, 단가, 오류 문장(700), 보조 문장.
- **Label** (고딕 600, 0.875rem): 힌트, 주문 날짜, 이동 경로, 푸터, 한도 안내, 필수 표시 안내.

### Named Rules
**The One Cut Rule.** Black Han Sans는 400 한 굵기다. `font-weight`를 올려 가짜 굵게를 만들지 않는다. 제목의 위계는 크기로, 본문의 위계는 고딕 굵기(600, 700, 800)로 만든다.

**The Figures In Gothic Rule.** 금액, 수량, 주문 번호 안의 숫자는 고딕 800과 `tabular-nums`로 찍는다. 도장 글꼴로 금액을 쓰지 않는다. 도장 글꼴은 상태 낱말과 제목의 것이다.

## Layout

한 열의 상점이다. 본문은 최대 76rem 폭으로 가운데에 놓이고 좌우 여백은 `clamp(1rem, 0.5rem + 2.5vw, 2rem)`다. 본문 위아래 여백은 1.5rem과 4.5rem이다. 헤더는 높이 3.75rem으로 위에 붙어 있고, 아래로 스크롤하면 숨었다가 위로 스크롤하면 돌아온다(0.2s). 키보드 포커스가 헤더 안에 있으면 숨지 않는다.

- **Breakpoints:** 48em에서 휴대폰 배치가 PC 배치로 바뀐다(제목 크기, 상품 격자, 상품 상세 두 열, 대화상자 버튼 가로 정렬, 폼 시트 여백 1.75rem, 메뉴 간격). 목록도 48em 미만은 무한 스크롤, 이상은 페이지 번호 링크다. 60em에서 장바구니, 주문서, 주문 상세가 본문과 23rem 요약 라벨의 두 열(간격 3rem)로 갈라지고, 장바구니 요약과 주문서의 금액·결정 열은 헤더 아래 1.5rem에 붙는다. 상품 상세의 정보 열은 붙지 않는다. 붙은 열 안에서는 Chromium이 도장 서체 제목 위에 픽셀 한 줄을 남기기 때문이다. 결제 화면은 20rem 주문 요약과 위젯의 두 열이다.
- **Container queries:** 상품 카드는 14rem부터 이름을 1rem으로, 장바구니 줄은 36rem부터 그림 6rem과 오른쪽 합계 열로, 주문 카드는 40rem부터 오른쪽 금액 열로 바뀐다.
- **Product grid:** 48em 미만 `minmax(min(100%, 9.5rem), 1fr)` 자동 열, 간격 1.75rem 0.75rem. 이상 `minmax(12.5rem, 1fr)`, 간격 2.25rem 1.25rem(1280px에서 다섯 열).
- **Touch:** 누를 수 있는 것은 `--target-size`(24px, 터치 44px)와 `--control-size`(2.75rem, 터치 3rem)를 지킨다. 결정 판은 `--control-large`(3.25rem)다. 320px에서 가로로 넘치지 않는다.
- **Rhythm:** 간격은 0.25rem 단위로 0.5, 0.75, 1, 1.25, 1.5, 2rem을 쓴다. 정보 덩어리는 여백이 아니라 2px 먹 선으로 가른다.

## Elevation & Depth

평평하다. 크라프트 바탕과 라벨 종이의 명도 차, 그리고 2px 먹 선이 깊이를 대신한다. 상품 그림, 카드, 버튼, 요약에는 그림자가 없다. 그림자는 페이지 위로 들어 올린 두 층에만 있다.

### Shadow Vocabulary
- **Lift** (`box-shadow: 0 0.75rem 1.75rem -0.5rem rgb(28 24 19 / 0.45)`, `--shadow-lift`): 토스트와 취소 확인 대화상자. 백 위로 들어 올린 라벨이다.
- **Scrim** (`--scrim`): 대화상자 뒤의 먹색 막.

### Named Rules
**The Only Two Lift Rule.** `--shadow-lift`는 토스트와 확인 대화상자의 것이다. 카드, 요약, 버튼, 상품 그림은 그림자 없이 바탕에 붙어 있다.

## Shapes

모든 면과 컨트롤은 직각으로 자른다(`--radius: 0`). 둥근 모서리는 고무 도장에만 있다. 도장의 바깥 테두리는 0.1875rem(`--radius-stamp`), 안쪽 선은 1px(`--radius-stamp-inner`)이다. 선 두께는 `--stroke` 2px 하나다. 외곽선, 구분선, 도장 바깥 테두리가 모두 2px이고, 도장과 현재 상태 표시의 안쪽 선만 1px이다. 포커스 테두리는 3px 군청에 2px 띄움이다.

기울기는 도장만 가진다. 상태 도장 −3°, 가게 도장과 문장 속 수량 도장 −2°. 상품 그림은 제 칸을 직각으로 끝까지 채운다(목록과 장바구니 4:5, 휴대폰 상품 상세 1:1, PC 상품 상세 4:5).

원은 진행 표시(스피너, 링크 대기 표시)의 `50%`뿐이다.

### Named Rules
**The Current-State Double Rule.** 지금 고른 것(현재 카테고리, 현재 페이지 번호)은 라벨 종이 면에, 2px 먹 테두리 안쪽 0.1875rem에 1px 선을 하나 더 두른 도장 자국이다. 먹 판으로 반전하지 않는다. 먹 판은 결정의 것이다. 강제 색상 모드에서는 테두리를 4px로 굵힌다. 현재 메뉴와 현재 정렬은 굵기 800과 3px 밑줄이다.

## Components

### Buttons
2px 먹 외곽선으로 자른 직사각형이다.
- **Shape:** 직각(0), 2px 테두리, 최소 높이 `--control-size`, 안쪽 여백 0.5rem 1.25rem, 굵기 700.
- **Default:** 라벨 종이 면, 먹 글자. hover는 움푹한 라벨 면.
- **Plate:** 먹 면, On Plate 글자, 굵기 800. hover는 먹에 크라프트 16%를 섞은 면. 화면의 결정 하나(담기, 주문하기, 결제하기, 결제 승인 다시 요청, 빈 상태의 회복 행동, 폼 제출, 목록 "다시 시도")에만 쓴다.
- **Decision:** 블록 폭 Plate는 `--control-large` 높이, 1.125rem 글자다. 담기, 주문하기, 결제하기, 폼 제출처럼 그 라벨의 마지막 행동이다.
- **Danger:** 라벨 종이 면에 빨간 테두리와 글자. hover는 Red Wash. 취소처럼 확인을 여는 버튼이다.
- **Danger solid:** 빨간 면에 라벨 종이 글자, 굵기 800. 되돌릴 수 없는 확인 버튼(대화상자 안의 "주문 취소")에만 쓴다.
- **Press:** 누르는 동안 0.97배(0.1s ease-out, 동작 줄이기 설정에서는 바로).
- **Disabled:** `aria-disabled`로 포커스를 남긴다. 연필 선 테두리, 움푹한 라벨 면, 흐린 먹 글자, `not-allowed` 커서.

### Stamps
신호 컴포넌트다. 서버가 정한 상태를 찍는다.
- **Shape:** Black Han Sans 0.9375rem, 자간 0.04em, 2px 테두리 0.1875rem 모서리, 안쪽 0.125rem에 1px 선(1px 모서리), −3° 기울기. 큰 도장은 1.125rem.
- **Tones:** Confirmed 군청(재고 있음, 결제 완료, 배송 중, 배송 완료, 무료 배송), Waiting 호박(품절 임박, 결제 대기), Stopped 빨강(품절, 주문 취소). 색만으로 말하지 않고 항상 낱말을 찍는다.
- **On picture:** 상품 카드 그림의 왼쪽 아래 모서리에 찍는다. 품절 임박과 품절만 찍고 재고 있음은 생략한다. 낮의 잉크와 흰 라벨 90% 바탕(The Daylight Picture Rule). 품절 그림은 흑백으로 바랜다.
- **Inline:** 문장 속 수량("N개")은 테두리 하나짜리 −2° 도장으로 줄에 박힌다.
- **Landed:** 쇼핑객의 행동이 만든 도장(담은 수량, 결제 뒤 주문 상태)은 180ms 동안 1.12배에서 1배로 눌려 찍힌다(`cubic-bezier(0.16, 1, 0.3, 1)`). 동작 줄이기 설정에서는 바로 나타난다.
- **Forced colors:** 테두리, 바탕, 글자를 CanvasText와 Canvas로 바꾼다.

### Chips
카테고리 태그다.
- **Style:** 크라프트 위 2px 먹 외곽선의 직사각형, 높이 2.25rem(터치 44px), 0.9375rem/700. hover는 Kraft Fold 면.
- **Current:** The Current-State Double Rule. 라벨 종이 면, 굵기 800, 안쪽 1px 선.

### Cards / Containers
- **Corner Style:** 직각(0).
- **Background:** 라벨 종이. 요약 라벨(1.25rem), 주문 카드(1rem 1.25rem), 폼 시트(1.25rem, 48em 이상 1.75rem), 대화상자 몸(1.5rem).
- **Shadow Strategy:** 없음 (The Only Two Lift Rule).
- **Border:** 라벨 면은 크라프트와의 명도 차로 선다. `--paper-edge`의 1px 테두리는 두 테마 모두 투명이다. 주문 카드는 hover에 안쪽 2px 먹 외곽선, 포커스에 3px 군청 테두리.
- **Product card:** 테두리 없는 4:5 글자 타일과 그 아래 두 줄까지의 이름(600), 가격(800). 카드 전체가 한 링크이고, hover에 그림 안쪽 2px 먹 외곽선과 이름 밑줄, 포커스에 카드 바깥 4px의 3px 군청 테두리.
- **Totals:** 항목은 왼쪽 흐린 먹 이름(600), 오른쪽 굵은 숫자(700, `tabular-nums`). 합계 행은 2px 먹 선 아래, 라벨 800과 Amount 금액을 기준선에 맞춘다. 무료 배송은 "무료" 도장이다.

### Inputs / Fields
- **Style:** 라벨 종이 면, 2px 먹 테두리, 직각, 높이 `--control-size`, 여백 0.5rem 0.875rem. 라벨(700)은 위에, 힌트(0.875rem 흐린 먹)는 아래에.
- **Focus:** 3px 군청 테두리, 2px 띄움. 커서도 군청이다.
- **Error:** 사용자가 건드린 뒤에만(`:user-invalid`, `aria-invalid`) 빨간 테두리와, 그린 경고 아이콘으로 시작하는 빨간 오류 문장(0.9375rem/700)을 보인다.
- **Password reveal:** 입력칸 옆 외곽선 단추. 눌린 상태(`aria-pressed`)는 먹 면이다.
- **Quantity stepper:** 2px 먹 테두리 라벨 안에 −, 수량(800), + 칸. 칸 사이는 1px 연필 선이다.

### Navigation
- **Header:** 크라프트 면, 아래 2px 먹 선. 왼쪽에 −2° 기운 군청 이중 테두리 가게 도장(hover Stamp Wash 면), 오른쪽에 메뉴 링크(0.9375rem/600, hover Kraft Fold 면). 360px부터 한 줄이다.
- **Current page:** 굵기 800, 3px 밑줄, 0.45em 띄움.
- **Sort links:** 흐린 먹 0.9375rem/600. 현재는 먹, 800, 3px 밑줄.
- **Pagination:** 최소 2.75rem 정사각 외곽선 칸, 700, `tabular-nums`. hover Kraft Fold. 현재 페이지는 The Current-State Double Rule.
- **Breadcrumbs:** 0.875rem 흐린 먹(600), 현재 위치는 먹 800. 짧은 링크도 투명 덧층으로 `--target-size` 폭을 받는다.
- **Footer:** 백의 접힌 아랫단. 위 2px 먹 선, Kraft Fold 면, 가운데 정렬 0.875rem/600 데모 고지.

### Slips
상태를 말하는 라벨 쪽지다(폼 오류, 서버 오류, 목록 불러오기 실패, 확정 안내).
- **Shape:** 라벨 종이 면, 사방 2px 테두리, 직각, 여백 0.75rem 1rem, 앞에 1.25rem 그린 표시.
- **Tones:** 기본 먹, Error 빨강(표시도 빨강), Confirmed 군청, Quiet 연필 선.

### Toast
- 오른쪽 아래, 최대 28rem의 라벨 종이 쪽지. 2px 먹 테두리와 Lift 그림자. 메시지 700, 행동 링크 800, 외곽선 닫기 단추.
- 0.2s로 올라오며 나타나고 사라진다. 동작 줄이기 설정에서는 위치 이동 없이 흐려지기만 한다. 떠 있는 동안 페이지 아래 스크롤 여백을 늘려 포커스가 가려지지 않게 한다.

### Dialog
- 취소 확인 대화상자. 최대 26rem 라벨 종이, 2px 먹 테두리, Lift 그림자, Scrim 막. 제목은 Title Large. 48em 미만은 버튼을 세로로, 이상은 오른쪽 정렬 가로로 둔다. 확인은 Danger solid, `--control-large` 높이.

### Icons
- 24단위 격자에 2.25 두께, 사각 끝의 그린 SVG 몇 개(빼기, 더하기, 경고)다. `currentColor`로 잉크를 따르고 기본은 장식(`aria-hidden`)이다. 글자 기호나 아이콘 글꼴을 쓰지 않는다.

### Third-party Surfaces
- Google, Apple, 네이버 로그인 버튼과 토스 결제위젯은 각 회사 가이드의 색, 모서리, 글자 크기를 따른다(Google 흰색과 #131314, Apple 검정과 흰색, 네이버 #03a94d와 0.5rem 모서리, 1.1875rem 글자). 이 체계의 토큰으로 다시 칠하지 않고, 이 체계의 규칙으로 삼지도 않는다. 위젯을 담는 칸만 라벨 종이 직각이다.

## Do's and Don'ts

### Do:
- **Do** 한 화면에서 결정 하나만 먹 판(Plate)으로 칠한다. 나머지는 외곽선이다.
- **Do** 서버가 정한 상태는 낱말을 찍은 도장으로 보인다. 확정 군청, 기다림 호박, 멈춤 빨강.
- **Do** 지금 고른 것은 라벨 종이 면에 안쪽 1px 선을 더한 이중 테두리로 표시한다.
- **Do** 정보 덩어리는 2px 먹 선(`--stroke`)으로 가른다.
- **Do** 상태 쪽지는 사방 테두리와 앞의 그린 표시로 종류를 말한다.
- **Do** 새 색은 라이트와 다크 쌍으로 정하고 `light-dark()`로 묶는다.
- **Do** 누를 수 있는 것은 `--target-size`(터치 44px)와 `--control-size`를 지킨다.
- **Do** 도장이 찍히는 동작은 쇼핑객의 행동이 상태를 바꿨을 때만, 180ms로, 동작 줄이기 설정에서는 없이 쓴다.

### Don't:
- **Don't** 모서리를 둥글리지 않는다. 0.1875rem은 도장의 것이다.
- **Don't** 카드, 요약, 버튼, 상품 그림에 그림자를 넣지 않는다. Lift는 토스트와 확인 대화상자의 것이다.
- **Don't** 쪽지를 한쪽 굵은 막대로 표시하지 않는다. 사방 테두리를 두른다.
- **Don't** 현재 상태를 먹 판으로 반전하지 않는다.
- **Don't** 두 잉크 밖의 장식 색, 그라디언트, 질감, 일러스트를 들이지 않는다.
- **Don't** Black Han Sans에 굵기를 더하거나 금액을 도장 글꼴로 쓰지 않는다.
- **Don't** 상품 그림 위에 상태 도장 말고 다른 것을 얹지 않는다.
- **Don't** 상품 사진이 없다고 꾸민 이미지나 가짜 후기로 빈자리를 채우지 않는다.
- **Don't** 글자 기호나 아이콘 글꼴로 아이콘을 대신하지 않는다.
- **Don't** 소셜 로그인 버튼과 토스 결제위젯을 이 체계의 색과 모서리로 다시 칠하지 않는다.
