---
name: 첫마디
description: 국내 편집숍처럼 정보가 먼저 읽히는 데모 패션 상점 화면. 강조는 할인율 빨강과 시그니처 아이보리 둘이고, 되돌릴 수 없는 행동의 버튼만 짙은 진홍이다
colors:
  page: "#ffffff"
  page-night: "#111111"
  paper: "#ffffff"
  paper-night: "#1a1a1a"
  photo-ground: "#f4f4f4"
  photo-ground-night: "#1e1e1e"
  ink: "#111111"
  ink-night: "#f2f2f2"
  muted: "#6b6b6b"
  muted-night: "#a3a3a3"
  hairline: "#e5e5e5"
  hairline-night: "#333333"
  control-line: "#8e8e8e"
  control-line-night: "#767676"
  sale-red: "#d6122a"
  sale-red-night: "#ff7a85"
  brand-ivory: "#7c6b4b"
  brand-ivory-night: "#e8dcc0"
  danger-rose: "#a32a39"
  danger-rose-night: "#c13848"
  scrim: "rgb(17 17 17 / 0.45)"
typography:
  page-title:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  page-title-small:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  product-title:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.35
  product-title-small:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  amount:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.35
    fontFeature: "tnum"
  wordmark:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  banner-headline:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  section-title:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.35
  control:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  card-title:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  meta:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  cut: "0"
  soft: "2px"
  pill: "50%"
spacing:
  hairline: "1px"
  page-inline: "clamp(16px, 8px + 2.5vw, 32px)"
  page-width: "1280px"
  summary: "352px"
  target: "24px"
  target-touch: "44px"
  control: "44px"
  control-large: "48px"
  control-compact: "40px"
  header: "7.5rem"
  header-desktop: "6.5rem"
  grid-column-gap: "12px"
  grid-row-gap: "32px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.soft}"
    padding: "8px 20px"
    height: "{spacing.control}"
  button-hover:
    backgroundColor: "{colors.photo-ground}"
    textColor: "{colors.ink}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.control}"
    rounded: "{rounded.soft}"
    padding: "8px 20px"
    height: "{spacing.control-large}"
    width: "100%"
  button-disabled:
    backgroundColor: "{colors.photo-ground}"
    textColor: "{colors.muted}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.soft}"
    padding: "8px 12px"
    height: "{spacing.control}"
  product-card:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.cut}"
  photo-frame:
    backgroundColor: "{colors.photo-ground}"
    rounded: "{rounded.cut}"
  price:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  price-rate:
    textColor: "{colors.sale-red}"
    typography: "{typography.body}"
  status-chip:
    backgroundColor: "{colors.photo-ground}"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.soft}"
    padding: "3px 8px"
  notice:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.soft}"
    padding: "12px 14px"
  summary-box:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.soft}"
    padding: "18px"
  form-sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.soft}"
    padding: "18px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.soft}"
    padding: "12px 12px 12px 16px"
  dialog:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.soft}"
    padding: "20px"
  site-header:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    height: "{spacing.header}"
  wordmark:
    textColor: "{colors.brand-ivory}"
    typography: "{typography.wordmark}"
  site-footer:
    backgroundColor: "{colors.page}"
    textColor: "{colors.muted}"
    typography: "{typography.meta}"
    padding: "20px"
  category-link:
    textColor: "{colors.muted}"
    typography: "{typography.body}"
  category-link-current:
    textColor: "{colors.brand-ivory}"
  pagination-current:
    backgroundColor: "{colors.brand-ivory}"
    textColor: "{colors.paper}"
    rounded: "{rounded.soft}"
  banner-eyebrow:
    textColor: "{colors.brand-ivory}"
    typography: "{typography.meta}"
  button-danger:
    backgroundColor: "{colors.danger-rose}"
    textColor: "{colors.paper}"
    rounded: "{rounded.soft}"
---

# Design System: 첫마디

## Overview

**Creative North Star: "The Korean Concept Store Page"**

29CM와 W컨셉처럼 정보가 먼저 읽히는 국내 편집숍 화면이다. 바탕은 흰색(page)이고 글자는 거의 검정(ink)이다. 색은 상품 사진에서 나오고, 체계가 쓰는 강조색은 둘뿐이다. 할인율의 빨강(sale-red)과 상점의 시그니처 아이보리(brand-ivory)이고, 둘은 같은 요소에 붙지 않는다. 상품 사진은 4:5 칸에 옅은 회색 바탕(photo-ground)으로 앉고, 테두리도 그림자도 둥근 모서리도 없다.

위계는 크기와 굵기, 그리고 1px 선으로만 만든다. 글자는 작고 단정하다. 브랜드 12px 굵게, 상품명 13px 두 줄 말줄임, 가격 14px 굵게, 본문 14px, 페이지 제목 18~22px 굵게이고 모두 rem이라 OS 글자 크기 설정을 따른다. 면을 가르는 것은 1px hairline이고, 화면에서 칠해진 판은 결정 버튼 하나뿐이다.

라이트와 다크는 같은 역할 이름을 공유하고 `light-dark()`로 값만 바뀐다. 배치, 내비게이션, 컨트롤은 웹 표준 그대로다.

