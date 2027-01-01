# impeccable audit : 핸디 정책 (재감사 4회차)

- 일자 : 2027-01-01
- 감사자 : 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용(소스 수정 없음)
- 대상 : `src/pages/HandicapPolicy.vue`, `src/components/HandicapResultsTable.vue`, `src/components/PolicySection.vue`, `src/components/handicap/HandicapDetailStep.vue`, `src/components/handicap/policy.css`
- 방식
  - 코드 정독(작업 트리 기준, 미커밋 변경 포함)
  - 3회차 이후 대상 영역 변경 확인 : `git diff` 기준 `HandicapResultsTable.vue` 만 변경(+9/−3). 상세 창 ① 단계 전용 산식 문구 `DETAIL_FORMULA_OVERRIDES` 추가(75-84). 나머지 4개 파일 변경 없음
  - `impeccable detect` 실행 : 안티패턴 0건, 권고 6건(3회차와 같은 항목)
  - 관련 테스트 5개 파일 102건 통과(`HandicapAdminStates.static`, `handicapPolicy`, `handicapHumanity`, `resolveHandicap` 외)
  - 색 토큰 변경 없음. 대비는 3회차 계산표 그대로 유효
- 렌더 실측 : 개발 서버·로그인 데이터 없어 하지 않음. 폭·높이 판단은 코드 기반 추정
- 제외(고정 사용자 결정) : 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 유휴 로그아웃, 연도별 색, 개조식 문구, "27년 기준핸디"·2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 스크롤 상자, 산식의 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 인간미 칸 버튼 이름이 보이는 값으로 시작(HandicapResultsTable.vue:646-651). 정렬 `aria-sort`+`aria-hidden` 아이콘(588-604), polite 상태 줄(700-716), 칸별 `aria-invalid`·`aria-describedby`(641-642), 산식 줄 sr-only 접두 "산식 :"(HandicapDetailStep.vue:47) |
| 2 | 성능 | 4 | 두 조회 병렬(HandicapResultsTable.vue:108-111), 저장 후 silent 재조회, 무거운 효과 없음. 접힌 참고 표 선조회 1건만 남음 |
| 3 | 테마·토큰 | 4 | 색·반경 토큰 사용. 하드코딩은 인쇄 `#fff`(HandicapPolicy.vue:1135) 하나. DESIGN.md frontmatter 누락(문서 쪽)과 hover 토큰 차용만 남음 |
| 4 | 반응형 | 3 | 375px 4열·44px 충족, 정렬 버튼 전 구간 44px(1037-1042). 640px 이상 터치 폭에서 성명 버튼·인간미 칸 44px 미달 그대로 |
| 5 | 구현 무결성 | 4 | 감지기 안티패턴 0건. `@layer components`·scoped 구조 유지. 신규 ① 전용 문구는 정책 원문 사본이라 출처가 둘로 갈림(P3, 감점 수준 아님) |
| **합계** | | **19/20** | **Excellent (소소한 손질만 남음)** |

## 구현 무결성 판정

- 판정 : 통과
- 근거
  - 전 규칙 `@layer components` 안, 화면·표·상세 줄 규칙 scoped 유지
  - 상세 창 ①~⑨ 산식 줄은 정책 화면 `FORMULA_TEXTS`(HandicapPolicy.vue:102)를 prop 으로 받는 단일 출처 구조. 예외로 ① 만 표 컴포넌트 안 상수 문구로 대체(HandicapResultsTable.vue:77-79)
- 감지기 권고 6건 : 999px 반경 3건(번호 원·목차 번호, 의도된 원형), 0.625rem(인쇄 전용 상세 표, 1285), 0.9375rem(번호 글리프, HandicapDetailStep.vue:87), 1rem(섹션 토글 제목, policy.css:105). 모두 의도 또는 허용 범위

## 이전 회차 목록 판정 (3회차 P3 전부 + "20점까지 남은 것")

- 3회차 보고서의 P2 : 0건. "18점 도달에 필요한 것"은 "해당 없음". 고정 채점 기준은 P3 4건과 "20점까지 남은 것" 1건

