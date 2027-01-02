# impeccable audit : 핸디 정책 (재감사 5회차)

- 일자 : 2027-01-02
- 감사자 : 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용(소스 수정 없음, 보고서 1개만 작성)
- 대상 : `src/pages/HandicapPolicy.vue`, `src/components/HandicapResultsTable.vue`, `src/components/PolicySection.vue`, `src/components/handicap/HandicapDetailStep.vue`, `src/components/handicap/policy.css`
- 방식
  - 코드 정독(작업 트리 기준, 미커밋 변경 포함). 4회차 이후 변경 : `HandicapResultsTable.vue` +109/−… , `HandicapPolicy.vue` +62/−…, `HandicapDetailStep.vue` +15/−…, `DESIGN.md` +11. `PolicySection.vue`·`policy.css` 변경 없음
  - 빌드 산출 CSS 확인(`vite build` 를 스크래치 폴더로 출력) : `@media (min-width:40rem){@media (pointer:coarse){.sm\:pointer-coarse\:h-11{height:2.75rem}}}` 생성, `sm:h-8` 보다 뒤에 놓여 우선 적용됨. `(min-width:640px) and (pointer:coarse)` 의 `.pp-expand, .pp-hum-cell {min-height:2.75rem}` 생성. `@page pp-detail-landscape{size:landscape}` 생성
  - `impeccable detect` : 안티패턴 0건, 권고 6건(999px 반경 3·0.6875rem 인쇄·0.9375rem 번호 글리프·1rem 섹션 제목). 모두 의도 또는 문서화된 예외
  - 관련 테스트 6개 파일 106건 통과(신규 `handicapDetailFormula.test.ts` 4건 포함)
- 렌더 실측 : 개발 서버·로그인 데이터 없어 하지 않음. 인쇄 결과·터치 판정은 코드·빌드 CSS 기반
- 제외(고정 사용자 결정) : 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 유휴 로그아웃, 연도별 색, 개조식 문구, "27년 기준핸디"·2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 스크롤 상자, 산식의 "26년 기준핸디" 약식 표기, 인쇄 전용 11px

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 정렬 `aria-sort`, polite 저장 줄, 칸별 `aria-invalid`·`aria-describedby`(HandicapResultsTable.vue:686-688) 유지. ⑨ 줄 이름이 수정 중 "27년 기준 (입력 중)"으로 바뀌어 확정값 오독 제거(903). 행 펄스는 움직임 줄이기에서 JS·CSS 양쪽 차단(377, 1194-1202) |
| 2 | 성능 | 4 | Course Rating 선조회 제거(HandicapPolicy.vue:10-14). 저장 줄 높이는 ResizeObserver 1개(HandicapResultsTable.vue:545-563). 펄스는 한 행 `background-color` 1초, 레이아웃 속성 애니메이션 없음 |
| 3 | 테마·토큰 | 4 | 번호 hover 가 `color-mix(primary 10%)`로 교체(HandicapDetailStep.vue:102-105). 펄스·산식 세로선 모두 토큰. DESIGN.md frontmatter 에 humanity·warning 계열 추가(DESIGN.md:25-30). 하드코딩은 인쇄 `#fff`(HandicapPolicy.vue:1161) 하나 |
| 4 | 반응형 | 4 | 640px 이상 coarse 포인터에서 성명 버튼·인간미 칸 44px(HandicapResultsTable.vue:1244-1249), 입력 칸 `sm:pointer-coarse:h-11`(685). 빌드 CSS 에서 실제 생성·우선순위 확인. 마우스 데스크톱 배치는 그대로 |
| 5 | 구현 무결성 | 3 | 산식 문구 단일 출처화·테스트 추가는 정확. 다만 Course Rating 지연 조회가 인쇄 흐름과 어긋나 첫 인쇄에 참고 표 대신 "불러오는 중"이 찍히는 회귀(P2) 발생, 주석은 반대로 동작한다고 설명 |
| **합계** | | **19/20** | **Excellent (회귀 1건 정리 필요)** |

## 구현 무결성 판정

- 판정 : 통과(조건부)
- 근거
  - 산식 ①~⑨ 문구가 `FORMULA_STEPS` 한 곳에서 본문 카드(`formula`)와 상세 창(`detailFormula`)으로 갈라져 나감(HandicapPolicy.vue:40-124). 표 컴포넌트는 고르기만 함(HandicapResultsTable.vue:80-83). 정적 테스트가 하드코딩 재발을 막음(handicapDetailFormula.test.ts:34-39)
  - 저장 줄 높이 추정 상수(7.5rem/4.5rem)를 실측 CSS 변수로 대체(HandicapPolicy.vue:375, 878-880). 글자 확대·줄바꿈에도 맞음
  - 감점 사유 : 지연 조회의 인쇄 경로가 코드 주석(HandicapPolicy.vue:281-283)과 달리 동작하지 않음(아래 P2)