**Key Characteristics:**
- 흰 바탕과 거의 검정 글자. 색은 상품 사진에서 나오고, 체계의 강조색은 할인율 빨강과 시그니처 아이보리 둘이다.
- 시그니처 아이보리는 워드마크, 고른 카테고리 탭, 고른 정렬, 현재 페이지 번호, 홈 배너의 눈썹 글자에만 쓴다. 한 화면에 다섯 군데를 넘기지 않는다.
- 상품 사진 칸은 4:5, 옅은 회색 바탕, 테두리·그림자·둥근 모서리 없음.
- 면을 가르는 것은 1px 선이고, 칠해진 판은 화면의 결정 버튼(검정)과 현재 페이지 번호(아이보리)뿐이다.
- 상품 카드는 사진 / 브랜드 / 상품명 / [할인율 + 판매가] / 정가 취소선 순서다. 배지는 없다.
- PC 목록 4열(1280px), 모바일 2열. 열 간격 12px, 행 간격 32px.
- 모바일 상품 상세는 화면 아래 고정 구매 바 하나로 끝난다.
- 그림자는 대화상자(취소 확인, 로그인 창)에만 있다.

## Colors

흰 종이에 검은 글자, 그리고 할인율의 빨강과 상점의 아이보리다. 모든 색은 라이트와 다크 쌍으로 `src/app/globals.css`의 `--*-light`, `--*-dark` 변수에 있고, 역할 변수가 `light-dark()`로 둘 중 하나를 고른다. `light-dark()`를 모르는 브라우저는 `prefers-color-scheme: dark`에서 같은 다크 값으로 덮어쓴다.