| # | 이전 요구 항목 | 판정 | 현재 근거(파일:라인) |
|---|---|---|---|
| 1 | [P3] 640px 이상 터치 폭에서 성명 버튼·인간미 칸 44px | 미해결 | `.pp-expand` 최소 높이 없음(HandicapResultsTable.vue:1026-1035, 1058-1062). `.pp-hum-cell` `min-height: 2rem`(1071-1076). 입력 칸 `sm:h-8`(639). 44px 보정은 639px 이하 미디어 쿼리 안에만 있음(1178-1182). `pointer: coarse` 분기 없음 |
| 2 | [P3] Course Rating 조회를 details 첫 열림으로 지연 | 미해결 | HandicapPolicy.vue:10-12 `onMounted` 에서 `loadCourseRatings()` 즉시 호출. 함수 본문 260-277 그대로 |
| 3 | [P3] DESIGN.md frontmatter 에 humanity·warning 계열 추가 | 미해결 | DESIGN.md:4-24 `colors` 에 `humanity`·`warning`·`warning-surface`·`warning-border` 없음. 산문(108-109)에만 존재 |
| 4 | [P3] 상세 창 번호 hover 의 `--row-self` 차용 정리 | 미해결 | HandicapDetailStep.vue:101-104 `.hds-no:hover { background: var(--row-self) }` 그대로 |
| 5 | [20점 조건] 위 1번 해소 시 반응형 4점 | 미해결 | 1번과 같은 근거. 반응형 3점 유지 |

- 요약 : 5건 중 해결 0, 부분 0, 미해결 5. 3회차 이후 변경은 이 목록과 무관한 ① 산식 문구 1건뿐

## 신규 변경 검토 : 상세 창 ① 전용 산식 문구

- 내용 : ① 값(A/B/C 구간 평균) 아래에 정책 원문(한 라운드 식) 대신 "구간별 보정 오버파 평균 · 보정 오버파 = 스코어(오버파) − 난이도 가중적용치" 표시(HandicapResultsTable.vue:77-84)
- 좋아진 점 : 값의 단위(구간 평균)와 산식 줄의 단위가 맞음. "내 스코어에서 뺀 값"으로 오독할 여지 제거. 원문이 비면 문구도 숨기는 분기(82) 유지
- 남은 점
  - 정책 원문(HandicapPolicy.vue:44 "스코어(오버파) − 해당 골프장 난이도 가중적용치")의 사본을 자식 컴포넌트에 하드코딩. 정책 문구를 고치면 ① 창 문구만 옛 표현으로 남을 수 있음
  - 테스트 미보호 : 정적 테스트(HandicapAdminStates.static.test.ts:163)는 `formulaOf(n)` 바인딩만 확인. 대체 문구 존재·원문 용어 일치 검사는 없음
  - 라벨 "보정 오버파 구간 평균"(820)과 산식 줄 첫머리 "구간별 보정 오버파 평균"이 같은 말을 두 번 함. 375px 창에서 한 줄 더 차지

## 요약