- 감지기 권고 6건 : 4회차와 같은 성격. 0.6875rem 은 DESIGN.md 에 인쇄 11px 예외로 문서화됨(DESIGN.md:211)

## 이전 회차 목록 판정 (4회차 P3 5건 + "20점 도달에 필요한 것" 3건)

- 4회차 P2 : 0건. 고정 채점 기준은 P3 5건과 "20점 도달에 필요한 것" 3건

| # | 이전 요구 항목 | 판정 | 현재 근거(파일:라인) |
|---|---|---|---|
| 1 | [P3] 640px 이상 터치 폭에서 성명 버튼·인간미 칸·입력 칸 44px | 해결 | HandicapResultsTable.vue:1244-1249 `@media (min-width: 640px) and (pointer: coarse) { .pp-expand, .pp-hum-cell { min-height: 2.75rem } }`. 입력 칸 685 `sm:pointer-coarse:h-11`. 빌드 CSS 에 두 규칙 모두 생성, `sm:h-8` 뒤에 놓여 덮어씀. Input 기본 `sm:h-10` 은 twMerge 로 `sm:h-8` 에 대체되고 `sm:pointer-coarse:h-11` 은 별도 변형이라 유지 |
| 2 | [P3] Course Rating 조회를 details 첫 열림으로 지연 | 해결(부작용 있음) | `onMounted` 에서 호출 제거(HandicapPolicy.vue:10-14). `@toggle` 첫 열림 때 1회 조회(284-288, 713). 단, 인쇄 경로 회귀는 신규 P2 로 별도 기재 |
| 3 | [P3] DESIGN.md frontmatter 에 humanity·warning 계열 추가 | 해결 | DESIGN.md:25-28 `humanity`·`warning`·`warning-surface`·`warning-border`, 값이 index.css:100-103 과 일치. `group-first`·`overlay` 도 추가(29-30) |
| 4 | [P3] 상세 창 번호 hover 의 `--row-self` 차용 정리 | 해결 | HandicapDetailStep.vue:102-105 `color-mix(in oklch, var(--primary) 10%, transparent)`, 의도 주석 101 |
| 5 | [P3] ① 전용 산식 문구 단일 출처화·라벨 중복·테스트 | 해결 | `STEP1_FORMULA` 상수 하나를 `formula`·`detailFormula` 가 공유(HandicapPolicy.vue:54-63). 창 문구 "보정 오버파 = …"에서 "평균" 제거, 줄 이름 "보정 오버파 구간 평균"(HandicapResultsTable.vue:866)과 중복 해소. 테스트 4건(handicapDetailFormula.test.ts) |
| 6 | [20점 조건 1] 640px 이상 터치 44px → 반응형 4점 | 해결 | 1번과 같은 근거. 반응형 4점 |
| 7 | [20점 조건 2] 나머지 4개 차원 4점 유지 | 부분 | 접근성·성능·테마 4점 유지, 새 하드코딩 색 없음, 감지기 안티패턴 0건, 정렬·편집 ARIA 유지. 다만 지연 조회의 인쇄 회귀로 구현 무결성 3점 |
| 8 | [20점 조건 3, 권장] P3 나머지 4건 | 해결 | 위 2~5번 모두 반영 |

- 요약 : 8건 중 해결 7, 부분 1, 미해결 0

## 신규 변경 검토

- "내 줄 보기" 도착 펄스(HandicapResultsTable.vue:348-377, 1193-1202, 1329-1333)
  - 좋아진 점 : scrollend 후 시작(없으면 0.6초), 1초 뒤 본인 행 바탕으로 복귀, 움직임 줄이기에서 생략. 포커스 이동은 그대로라 펄스는 보조 단서
  - 남은 점 : P3 1건(리스너 정리, 아래 표)
- 저장 줄 실측 높이 전달(545-563 → HandicapPolicy.vue:311, 375, 878-880) : 고정 rem 추정 제거. 정확
- ⑨ 줄 이름·인간미 보조 줄이 수정 중 입력값 기준(903-905, `fmtHumanity` 299-301) : 창 값과 표 값이 어긋나던 여지 제거
- 인쇄 근거 표 가로 용지(1337-1347) : 14열을 11px 로 세로 용지에 욱여넣던 문제 해소. 이름 있는 쪽이라 다른 화면 인쇄 방향 불변
- 산식 줄 세로선 인용 모양(HandicapDetailStep.vue:133-141) : 오른쪽 정렬 보조 줄과 구분. 토큰 `--input` 사용

