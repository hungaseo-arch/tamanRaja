⚠️ DEGRADED: single-context (하위 에이전트·브라우저 도구 없음. 코드 정독으로 Assessment A 완료 후 detector 실행)

# re5 critique : 핸디 정책

- 대상 : `src/pages/HandicapPolicy.vue`, `src/components/HandicapResultsTable.vue`, `src/components/PolicySection.vue`, `src/components/handicap/HandicapDetailStep.vue`, `src/components/handicap/policy.css`
- 감사자 : 이번 수정에 참여하지 않은 독립 감사. 소스 수정 없음
- 모드 : Read(정책 문서) + Operate(관리자 인간미 입력)
- 근거 : 코드 정독(작업 트리 기준, 커밋 전 변경 포함). 렌더 실측 없음. 375px 판단은 CSS 규칙 계산 기준
- 이번 회차 변경(작업 트리) : `HandicapResultsTable.vue`(+94 −15), `HandicapPolicy.vue`(+44 −18), `HandicapDetailStep.vue`(+9 −6), `DESIGN.md`(+11). `PolicySection.vue`, `policy.css` 변경 없음
- 채점 기준 : re4 보고서의 P3 6건(P2 0건)과 "38점 도달에 필요한 것" 6개 항목을 고정 기준으로 판정. 점수는 re4 점수와 무관하게 현재 코드로 독립 채점
- 감점 제외(사용자 결정) : 본문 14px·최소 13px, 툴바 xs 32/28px, 한도=빨강, 유휴 로그아웃 시간, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기, 인쇄 전용 11px

## 1. 휴리스틱 점수표

| # | 휴리스틱 | 점수 | 핵심 근거 |
|---|---|---|---|
| 1 | 시스템 상태 가시성 | 4 | 수정 중 ⑨ 라벨 "(입력 중)"·sub 입력값 표기(`HandicapResultsTable.vue:903-905`), "내 줄 보기" 도착 행 1초 펄스(`:348-378, 1193-1203`), 저장 줄 polite 영역(`:745-765`) |
| 2 | 현실 세계 일치 | 4 | ① 창 문구 "보정 오버파 = 스코어(오버파) − 해당 골프장 난이도 가중적용치"(`HandicapPolicy.vue:54-63`). 정의 대상 명시 + 원문 그대로 인용, 줄 이름 "보정 오버파 구간 평균"(`HandicapResultsTable.vue:866`)이 "평균"을 맡음 |
| 3 | 사용자 통제·자유 | 4 | "읽던 곳으로" 알약이 저장 줄 실측 높이를 따름(`HandicapPolicy.vue:375, 878-880`, `HandicapResultsTable.vue:545-563`). 취소 확인·이탈 경고·라우트 가드 유지 |
| 4 | 일관성·표준 | 4 | ① 본문 카드와 창 문구가 같은 상수 `STEP1_FORMULA`에서 나옴(`HandicapPolicy.vue:54, 60, 63`). 단일 출처 주석과 실제 동작 일치(`:121-124`). 번호 hover가 `--row-self` 의미 토큰과 분리(`HandicapDetailStep.vue:101-104`) |
| 5 | 오류 예방 | 4 | blur·저장 시점 검증, 확인 창 27년 기준 변화 병기, 형식 틀린 칸 "—"(`HandicapResultsTable.vue:161-164, 298-301`). 640px 이상 터치 기기 44px 입력 칸(`:685, 1242-1249`)로 오입력 감소 |
| 6 | 기억보다 인식 | 4 | 단계마다 산식 병기, 창 전용 문구도 정책 정의 한 곳에서 prop 전달(`HandicapPolicy.vue:398`) |
| 7 | 유연성·효율 | 4 | "내 줄 보기", 열 정렬, 칸 눌러 바로 편집, Enter 저장, 인쇄 근거 표 가로 쪽(`HandicapResultsTable.vue:1335-1347`) |
| 8 | 미적·최소 디자인 | 4 | 산식 줄에 1px 세로선 + 들여쓰기로 "인용된 식" 형태 부여, 오른쪽 정렬 sub 줄과 형태로 구분(`HandicapDetailStep.vue:131-141`). ① 문구 약 37자로 줄어 375px 창에서 2줄 이내(계산 기준) |
| 9 | 오류 인식·복구 | 4 | 저장 실패 사유 저장 줄 유지 + "다시 저장 (N건)", 입력값 유지, 첫 오류 칸 포커스. Course Rating 실패 시 "다시 시도"(`HandicapPolicy.vue:719-722`) |
| 10 | 도움말·문서 | 3 | 화면 = 근거 문서 구조는 유지. 다만 Course Rating 지연 조회로 바뀐 뒤, 한 번도 안 연 채 인쇄하면 종이에 "불러오는 중"이 찍힐 가능성(아래 N1, 새 문제) |
| **합계** | | **39/40** | **Excellent (36–40)** |

## 2. 이전 목록 판정표 (re4 P3 6건 + re4 "38점 도달에 필요한 것" 6항)