- 점수 : **19/20 (Excellent)**
- 건수 : P0 0 · P1 0 · P2 0 · P3 5
- 주요 이슈
  1. 640px 이상 터치 폭에서 성명 버튼·인간미 칸 44px 미달(반응형 감점 사유, 3회 연속 미해결)
  2. 접힌 Course Rating 표 선조회
  3. DESIGN.md frontmatter 토큰 누락
  4. 상세 창 번호 hover 에 본인 행 토큰 차용
  5. 신규 : ① 전용 산식 문구가 정책 원문 사본(출처 이원화·테스트 없음)

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | HandicapResultsTable.vue:1026-1035, 1058-1062, 1071-1076, 639, 1178-1182 | 44px 보정이 639px 이하에만 걸림. 640px 이상에서 성명 버튼(`.pp-expand`) 글자 높이 약 21px, 관리자 인간미 칸 32px, 입력 칸 `sm:h-8` 32px. 가로 모드 휴대폰(667~932px)·태블릿이 이 구간. 중장년 회원의 핵심 동작(성명 → 산정 근거)이 작은 목표. 행 간격으로 WCAG 2.5.8(24px)은 통과 | /impeccable adapt (`@media (pointer: coarse)` 에서 `.pp-expand`·`.pp-hum-cell` 최소 높이 2.75rem, 또는 `::after` 로 눌리는 범위만 확장) | 아니오 |
| P3 | HandicapPolicy.vue:10-12, 260-277, 679-689 | 7번 섹션 접힌 `<details>` 안 참고 표를 화면 진입 즉시 조회. 대부분 열지 않는 표에 요청 1건. `toggle` 첫 열림 때 조회로 미루면 충분 | /impeccable optimize | 아니오 |
| P3 | DESIGN.md:4-24 ↔ index.css:100-103 | `humanity`·`warning`·`warning-surface`·`warning-border` 가 frontmatter `colors` 에 없음. 감지기·도구는 frontmatter 를 읽어 산문(108-109)과 불일치 | /impeccable document | **예** (DESIGN.md) |
| P3 | HandicapDetailStep.vue:101-104 | 번호 버튼 hover 바탕에 `--row-self`(본인 행 의미 토큰) 사용. 본인 행 색을 바꾸면 무관한 hover 도 바뀜. `--accent` 또는 `bg-primary/10` 계열이 용도에 맞음 | /impeccable polish | 아니오 |
| P3 | HandicapResultsTable.vue:77-84, 820 | ① 전용 산식 문구를 표 컴포넌트에 하드코딩. 정책 원문(HandicapPolicy.vue:44)과 출처가 둘. 원문 수정 시 창 문구만 옛 표현으로 남을 수 있고 이를 잡는 테스트 없음. 라벨과 산식 줄이 "보정 오버파 … 평균"을 중복 | /impeccable clarify (FORMULA_STEPS 에 `detailFormula` 같은 필드를 두어 정책 화면 한 곳에서 관리, 라벨·산식 줄 중복 정리) | 아니오 |

## 잘된 점

- ① 산식 문구 대체 : 값 단위와 산식 단위를 맞추려는 판단이 정확함. 원문이 없으면 숨기는 분기도 유지
- 2.5.3 해소 방식 : 보이는 값 + sr-only 보충으로 접근 이름 구성(646-651)
- 정렬 머리글 : 전 구간 44px, 아이콘 `aria-hidden`, 상태는 `aria-sort` 담당
- 편집 흐름 : 칸 떠날 때·저장 시도 때만 오류 표시, 저장 확인 창의 27년 기준 변화 미리보기, 변경 버리기 확인, 이탈 가드
- 저장 실패 : 토스트와 별도로 저장 줄에 실패 사유·"다시 저장" 유지(711-713, 720)
- 상세 창 ↔ 본문 왕복 : 창 닫고 다음 틱 이동, "읽던 곳으로"가 같은 단계 위치로 창 재개(229-248)
- 번호 버튼 : 보이는 원 28px, `::after` 로 눌리는 범위 44px(HandicapDetailStep.vue:91-95)
- 인쇄 : 모달 상세를 인쇄 전용 표로 대체(727-767)

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

1. [필수, 반응형 3→4] 640px 이상 터치 환경에서 성명 버튼(`.pp-expand`)·관리자 인간미 칸(`.pp-hum-cell`)·수정 중 입력 칸의 눌리는 높이 44px 이상. `pointer: coarse` 분기 또는 `::after` 확장 중 하나. 판정 근거 : HandicapResultsTable.vue 의 해당 규칙에 639px 밖 44px 선언 존재
2. [유지 조건] 나머지 4개 차원 4점 유지 : 새 하드코딩 색 없음, 감지기 안티패턴 0건, 정렬·편집 ARIA 현행 유지
3. [권장, 점수 영향 없음] P3 나머지 4건 : Course Rating 조회 지연, DESIGN.md frontmatter 보강, hover 토큰 교체, ① 전용 문구 단일 출처화·테스트 추가

## 권장 순서

1. [P3] `/impeccable adapt` : 640px 이상 coarse 포인터에서 성명 버튼·인간미 칸 44px
2. [P3] `/impeccable clarify` : ① 전용 산식 문구를 FORMULA_STEPS 로 옮기고 라벨 중복 정리
3. [P3] `/impeccable optimize` : Course Rating 조회를 details 첫 열림으로 지연
4. [P3] `/impeccable document` : DESIGN.md frontmatter 에 humanity·warning 계열 추가
5. `/impeccable polish` : 번호 hover 토큰 정리 및 마무리 점검