### Primary
- **Ink** (ink / ink-night, `--fg`): 본문, 제목, 링크, 결정 버튼의 면, 포커스 링, 토스트의 면. 바탕 대비 18.88:1(낮), 16.87:1(밤).
- **Paper** (paper / paper-night, `--surface`, `--on-fg`): 요약 상자, 폼 시트, 쪽지, 입력칸의 면, 그리고 칠해진 판 위의 글자색. 낮에는 흰색이라 바탕과 같고 1px 선으로만 구분되며, 밤에는 바탕(#111)보다 한 단계 밝은 #1a1a1a다.

### Secondary
- **Sale Red** (sale-red / sale-red-night, `--accent`): 할인율, 오류 문장과 잘못된 입력칸의 테두리, 오류 아이콘, 필수 별표. 흰 바탕 5.28:1(낮), 어두운 바탕 7.53:1(밤).
- **Brand Ivory** (brand-ivory / brand-ivory-night, `--brand`): 상점의 시그니처다. 따뜻한 아이보리를 쓴다. 고른 카테고리 탭의 글자와 2px 밑선, 고른 정렬 링크의 글자와 2px 밑줄, 현재 페이지 번호의 면, 홈 배너의 눈썹 글자. 아이보리는 흰 바탕에서 글자로 읽히지 않으므로 낮에는 아이보리의 그늘색인 따뜻한 모래색(#7c6b4b)으로 내려 흰 바탕 5.17:1, 사진 칸 위 4.7:1이다. 밤에는 아이보리(#e8dcc0) 그대로 바탕 13.87:1, 요약 면 위 12.79:1이다. 현재 페이지 번호는 이 면 위에 글자를 얹고 낮 5.17:1(흰 글자), 밤 13.87:1(잉크 글자)이다.
- **Danger Rose** (danger-rose / danger-rose-night, `--danger`): 되돌릴 수 없는 행동의 버튼 두 개에만 칠하는 면이다. 주문 상세의 "주문 취소"와 확인 대화상자의 "주문 취소하기"다. 할인율 빨강보다 짙고 덜 뜨거운 진홍이라 경보가 아니라 "한 번 더 생각하라"로 읽힌다. 두 테마 모두 흰 글자(`--on-danger`)를 얹고, 낮 7.12:1, 밤 5.35:1이다. 마우스를 올리면 검정 쪽으로 12% 섞여 대비가 더 오른다. 밤에는 면이 다크 표면에서 3.25:1로 떨어져 보인다. 이 두 버튼 밖에서는 면으로 쓰지 않는다. 글자로 쓸 때는 따로 쌍을 둔 `--danger-text`(낮 #a32a39, 밤 #ff8f99)를 `--danger-soft`(낮 #f6eaeb, 밤 #381a1d) 위에 얹고, "주문 취소" 상태 칩 하나에만 쓴다. 대비는 낮 6.07:1, 밤 7.23:1이다.

### Neutral
- **Page** (page / page-night, `--bg`): 페이지와 헤더, 푸터, 모바일 구매 바의 바탕. 브라우저 `theme-color`도 이 두 값이다.
- **Photo Ground** (photo-ground / photo-ground-night, `--sunken`): 상품 사진이 앉는 칸, 주문 상태 칩의 바탕, 버튼 hover 면, 쓸 수 없는 컨트롤의 면.
- **Muted Ink** (muted / muted-night, `--fg-muted`): 보조 글자(총 N개, 정렬 링크, 카테고리 링크, 요약 항목 이름, 정가, 품절 임박, 날짜, 이동 경로, 푸터, 상세 안내). 흰 바탕 5.33:1, 사진 칸 위 4.85:1(낮), 바탕 7.49:1, 사진 칸 위 6.61:1(밤).
- **Hairline** (hairline / hairline-night, `--line`): 정보를 가르는 1px 선. 헤더 아래, 목록 도구줄 아래, 장바구니·주문 줄 사이, 합계 위, 푸터 위, 요약 상자와 쪽지의 테두리.
- **Control Line** (control-line / control-line-night, `--line-strong`): 입력칸, select, 보조 버튼의 경계. 브라우저 기본 모양(Safari의 둥근 검색칸과 광택 select)은 지우고 모두 같은 각진 1px 상자로 그린다. select는 `appearance: none`에 글자색으로 그린 그라디언트 화살표를 달고, 열면 OS 기본 목록(iOS 휠)이 그대로 뜬다. 라벨 없이도 컨트롤이 보여야 하므로(WCAG 1.4.11) 흰 바탕 3.28:1, 어두운 바탕 4.16:1을 맞췄다.
- **Scrim** (scrim, `--scrim`): 대화상자(취소 확인, 로그인 창) 뒤를 덮는 45% 막. 막 위의 스크롤은 뒤 페이지로 넘어가지 않는다(`::backdrop`에 `overflow: hidden`과 `overscroll-behavior: contain`).

### Named Rules
**The Two Accents Rule.** 주문 상태 칩의 다섯 색은 낱말 옆에 붙는 상태 표시라 이 규칙의 강조색으로 세지 않는다. 체계가 칠하는 색은 할인율의 빨강과 상점의 아이보리 둘이다. 빨강은 할인율, 오류 표시, 필수 별표가 쓰고, 아이보리는 상점이 제 이름을 말하는 곳과 "지금 고른 것"을 말하는 곳이 쓴다. 그 밖의 모든 상태는 낱말과 회색조로 말한다. 세 번째 강조색이나 그라디언트는 들이지 않는다. 되돌릴 수 없는 행동의 버튼 두 개(여는 버튼과 확인 버튼)만 예외로 danger-rose를 쓴다. 이것은 강조색이 아니라 버튼의 종류라서 다른 곳(문장, 배지, 칸 테두리)에 번지지 않는다.

**The Signature Ivory Rule.** 아이보리를 쓰는 곳은 다섯 뿐이다. 워드마크, 고른 카테고리 탭, 고른 정렬 링크, 현재 페이지 번호, 홈 배너의 눈썹 글자. 한 화면에 다섯 군데를 넘기지 않는다. 결정 버튼(장바구니 담기, 주문하기, 결제하기)은 검정으로 남는다. 아이보리와 빨강은 같은 요소에 붙지 않는다(할인율 옆 가격, 배너 눈썹 옆 할인 문구 모두 금지). 아이보리를 글자로 쓰면 4.5:1, 선이나 면으로 쓰면 3:1을 라이트와 다크 둘 다에서 넘겨야 한다.

**The Paired Token Rule.** 새 색은 `--name-light`와 `--name-dark` 쌍으로 정의하고 `light-dark()`로 묶는다. 두 테마에서 글자는 4.5:1, 컨트롤 경계는 3:1을 넘겨야 한다.

**The Photo Carries the Color Rule.** 사진 칸은 어느 테마에서나 옅은 단색 바탕이고, 사진 위에 얹는 것은 품절 덮개뿐이다. 사진 위에 배지, 리본, 그라디언트를 얹지 않는다. 홈 배너도 마찬가지라 헤드라인은 사진 위가 아니라 사진 위쪽에 따로 선다.

## Typography

**Font:** Pretendard Variable (SIL OFL 1.1). npm 패키지 `pretendard`의 variable dynamic-subset CSS를 루트 layout에서 import해 자체 호스팅한다. 유니코드 범위별 조각만 받으므로 글꼴 CDN으로 나가는 요청이 없다. 대체 글꼴은 system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR이고, `body`의 `font-size-adjust: from-font`가 대체 글꼴의 x-높이를 Pretendard에 맞춰 교체 때 줄이 밀리지 않게 한다.

**Character:** 한 벌로 끝낸다. 제목도 가격도 상품명도 같은 글꼴이고, 위계는 크기(`--text-*` 램프)와 굵기(400, 500, 600, 700)로만 만든다. 금액과 수량은 `tabular-nums`로 자리를 맞춘다.

### Hierarchy
- **Page Title** (700, 1.375rem, 자간 −0.01em): 48em 이상 페이지 제목(h1). 48em 미만은 1.25rem. "전체 상품", "장바구니", "주문 2026…", "페이지를 찾을 수 없습니다".
- **Product Title** (600, 1.25rem): 48em 이상 상품 상세 제목(h1). 48em 미만은 1.125rem.
- **Amount** (700, 1.25rem, `tabular-nums`): 요약의 합계, 상품 상세의 판매가. 상세의 가격은 48em부터 1.375rem이다.
- **Wordmark** (700, 1.5rem, 자간 −0.02em, 워드마크 전용, 분홍빛이 살짝 도는 옅은 아이보리 `--wordmark`: 낮 #a5887a 흰 바탕 3.28:1, 밤 #f6e8e0 15.77:1. 큰 글자라 3:1이 기준이다): 헤더의 "첫마디". 고운바탕 Bold(SIL OFL 1.1)로 쓴 한글 텍스트 워드마크이고 이미지 로고는 없다. 글꼴 파일은 Google Fonts API의 `text=첫마디`로 세 음절만 잘라 낸 2.9KB짜리이고(`src/assets/fonts/`, 라이선스 동봉), `next/font/local`로 미리 받는다. 나머지 화면은 모두 Pretendard다. 48em 미만은 1.25rem(자간 −0.01em). 접근 가능한 이름은 숨긴 "홈"이 붙은 "첫마디 홈"이다. 캐치프레이즈 "기분 좋은 하루, 준비해둘게요."는 `src/lib/brand.ts`의 `MOTTO` 하나에서 메타 설명과 워드마크 아래 작은 회색 글자로만 간다. 워드마크의 캐치프레이즈는 이름 아래에 매달려 자리를 차지하지 않는다. 그래서 "첫마디"는 캐치프레이즈가 없을 때처럼 헤더 줄 가운데에 선다. 캐치프레이즈는(48em 미만 0.625rem, 48em부터 0.6875rem, 500), "첫마디" 세 글자와 같은 왼쪽 선에서 시작한다. 23em(368px) 미만의 좁은 휴대폰에서는 계정 링크 자리를 위해 뺀다. 이름을 꾸미는 글자라 `aria-hidden`이고, 링크 이름은 그대로 "첫마디 홈"이다. "첫마디"라는 이름은 워드마크가 맡으므로 본문(배너 제목과 소개, 푸터, 안내 문장)에는 쓰지 않는다. 푸터는 "이 상점은 데모입니다."처럼 이름 없이 말한다.
- **Banner Headline** (700, 1.75rem, 줄 높이 1.25, 자간 −0.02em): 홈 기획전 배너의 헤드라인이자 그 화면의 h1. 48em부터 2rem이다.
- **Section Title** (700, 1rem): h2, h3, 폼 묶음 제목(legend). 취소 확인 대화상자 제목만 1.125rem이다.
- **Control** (400): 입력칸과 select의 글자는 둘레 글자를 그대로 이어받아 라벨과 같은 크기다(데스크톱 0.875rem). 터치 화면(`pointer: coarse`)에서만 iOS Safari가 포커스 때 확대하지 않도록 `max(1rem, 1em)`으로 올리고, 폼 라벨도 1rem으로 함께 올려 짝을 맞춘다. 결정 버튼의 글자는 1rem이다.
- **Body** (400, 0.875rem, 줄 높이 1.55): 본문, 가격(700), 메뉴 링크, 카테고리 링크, 정렬 링크, 보조 버튼(600), 쪽지, 요약 항목.
- **Card Title** (400, 0.8125rem, 줄 높이 1.45): 카드와 장바구니 줄의 상품명. `line-clamp: 2`로 두 줄에서 자른다.
- **Meta** (400, 0.75rem): 브랜드 이름(700), 주문 상태 칩(600, 상태마다 제 색 글자에 같은 색의 옅은 바탕: 결제 대기 호박, 결제 완료 파랑, 배송 중 보라, 배송 완료 초록, 주문 취소 진홍. 글자 대비는 두 테마 모두 4.5:1 이상), 품절 임박, 날짜, 힌트, 이동 경로, 푸터, 정가(0.8125rem).

### Named Rules
**The rem Only Rule.** 글자 크기는 `--text-*` 램프의 rem 값만 쓴다. px 글자 크기는 쓰지 않고, 터치 화면의 입력칸만 iOS 확대를 막기 위해 `max(1rem, 1em)`을 쓴다.

**The px Frame Rule.** 간격, 여백, 칸 폭, 컨트롤 높이, 모서리, 그림자는 px로 잠근다. 브라우저 확대는 페이지 전체를 키우고, OS 글자 크기 설정은 글자만 키워야 하기 때문이다. 글자가 커져도 틀은 그대로이고 글자는 그 안에서 줄을 바꾼다. 글자를 담는 칸은 `block-size`가 아니라 `min-block-size`를 써서 글자가 커지면 따라 늘어난다. 예외는 높이가 글자에서 나오는 값(`--header-size`, `--bottom-bar`, 토스트와 구매 바를 피하는 `scroll-padding-block-end`)과 한글 글 폭(`.blurb`의 36rem)이다. 이 값들은 글자를 따라야 하므로 rem으로 둔다. 미디어 쿼리는 em, 컨테이너 쿼리는 rem 그대로 둔다.

**The Quiet Weight Rule.** 굵게는 브랜드, 가격, 제목, 결정 버튼, 그리고 지금 고른 것에만 쓴다. 상품명과 본문은 400이다. 강조가 흔해지면 뜻을 잃는다.

## Spacing and Layout

- `--page-inline`: `clamp(16px, 8px + 2.5vw, 32px)`. 헤더, 본문, 푸터, 모바일 구매 바가 같은 왼쪽 선에서 시작한다.
- `--page-width`: 1280px. 본문, 헤더, 푸터의 최대 폭이다.
- 상품 격자: 모바일 2열, 48em부터 3열, 64em부터 4열. 열 간격 12px, 행 간격 32px(64em부터 36px).
- 홈 첫 화면: 배너, 큐레이션 줄 둘, "전체 상품" 목록을 `clamp(36px, 24px + 2vw, 52px)` 간격으로 쌓는다. 배너가 있는 화면에서는 "전체 상품"이 h2(18px)이고, 필터가 걸린 목록에서는 같은 자리가 h1(22px)이다.
- 상품 상세: 사진 칸은 48em 미만에서 1:1, 48em부터 4:5다. 모바일에서 브랜드·상품명·가격이 고정 구매 바 위 첫 화면에 들어오게 하려는 것이다. 48em부터 사진 55%, 구매 열 45%, 사이 56px이고 설명은 그 아래 전체 폭에서 60ch로 자른다.
- 장바구니, 주문서, 주문 상세: 60em부터 본문과 352px 요약으로 갈라지고 요약은 sticky다(`--header-size` + 24px).
- 터치 대상은 기본 24px, `pointer: coarse`에서 44px이다. 결정 버튼은 48px(`--control-large`), 입력칸과 보조 버튼은 44px(`--control-size`), 헤더 검색칸과 페이지 번호는 40px(`--control-compact`)이다.
- `--header-size`는 7.5rem(48em부터 6.5rem)이고 `scroll-padding-block-start`와 sticky 요약의 기준이다. 모바일이 더 큰 것은 헤더가 세 줄로 쌓이기 때문이다. 헤더 높이는 글자가 정하므로 px로 잠그지 않고 rem으로 둔다(The px Frame Rule의 예외).

## Components

### Buttons
두 가지뿐이다. 주 버튼은 검정 바탕 흰 글자(`.primary`)이고 화면의 결정 하나를 진다. 보조 버튼은 흰 바탕에 1px control-line 테두리다. 모서리는 2px이고, 누르는 동안 0.98배로 줄어든다(동작 줄이기 설정에서는 전환 없이 바로). 되돌릴 수 없는 결정만 장미 빨강 판(`.danger`)을 쓴다. 주문 취소는 장미 빨강 "주문 취소"가 확인 대화상자를 열고, 되돌릴 수 없다는 문장을 읽은 뒤 누르는 "주문 취소하기"도 같은 판이다. 같은 화면의 "결제하기"는 검정 주 버튼이라 두 판은 색으로 갈린다. 버튼 묶음에는 제목도 접근 가능한 이름도 두지 않는다. "결제하기"와 "주문 취소"가 스스로 무엇인지 말하고, 버튼 두 개를 랜드마크로 묶으면 스크린리더의 영역 목록에 쓸모없는 항목만 하나 늘어난다. 확인 대화상자는 열릴 때 안전한 "돌아가기"에 포커스를 두지만, 탭이나 클릭으로 열었으면 첫 키 입력 전까지 포커스 링을 그리지 않는다.

로그아웃 상태에서 헤더의 "장바구니"와 "주문 내역"은 `/login?next=…`로 가는 링크이고, 앱 안에서 따라가면 로그인 창이 지금 페이지 위에 열린다(`app/@modal/(.)login` 가로채기 라우트). 창은 제목 아래에 왜 로그인이 필요한지("장바구니를 보려면 로그인해 주세요.")를 먼저 말하고, 로그인하면 가려던 페이지로 간다. Esc, 바깥 클릭, 닫기 버튼, 뒤로 가기는 원래 페이지로 돌려놓는다. 주소를 직접 열거나 서버가 보낸 경우에는 전체 로그인 페이지가 그대로 나온다. 로그아웃 상태에서 "장바구니 담기"를 누르면 상품과 수량을 10분짜리 httpOnly 쿠키(`pending_add`)에 맡기고, 주소를 바꾸지 않는 같은 모양의 로그인 창(`InlineLoginDialog`)을 상품 페이지 위에 연다. 로그인(비밀번호, 회원가입, 소셜)이 끝나는 순간 그 상품을 담고 같은 상품 페이지로 돌아온다. 그리고 로그인 상태에서 담을 때와 같은 토스트("장바구니에 N개를 담았습니다." + 장바구니 보기)가 뜬다. 확인 메시지는 한 번 읽고 지우는 쿠키(`cart_added`)로 다음 렌더에 넘긴다. 로그인은 뒤로 가기 기록을 남기지 않는다. 창을 닫고 나중에 다른 경로로 로그인하면 맡겨 둔 담기는 버린다.

### Product card
사진(4:5, photo-ground) / 브랜드(12px 700) / 상품명(13px 400, 두 줄 말줄임) / [할인율(빨강 700) + 판매가(700)] / 정가(`<del>`, 회색, 할인 중일 때만). 카드에 테두리, 그림자, 둥근 모서리, 배지가 없다. 링크는 상품명 안에 하나만 두고 `::after`로 카드 전체를 덮는다. 포커스 링은 `:has(:focus-visible)`로 카드에 그린다. 품절은 사진을 회색조로 바꾸고 반투명 덮개에 "품절"을 얹고, 재고가 적으면 가격 아래에 작은 회색 글자 "품절 임박"만 붙인다.

### Home banner
필터 없는 "/"에서만 목록 위에 선다. 눈썹 글자(12px 700, brand-ivory) / 헤드라인(28px 700, 48em부터 32px, 그 화면의 h1) / 한 줄 소개(회색, 최대 36rem) / 밑줄 친 검정 링크 순으로 글이 먼저 오고, 그 아래 사진이 온다. 사진은 실제 카탈로그 상품 사진 3장이고 캐러셀이 아니라 고정 격자다. 48em 미만은 1:1 큰 사진 하나와 4:5 작은 사진 둘, 48em부터는 높이 `clamp(22rem, 42vw, 32rem)`인 가로 띠에 큰 사진이 왼쪽 2/3를 세로로 차지하고 작은 사진 둘이 오른쪽에 쌓인다. 사진 위에는 아무것도 얹지 않고, 배너 전체가 `::after`로 넓힌 링크 하나다(이름은 "아우터 전체 보기"). 큰 사진만 eager에 fetchpriority high이고 나머지는 lazy다.

### Curated row
배너 아래 가로로 스크롤하는 줄이다. 제목(18px 700)과 선택적 "전체 보기" 링크를 1px 선이 받치고, 그 아래 같은 ProductCard가 한 줄로 놓인다. 칸 너비는 `clamp(136px, 42vw, 224px)`라 휴대폰에서 두 장 반, 데스크톱에서 다섯 장이 보인다. 줄은 `overflow-x: auto`, `scroll-snap-type: inline proximity`, `overscroll-behavior-x: contain`을 쓰는 브라우저 기본 스크롤러다. 자동으로 넘어가지 않고 점(marker)도 없다. 48em부터 제목 줄 오른쪽에 이전·다음 버튼이 붙고, 끝에 닿으면 꺼지며 포커스가 반대쪽 버튼으로 간다. 버튼은 줄 길이를 잰 뒤에 보이지만, 그 전에도 보이지 않는 채 자리를 차지한다. 나중에 나타나면서 제목 줄이 커지면 그 아래가 밀려, 뒤로 가기로 복원한 위치가 다녀올 때마다 23px씩 내려갔다. 스크롤바는 숨기고, 카드의 포커스 링이 잘리지 않도록 줄에 0.375rem 안쪽 여백과 같은 크기의 `scroll-padding-inline`을 준다. 동작 줄이기 설정이 아니면 버튼이 움직이는 스크롤만 부드럽다.

### Price block
`src/features/products/Price.tsx` 하나가 카드와 상세의 가격을 모두 그린다. 할인율은 백엔드가 준 `discountRate`를 그대로 찍고, 프론트엔드는 `listPrice`와 `price`로 다시 계산하지 않는다. 정가는 `<del>`로 쓰고, 숨긴 글자 "할인율"과 "정가"가 스크린리더에 뜻을 전한다. 정가는 `flex-basis: 100%`로 다음 줄에 떨어지므로 두 줄 모두 판매가가 먼저 읽힌다.

### Status
주문 상태는 photo-ground 바탕의 작은 글자 칩이다. 상태마다 색을 바꾸지 않고 낱말이 상태를 진다. 강제 색상 모드에서는 테두리가 보인다.

### Checkbox
장바구니 줄의 "고르기" 상자다. 브라우저 기본 체크박스의 둥근 모양을 `appearance: none`으로 지우고 다른 컨트롤처럼 각진 1px control-line 상자(18px)로 그린다. 고르면 잉크로 채우고 paper 색 체크 표시를 얹는다. 맞는 자리는 터치 대상 크기(44px)이고, 상자는 그 안 가운데에 앉으면서 바깥 여백을 당겨 페이지 왼쪽 선과 사진 간격을 지킨다. 강제 색상 모드에서는 브라우저 기본 모양으로 돌아간다. "전체 선택"은 상자가 아니라 "삭제"와 같은 보조 버튼이고, 모두 고르면 "전체 해제"가 된다. 그 옆에 "N개 중 M개 선택"을 회색 글자로 둔다.

### Notice
`src/components/notice.module.css`가 상태 메시지를 그린다. 1px 테두리에 면은 paper이고, 오류일 때만 테두리가 빨강이 되고 경고 아이콘이 붙는다.

### Error page
페이지를 불러오지 못하면(`error.tsx`) 제목, 한 줄 설명, "다시 시도"(주 버튼)와 "상품 목록으로"를 헤더와 푸터 사이 한가운데에 가운데 맞춤으로 세운다. 빈 본문 맨 위에 한 줄로 붙어 있는 것보다 한 가지 대답으로 읽힌다. 본문(`main`)이 세로 flex라 `margin-block: auto`로 남은 높이의 가운데에 선다. 루트 레이아웃까지 실패한 경우(`global-error.tsx`)도 창 한가운데에 선다. 루트 `error.tsx`는 Next가 루트 레이아웃의 모든 슬롯에 주므로, `@modal` 슬롯 안에서는(`ModalSlot`) 아무것도 그리지 않는다. 그러지 않으면 이동이 실패했을 때 본문 아래 페이지 가장자리에 같은 오류가 한 번 더 그려진다.

### Site header
한 줄에 워드마크, 검색, 계정 링크(장바구니 / 주문 내역 / 로그인·로그아웃)를 두고, 그 아래 한 줄에 카테고리 메뉴를 둔다. 블록 전체를 1px 선이 닫는다. 모바일은 워드마크와 계정 링크가 한 줄, 검색이 그 아래 줄, 카테고리는 가로로 스크롤되는 줄이다. 48em부터 워드마크·검색·계정이 한 줄이 되고 카테고리는 줄바꿈한다. 이 줄에서 검색칸은 헤더의 정중앙에 선다. 워드마크 칸과 계정 칸이 남은 폭을 똑같이 나눠 가지므로(`minmax(max-content, 1fr) auto minmax(max-content, 1fr)`) 양쪽 길이가 달라도 가운데가 맞는다. 아래로 스크롤하는 동안 헤더는 `translate: 0 -100%`로 숨고, 위로 스크롤하거나 안에 포커스가 있으면 돌아온다. 방향은 scroll-state 컨테이너 쿼리(`scrolled: bottom`)가 CSS로 읽는다. 이 쿼리가 없는 Safari와 Firefox에서는 `HidingHeader`가 스크롤 이벤트로 방향을 읽어 같은 규칙을 클래스로 건다. 헤더 높이만큼 내려가기 전에는 숨지 않는다. 뒤로·앞으로 가기로 목록이 떠났던 위치에 다시 놓일 때는 미끄러지지 않고, 떠날 때의 상태(숨김이나 보임) 그대로 첫 프레임부터 그려진다. 미끄러지면 헤더 아래쪽이 잠깐 보였다가 올라가 깜빡여 보였다.

### 다음 페이지를 기다리는 동안

링크 옆에 스피너를 끼우지 않는다. 글자 사이가 밀리기 때문이다. 화면 위 진행 막대도 두지 않는다. 대신 아무것도 움직이지 않는 세 가지가 함께 말한다.

- **누른 것이 바로 골라진다.** 모든 내부 링크는 `IntentLink`이고, 그 안의 `LinkPending`이 이동 중일 때 `data-link-pending`을 단다. CSS는 `:has([data-link-pending])`로 누른 카테고리, 정렬, 페이지 번호, 헤더 메뉴를 그 순간 "고른 것"으로 칠하고, 이전에 고른 것은 놓는다. 고른 것과 안 고른 것의 글자 굵기가 같아서 줄 폭이 바뀌지 않는다.
- **떠나는 페이지는 흐려진다.** 다음 페이지를 기다리는 동안 지금 페이지가 `html[data-navigating]`으로 55%까지 흐려진다. 0.15초 뒤에 시작해서 바로 오는 페이지에서는 깜빡이지 않는다. 화면 위 진행 막대는 두지 않는다. 검색처럼 링크가 아닌 이동(GET 폼)은 제출 때 시작하고 URL이 바뀌면 끝난다.
- **장바구니와 주문 화면만 뼈대 화면.** 장바구니, 주문서, 주문 내역, 주문 상세는 `loading.tsx`의 뼈대 화면이 바로 뜬다. 상품 목록과 상품 상세는 첫 HTML에 큰 사진(LCP)이 바로 들어가야 해서 `loading.tsx`를 두지 않고, 이 둘로 가는 동안에는 떠나는 페이지가 흐려진 채 남는다. 예전에는 떠나는 페이지 자리에 도착할 페이지의 뼈대를 그렸지만 뺐다. Safari의 뒤로 가기 제스처는 그 페이지를 떠나던 순간의 화면을 스크린숏으로 띄우는데, 그 순간 목록 자리에 상세 뼈대가 그려져 있으면 뒤로 갈 때 상세 뼈대가 보였다(docs/safari.md).

버튼이 일하는 동안(로그인, 장바구니 담기, 주문 취소, 결제, 더 보기)은 `BusyLabel`이 글자를 투명하게 두고 그 위 가운데에 스피너를 얹는다. 버튼의 크기와 글자 자리는 그대로다.

메뉴, 상품 카드, 주문 카드, 정렬, 페이지 번호, 이동 경로는 `IntentLink`다. 포인터가 0.3초(`HOVER_DWELL_MS`) 머물거나, 키보드 포커스가 오거나, 손가락이 닿으면 그 페이지를 데이터까지 미리 받는다. 포인터가 스쳐 지나가기만 하면 아무것도 받지 않는다. Next.js의 prefetch는 프로덕션 빌드에서만 돌고 `next dev`에서는 돌지 않는다.

주문 내역 한 줄은 넓은 화면에서 금액을 폭 104px의 오른쪽 정렬 칸에 둔다. 그래서 금액 길이가 달라도 상태 칩의 자리가 줄마다 같다.

### Mobile buying bar
48em 미만에서 상품 상세의 제출 줄이 흐름을 떠나 화면 아래에 고정된다. 버튼은 같은 `<form>` 안에 있으므로 고른 수량이 그대로 제출된다. 바는 `--bottom-bar: 4rem`을 걸어 토스트가 바를 피해 올라오게 하고, `scroll-padding-block-end`로 포커스된 컨트롤이 바에 가리지 않게 한다. 페이지는 바 높이만큼 아래 여백을 둔다.

### Pagination
48em부터 목록 아래에 선다. 한 줄에 "처음", "이전", 페이지 번호(첫 페이지, 끝 페이지, 현재 앞뒤 둘), "다음", "끝"을 두고, 그 아래 가운데에 "페이지 [  ] / N 이동" 폼을 둔다. "처음"과 "이전"은 첫 페이지에서, "다음"과 "끝"은 끝 페이지에서 빠진다. 현재 페이지만 아이보리 판이고 나머지는 회색 글자, 이동 버튼들은 1px 선 상자다. 입력칸은 다른 입력칸과 같은 각진 1px 상자이고 숫자 키보드를 여는 텍스트 칸(`inputmode="numeric"`)이다. `type="number"`는 휠 스크롤을 값 변경으로 가로채서 쓰지 않는다. GET 폼이라 이동한 페이지도 주소이고, 범위 밖 번호는 이동하지 않고 브라우저 안내로 "1에서 N 사이의 페이지 번호를 넣어 주세요."를 보인다. 모바일은 페이지 번호 대신 무한 스크롤이다.

### Toast
하단 중앙, 검정 바탕 흰 글자다. 모바일 구매 바가 있으면 `--bottom-bar`만큼 위로 올라간다. 열려 있는 동안 `scroll-padding-block-end`가 늘어나 포커스가 토스트 아래로 가려지지 않는다(WCAG 2.4.11). 저절로 닫히는 토스트는 아래 가장자리에 3px 막대를 달아 남은 시간을 보여 준다. 막대는 토스트가 떠 있는 시간 동안 왼쪽으로 줄어들고, 포인터나 포커스가 토스트에 있거나 페이지가 숨겨져 타이머가 멈추면 막대도 멈춘다. 오류 토스트는 사용자가 닫을 때까지 남으므로 막대가 없다.

### Named Rules
**The One Plate Rule.** 한 화면에서 칠해진 판은 결정 하나(장바구니 담기, 주문하기, 결제하기, 제출)와 현재 페이지 번호뿐이다. 결정은 검정 판이고 현재 페이지 번호는 아이보리 판이다. 나머지 버튼은 흰 바탕 1px 회색 테두리다.

**The Backend Computes the Discount Rule.** 할인율은 백엔드가 준 `discountRate`를 그대로 찍는다. 프론트엔드는 다시 계산하지 않는다.

## Elevation

**The Only One Lift Rule.** `--shadow-lift`는 대화상자(취소 확인, 로그인 창)의 것이다. 카드, 요약, 버튼, 사진 칸은 그림자 없이 바탕에 붙어 있다. 토스트는 그림자 대신 반전된 면으로 떠 있다.

## Motion

- `--ease-out`: `cubic-bezier(0.16, 1, 0.3, 1)`. 토스트와 뒤로가기 띠에 쓴다.
- 버튼 누름: 0.98배, 100ms. 동작 줄이기 설정에서는 전환 없이 바로 바뀐다.
- 장바구니 줄 삭제: 0.2초 동안 투명해진 뒤 목록에서 빠진다(`--ease-out`). 서버 응답이 빨라도 페이드가 끝날 때까지 기다리고, 실패하면 줄이 다시 나타난다. 투명도만 움직이므로 동작 줄이기 설정에서도 그대로다.
- 토스트: 0.2초 동안 흐려지며 16px 올라온다. 동작 줄이기 설정에서는 흐려지기만 한다.
- 헤더 숨김: 0.32초 동안 `cubic-bezier(0.3, 0, 0.2, 1)`로 `translate: 0 -100%`. 처음과 끝이 부드러워 미끄러지는 게 보인다. 동작 줄이기 설정에서는 전환 없이 사라진다.
- 링크 대기 표시와 Spinner는 0.8초에 한 바퀴 돌고, 동작 줄이기 설정에서는 6초로 느려진다.

## Accessibility

- 390x844와 1280x800, 라이트와 다크에서 axe(wcag2a, wcag2aa, wcag21aa, wcag22aa) 위반 0건이다.
- 320 CSS px에서 가로로 넘치는 화면이 없다.
- 글자는 두 테마에서 4.5:1 이상, 컨트롤 경계는 3:1 이상이다.
- 포커스 링은 3px `--fg`에 2px offset이다. offset이 바탕 색의 틈을 남기므로 검정 결정 버튼 위에서도 링이 보인다.
- 터치 대상 최소 24px, `pointer: coarse`에서 44px, 결정 버튼 48px이다.
- 상태는 색만으로 말하지 않는다. 품절과 품절 임박, 주문 상태, 오류는 모두 낱말이 있다.

## Third-party Surfaces

소셜 로그인 버튼과 토스 결제위젯은 각 회사 가이드의 모양을 따르고 이 체계의 색, 모서리, 글자 크기로 다시 칠하지 않는다. `.impeccable/config.json`의 `ignoreValues`에 그 값들이 이유와 함께 적혀 있다.

- Google: 가이드 색(#ffffff/#747775/#1f1f1f 라이트, #131314/#8e918f/#e3e3e3 다크), 8px 모서리.
- Apple: 가이드 색(검정과 흰색, 테마로 뒤바뀜), 8px 모서리.
- 네이버: #03a94d, 8px 모서리, 1.1875rem 굵은 흰 글자.
- 토스 결제위젯: iframe 안은 토스 SDK가 그린다. 위젯 자리만 이 체계를 따르고, 위젯이 라이트 전용이라 슬롯에 `color-scheme: light`와 흰 바탕을 준다.
- Pretendard: SIL OFL 1.1. npm 패키지에서 자체 호스팅하며 고지는 README에 있다.