## 요약

- 점수 : **19/20 (Excellent)**
- 건수 : P0 0 · P1 0 · P2 1 · P3 1
- 주요 이슈
  1. 신규 회귀 : 첫 인쇄 때 7번 섹션 Course Rating 참고 표가 "불러오는 중"으로 찍힘(지연 조회와 인쇄 시점 불일치)
  2. 펄스용 scrollend 리스너가 언마운트·연속 호출 때 남음

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P2 | HandicapPolicy.vue:24-29, 280-288, 713-718 | 인쇄 직전 `openAllDetails` 가 `d.open = true` 로 펼치지만 `toggle` 이벤트는 다음 작업으로 큐잉되고, 조회는 그 뒤 비동기. 브라우저는 `beforeprint` 직후 인쇄 배치를 잡으므로 한 번도 열지 않은 상태에서 인쇄하면 참고 표 자리에 `courseRatingsLoading`(초깃값 true)의 "불러오는 중"이 종이에 남음. 인쇄 뒤 접히며 조회가 끝나 두 번째 인쇄부터 정상. 주석(281-283)은 인쇄 때도 같은 경로로 조회된다고 적어 실제와 반대. 4회차 전에는 진입 즉시 조회라 없던 회귀. 인쇄용 근거 문서라는 화면 목적상 빈 표기가 찍히는 건 눈에 띄는 결함. 우회 : 인쇄 전 참고 표를 한 번 열기 | /impeccable harden (진입 후 유휴 시간 `requestIdleCallback` 선조회, 또는 섹션 7 첫 펼침·인쇄 버튼 경로에서 미리 조회. 최소한 인쇄 CSS 에서 로딩 문구 대신 "화면에서 참고 표를 연 뒤 인쇄" 안내로 대체하고 주석 정정) | 아니오 |
| P3 | HandicapResultsTable.vue:352-368 | `flashRow` 의 `scrollend` 캡처 리스너는 `start` 안에서만 제거됨. 0.6초 안에 화면을 떠나면 `onBeforeUnmount` 가 타이머만 지우고 리스너는 남아 다음 아무 스크롤 끝에 언마운트된 컴포넌트 ref 를 건드림. "내 줄 보기"를 연속으로 누르면 이전 호출 리스너도 남아 이후 무관한 스크롤 끝에 펄스가 한 번 더 날 수 있음. 사용자 영향은 작음 | /impeccable polish (현재 `start` 를 모듈 변수로 두고 `flashRow` 시작·언마운트 때 `removeEventListener('scrollend', prev, true)`) | 아니오 |

## 잘된 점

- 4회차 지적 5건을 모두 코드로 반영하고 ① 산식 문구에 재발 방지 테스트까지 붙임
- 터치 보정을 `pointer: coarse` 로 한정해 마우스 데스크톱 표의 밀도는 유지
- 저장 줄 높이를 추정 상수 대신 ResizeObserver 실측으로 전달(글자 확대·두 줄 문구 대응)
- 펄스는 움직임 줄이기 설정을 JS·CSS 양쪽에서 존중하고, 포커스 이동이 본체라 색 단서에만 기대지 않음
- 수정 중 ⑨ 줄 이름을 "(입력 중)"으로 바꿔 확정값과 입력 중 값을 말로 구분
- 인쇄 근거 표를 이름 있는 가로 쪽으로 분리, 11px 예외를 DESIGN.md 에 문서화

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

1. [필수, 구현 무결성 3→4] 한 번도 열지 않은 상태의 첫 인쇄에서도 7번 섹션 Course Rating 참고 표가 실제 값(또는 의도된 인쇄 안내)으로 나옴. 판정 근거 : HandicapPolicy.vue 에서 인쇄 전에 조회가 끝나는 경로(유휴 선조회·섹션 펼침 선조회 등) 존재, 또는 인쇄 CSS 에서 로딩 문구를 대체하는 규칙 존재. 281-283 주석이 실제 동작과 일치
2. [유지 조건] 나머지 4개 차원 4점 유지 : 640px 이상 coarse 44px 규칙, 새 하드코딩 색 없음, 감지기 안티패턴 0건, 정렬·편집 ARIA·움직임 줄이기 분기 유지, `handicapDetailFormula.test.ts` 통과
3. [권장, 점수 영향 없음] P3 1건 : `flashRow` scrollend 리스너를 언마운트·재호출 때 제거

## 권장 순서

1. [P2] `/impeccable harden` : Course Rating 조회를 인쇄 전에 끝나게 하거나 인쇄용 안내로 대체, 주석 정정
2. [P3] `/impeccable polish` : 펄스 리스너 정리 및 마무리 점검