| re4 항목 | 판정 | 근거 (파일:라인) |
|---|---|---|
| (P3) 수정 중 ⑨ sub 인간미가 저장값, "(확정)"이 미저장 값에 붙음 | 해결 | `HandicapResultsTable.vue:903-905` 라벨 `editing ? '27년 기준 (입력 중)' : '27년 기준 (확정)'`, sub `fmtHumanity(humanityOf(selected))`. 형식 오류는 "—"(`:298-301`) |
| (P3, N1) ① 창 문구가 원문 "해당 골프장" 생략, 단일 출처 주석 불일치 | 해결 | `HandicapPolicy.vue:54` `STEP1_FORMULA` 상수를 본문(`:60`)·창(`:63`)이 공유. 창 문구는 `FORMULA_STEPS.detailFormula`로 이동(`:49-50`), 컴포넌트 내 하드코딩 제거(`HandicapResultsTable.vue:76-83`). 주석 정정(`HandicapPolicy.vue:37-38, 121-122`) |
| (P3) sub 줄·산식 줄 같은 13px 흐린 글자, 위계 없음 | 해결 | `HandicapDetailStep.vue:131-141` 산식 줄 `border-left: 1px solid var(--input)` + `padding-left: 0.5rem`, sub 줄은 오른쪽 정렬 유지. 글자 크기·색은 같으나 형태 단서로 구분 |
| (P3) "읽던 곳으로" 알약 고정값 7.5rem, 저장 줄 3줄 시 겹침 | 해결 | `HandicapResultsTable.vue:545-563` ResizeObserver로 저장 줄 실측 → `save-bar-resize` emit. `HandicapPolicy.vue:375, 878-880` `bottom: calc(var(--save-bar-h, 0px) + 0.75rem)`. 고정값·`:has` 분기 삭제 |
| (P3) 인쇄 근거 표 10px, DESIGN.md 예외 없음 | 해결 | `HandicapResultsTable.vue:1364` 11px(0.6875rem), 근거 표만 가로 쪽(`:1335-1347`). `DESIGN.md:211` 인쇄 11px 예외 문서화 (사용자 고정 결정) |
| (P3) "내 줄 보기" 도착 단서 약함 | 해결 | `HandicapResultsTable.vue:348-378` scrollend(없으면 0.6초) 뒤 1초 바탕 펄스, `:1193-1203` reduced-motion 시 생략 |
| (38점 1항) 산식 줄·sub 줄 형태 차이, ① 375px 2줄 이내 | 해결 | 위 sub·산식 항목과 동일. ① 문구 약 37자, 산식 줄 가용 폭 약 238px(13px) 기준 2줄 |
| (38점 2항) ① 문구 원문 용어 일치·출처 한 곳·주석 정정 | 해결 | 위 N1 항목과 동일 |
| (38점 3항) ⑨ sub 입력 중 값, "(입력 중)" 라벨 | 해결 | 위 ⑨ 항목과 동일 |
| (38점 4항) 알약이 저장 줄 높이 따름 | 해결 | 위 알약 항목과 동일 |
| (38점 5항) 인쇄 근거 표 12px 또는 DESIGN.md 예외 | 해결 | 위 인쇄 항목과 동일 |
| (38점 6항) "내 줄 보기" 도착 행 순간 강조 | 해결 | 위 "내 줄 보기" 항목과 동일 |

- 해결 12 · 부분 0 · 미해결 0

## 3. Design Specificity 판정

- 모임 전용 도구로서 고유성 높음. 상세 창 ①~⑨ 번호·산식·값 한 줄 구조가 세로선 인용 형태까지 얻어 "화면 = 근거 문서"가 창 안에서 시각적으로도 완결
- 산식 문구 단일 출처화(`FormulaStep.detailFormula`)로 정책 문구를 고칠 곳이 한 곳이 됨. 모임 규칙 설명력 유지
- Detector : advisory 6건, blocking 0
  - radius 999px 3건(`HandicapPolicy.vue:1151`, `HandicapDetailStep.vue:85`, `policy.css:119`) : 번호 원·알약, 의도된 원형. 오탐
  - `HandicapDetailStep.vue:87` 15px : 원문자 ①~⑨ 글리프 보정. 영향 미미
  - `policy.css:105` 1rem : 16px, 최소 기준 이상. 타입 램프 외 값이지만 사용성 문제 아님
  - `HandicapResultsTable.vue:1364` 인쇄 11px : DESIGN.md 예외로 문서화, 사용자 고정 결정. 감점 제외
- 코드 정독이 찾고 detector가 못 잡은 것 : 인쇄 시 Course Rating 미조회 상태(N1), 알약 빈 간격(N2). 모두 동작 순서·배치 문제라 정적 규칙 밖

## 4. 잘 된 점

- re4 지적 6건 전부를 각 원인 수준에서 처리 : 알약은 추정값 대신 실측, 산식 문구는 컴포넌트 하드코딩 대신 정책 정의로 이동, ⑨는 값·sub·라벨 세 곳을 같은 기준(`humanityOf`)으로 맞춤
- 접근성 배려 일관 : 펄스는 reduced-motion에서 JS·CSS 양쪽으로 끔(`HandicapResultsTable.vue:377, 1198-1203`), 640px 이상 터치 기기 44px 보장(`:1242-1249`)은 데스크톱 배치를 건드리지 않음
- 인쇄 근거 표만 이름 있는 가로 쪽(`@page pp-detail-landscape`)으로 분리해 본문 쪽 방향은 유지

