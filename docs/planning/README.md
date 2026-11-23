# 기획 문서 쓰는 법

이 폴더에는 기능마다 기획 문서가 하나 있다. 문서마다 frontmatter로 API 계약과 TLA+ 명세에 연결된다. `scripts/verify-specs.sh`가 그 연결을 검사하고 TLC를 실행한다.

## 새 기능 추가하기

1. `_template.md`를 `docs/planning/<id>.md`로 복사한다. `id`는 파일 이름과 같게 쓴다.
2. frontmatter의 `title`을 채우고 `status: draft`로 둔다.
3. `api`에 이 기능이 부르는 operationId를 모두 적는다. 계약에 없는 API가 필요하면 `contract/openapi.yaml`을 먼저 고친다.
4. 사용자 스토리를 쓴다.
5. 인수 조건을 쓴다. 조건마다 `### <접두어>-<번호> 제목` 제목, Given, When, Then, `- 검증:` 줄을 둔다. 접두어는 기능마다 하나다(예 `CB`). 번호는 한번 붙이면 바꾸지 않는다.
6. 화면 상태 표에 loading, empty, error, success를 채운다.
7. 아래 기준으로 TLA+ 모듈이 필요한지 정한다. 필요 없으면 `spec: none`, `properties: []`로 둔다.
8. 모듈이 필요하면 "TLA+ 모듈 추가하기"를 따른다.
9. `bash scripts/verify-specs.sh`를 실행해 0으로 끝나는지 확인한다.
10. 기획을 확정하면 `status: ready`, 구현과 e2e 테스트가 통과하면 `status: done`으로 바꾼다.

## TLA+ 모듈이 필요한 경우

다음 중 하나라도 맞으면 모듈을 쓴다.

- 같은 요청이 두 번 이상 도착할 수 있다. 재전송, 두 번 누르기, 여러 탭이 그렇다.
- 응답이 늦게 또는 순서가 바뀌어 도착하고, 그 응답이 화면 상태를 바꾼다.
- 두 사용자나 두 탭이 같은 재고, 장바구니, 주문을 바꾼다.
- 상태 전이 표가 있고, 잘못된 전이가 돈이나 재고를 바꾼다.

서버 응답을 그대로 보여 주는 조회 화면과 폼 검증만 있는 화면에는 모듈이 필요 없다.

먼저 기존 모듈을 넓힐 수 있는지 본다. 쿠폰처럼 주문 금액이나 재고를 바꾸는 기능은 `spec/tla/Checkout.tla`에 액션을 더한다. 목록 화면은 `spec/tla/InfiniteFeed.tla`를 쓴다.

## TLA+ 모듈 추가하기

1. `spec/tla/<Name>.tla`를 만든다. 서버 트랜잭션 하나를 액션 하나로 쓴다. 네트워크를 지나는 요청은 `Bags`의 bag에 넣어 순서와 중복을 열어 둔다.
2. `spec/tla/<Name>.cfg`에 상수, `INVARIANTS`, `PROPERTIES`를 쓴다. 다른 조건의 모델은 `spec/tla/<Name>_<조건>.cfg`로 더한다. 검사기는 두 이름 모두 실행한다.
3. 기획 문서의 `spec`에 `spec/tla/<Name>.tla`를, `properties`에 인수 조건이 쓰는 속성 이름을 적는다. 이름은 `<Name>.cfg`에 있어야 한다.
4. 속성마다 명세를 일부러 한 줄 망가뜨려 TLC가 위반을 찾는지 한 번 확인한다. 찾지 못하는 속성은 아무것도 검사하지 않는다.
5. 실패해야 하는 모델(반례를 보여 주는 모델)은 `spec/tla/counterexamples/`에 둔다. 검사기는 이 폴더를 실행하지 않는다.

## 검증 줄 형식

`- 검증:` 줄은 두 가지 중 하나다. 한 조건에 여러 줄을 둘 수 있다.

- `- 검증: tla: NoDuplicateItems, ContiguousPages`. 이름은 frontmatter `properties`에 있어야 한다.
- `- 검증: e2e: CB-09 모바일에서 끝까지 스크롤하면 다음 페이지가 붙는다`. `e2e:` 뒤의 문장 전체가 Playwright 테스트 제목이고, 조건 id로 시작한다.

## 검사기 실행하기

```sh
bash scripts/verify-specs.sh
```

처음 실행하면 고정한 버전의 `tla2tools.jar`를 내려받아 sha256을 확인하고 `.tools/`에 둔다. Java 11 이상이 필요하다.

검사기는 다음 중 하나라도 어긋나면 0이 아닌 코드로 끝난다.

- frontmatter에 `id`, `title`, `status`, `api`, `spec`, `properties`가 모두 있고 다른 키가 없다. `id`는 파일 이름과 같다.
- `api`의 operationId가 모두 `contract/openapi.yaml`에 있다. 계약의 operationId는 모두 어떤 문서의 `api`에 있다.
- `spec`이 있는 `.tla` 파일이고 `properties`의 이름이 모두 `<Name>.cfg`에서 검사된다. `spec/tla/`의 `.tla`는 모두 어떤 문서의 `spec`이다.
- 인수 조건마다 `- 검증:` 줄이 있고, 조건 id는 폴더 전체에서 한 번만 나온다.
- `<Name>.cfg`와 `<Name>_*.cfg`마다 TLC가 "No error has been found"로 끝난다.

TLC가 실패하면 로그는 `.tools/logs/<cfg 이름>.log`에 있다. 모델 하나만 돌려 TLC 출력을 그대로 보려면 다음을 실행한다.

```sh
bash scripts/verify-specs.sh --model spec/tla/InfiniteFeed.tla spec/tla/counterexamples/InfiniteFeed_insert_gap.cfg
```