## 5. P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | HandicapPolicy.vue:281-287, 24-29, 718 | (N1, 새 문제·회귀) Course Rating을 `<details>` 첫 열림 때 조회하도록 바꿈. `beforeprint`에서 `d.open = true` → `toggle` 이벤트는 비동기 작업으로 큐잉 → 조회 시작은 인쇄 레이아웃 이후. 7번 참고 표를 한 번도 안 연 채 인쇄하면 종이에 "불러오는 중"이 찍힘. 이전(진입 시 조회)에는 없던 문제. 주석(`:282`) "같은 경로로 조회한다"는 사실이나 결과가 인쇄에 안 실림. 2027 산정 미사용 참고값이라 영향은 작음 | /impeccable harden (결과 표 로드 완료 뒤 idle 시점 선조회, 또는 인쇄 시 미조회면 "화면에서 7번 참고 표를 열면 조회됨" 문구로 대체) | 아니오 |
| P3 | HandicapPolicy.vue:375, 878-880 | (N2) 수정 중 참조 버튼으로 다른 섹션(예: 5번)으로 가면 저장 줄은 1번 섹션 상자 안 sticky라 화면에 없는데, 알약은 여전히 `--save-bar-h`만큼 떠 있어 하단에 빈 간격. 기능 문제는 없고 시각 어색함. re4 이전 `:has` 방식에도 있던 동작 | /impeccable layout (IntersectionObserver로 저장 줄이 화면에 있을 때만 높이 반영) | 아니오 |
| P3 | HandicapResultsTable.vue:351-367 | (N3, 사소) `flashRow` 연속 호출 시 이전 `scrollend` 리스너(once)가 남아 다음 스크롤 종료에 이전 `start`도 실행, 타이머 참조 덮어씀. 대상이 늘 본인 행 하나라 화면상 차이는 거의 없음 | /impeccable harden (AbortController로 이전 리스너 해제) | 아니오 |

- P0 : 0건, P1 : 0건, P2 : 0건, P3 : 3건 (모두 새 문제)

## 6. 인지 부하·정서 흐름

- 체크리스트 실패 0개. re4의 작은 골짜기(① 단계 글자 층 두께) 해소 : 산식 줄이 인용 형태로 떨어져 값 줄과 시선이 섞이지 않음
- 선택지 4개 초과 지점 : 1024px 이상 정렬 머리글 9개(변동 없음). 375px은 4개
- 정점 : "내 줄 보기" → 스크롤 종료 직후 본인 행 펄스 → "나" 배지 + 보라 27년 기준. 도착 확인이 분명해짐
- 관리자 : 수정 중 상세 창이 "(입력 중)"으로 확정값과 구분. 저장 줄 높이가 늘어도 알약이 버튼을 가리지 않음

## 7. 페르소나 적신호

- **모임 회원(중장년, 375px)** : 적신호 없음. ① 문구 2줄, 산식 줄 세로선으로 읽는 순서 명확
- **모임 회원(종이로 보는 사람)** : 근거 표 11px 가로 쪽은 결정 사항. Course Rating 참고 표가 "불러오는 중"으로 찍힐 수 있음(N1)
- **관리자(연말 인간미 입력, 태블릿 가로)** : 44px 칸 보장으로 오터치 감소. 적신호 없음
- **Sam(보조기기)** : 산식 줄 "산식 :" sr-only 접두 유지, 펄스는 시각 전용이고 포커스 이동이 주 단서로 남음. 문제 없음

## 8. 38점 도달에 필요한 것 (다음 회차 고정 기준)

- 현재 39/40으로 38점 기준 충족. 다음 회차가 38점 아래로 내려가지 않으려면 아래를 유지·처리
  1. (10번 회복) 인쇄 시 Course Rating 미조회 상태가 종이에 찍히지 않게 : 선조회(결과 표 로드 뒤 idle) 또는 인쇄용 대체 문구 (N1)
  2. (3·8번 유지) "읽던 곳으로" 알약이 저장 줄이 화면에 있을 때만 그 높이만큼 뜨게 (N2)
  3. (1번 유지) `flashRow` 이전 리스너 해제로 연속 호출 시 타이머 꼬임 방지 (N3)
  4. (2·4번 유지) `FormulaStep.detailFormula`는 원문 상수 인용 방식 유지. 다른 단계에 창 전용 문구를 추가할 때도 원문 문자열을 포함해 만들 것
  5. (8번 유지) 산식 줄 세로선·sub 오른쪽 정렬 구분 유지, 새 단계 문구도 375px 2줄 이내
  6. (1·3번 유지) ⑨ 값·sub·라벨이 같은 `humanityOf` 기준을 쓰는 구조 유지
- 40점까지 남은 것 : 10번(1항)

Questions skipped: 서브에이전트 실행으로 사용자 질의 불가, 호출자 지시에 따라 보고서 파일로만 전달
