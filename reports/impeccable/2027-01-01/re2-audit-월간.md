# impeccable audit · 월간 기록 (재감사 2차)

- 일자: 2027-01-01
- 대상: `src/pages/Monthly.vue`, `src/components/MonthlyTable.vue`, `src/components/AttendancePanel.vue`, `src/components/monthly/GroupBadge.vue`, `src/components/ui/Table.vue` (공용 `Input.vue`·`Select.vue`·`Alert.vue`·`RowDetailButton.vue`·`Layout.vue`는 근거 확인용으로 참고)
- 감사자: 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용, 소스 수정 없음
- 방식: 코드 근거 판정. 로그인 필요 화면이라 렌더 실측(375px·768px 캡처, 픽셀 대비)은 하지 않음
- 자동 검출기: `impeccable detect` 대상 7개 경로 결과 9건. 전부 `design-system-font-size` 13px 권고(MonthlyTable 7, Input 1, Select 1). 사용자 결정(최소 13px)이고 DESIGN.md 본문에도 명시된 값이라 오탐으로 처리
- 테스트: `Monthly.test.ts`·`MonthlyTable.static.test.ts` 34건 통과
- 채점 기준: 1차 보고서(`re1-audit-월간.md`)의 "18점 도달에 필요한 것" 목록을 고정 기준으로 사용. 점수는 현재 코드 근거로 새로 매김
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표의 세로 스크롤 상자(DESIGN.md 예외)

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | aria-describedby 끊김·중복 낭독 해소. 남은 것은 v-if로 삽입되는 role=status 2곳(P3) |
| 2 | 성능 | 4 | 라우트 지연 로딩, 무거운 효과 없음. 30명 규모라 행별 함수 재호출 비용 무시 가능 |
| 3 | 테마·토큰 | 4 | 재조회 배너 warning 토큰 전환, 하드코딩 색 0건(대상 파일 grep), 의미색 전부 토큰 |
| 4 | 반응형 | 4 | 모바일 편집 열 제목 고정 복구, 툴바 xs 통일. 태블릿 폭 본인 줄 버튼 터치 영역만 잔존(P3) |
| 5 | 구현 일관성 | 3 | index.css 인수인계 메모가 DESIGN.md 열 색 규칙과 반대, 표 칸 크기를 변형 대신 클래스 덮어쓰기, 사유 textarea 수작업 |
| **합계** | | **19/20** | **Excellent (소소한 다듬기)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 툴바·표 안 입력이 공용 컴포넌트로 이동: 날짜·새 골프장명 `Input size="xs"`(`MonthlyTable.vue:859-887`), 점수 `Input`(`:1210-1224`), 조·시상 `Select`(`:1267-1293`)
  - 결과조 배지 한 곳: `GroupBadge.vue`, 사용처 `MonthlyTable.vue:1044, 1278, 1302, 1396`
  - 의미색 토큰만 사용: `text-net-plus`·`text-net-minus`·`text-warning`·`bg-row-self`·`bg-group-first`. 팔레트 직접값(`blue-600`, `#hex`) 0건
  - 검출기 실질 지적 0건(13px 권고 9건은 사용자 결정)
- 감점 요인: 문서 두 곳(DESIGN.md vs index.css 메모)의 열 색 규칙 상충, 표 칸 규격이 공용 변형이 아니라 화면 상수(`CELL_SELECT_CLASS`)에 존재

## 요약

- 점수 19/20 (Excellent)
- 건수: P0 0 · P1 0 · P2 0 · P3 5
- 1차 고정 기준 8항목: 해결 5 · 부분 3 · 미해결 0
- 주요 잔여 문제
  1. `index.css:11-12` 인수인계 메모가 "기준핸디 주황, 당월·차월 핸디 파랑"으로 남아 DESIGN.md "나머지 열 무채색"과 반대
  2. 표 칸 규격을 `Input`/`Select` 변형 없이 클래스 덮어쓰기로 처리, 수정 사유 textarea는 여전히 수작업(ring-offset-1)
  3. 본인 줄 참석 버튼 `sm:min-h-0` → 640~767px 태블릿에서 글자 높이 터치 영역, RowDetailButton(32px)과도 불일치

## 1차 "18점 도달에 필요한 것" 판정표

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| 1-1 | 모바일 편집 모드 열 제목 고정 복구 | 해결 | `MonthlyTable.vue:1080-1082` 좁은 폭 편집 시 `maxHeightClass="max-h-[calc(100dvh-13rem)]"`, `Table.vue:13-17, 53-57` 상자 높이 제한 prop, `TableHead.vue` sticky top-0. DESIGN.md Don't 항목에 예외 문서화 |
| 1-2 | 툴바 입력 칸 높이 xs 통일 | 해결 | `Input.vue:22-38` `size="xs"`(h-8 / sm:h-7, Select·Button xs와 동일), 사용처 `MonthlyTable.vue:862, 883` |
| 1-3 | RowDetailButton 태블릿 터치 영역 md 기준 정렬 | 부분 | `RowDetailButton.vue:27` `sm:min-h-8`(32px)로 개선, AA 2.5.8 충족. md 정렬·44px은 아님. 같은 줄의 본인 참석 버튼은 `MonthlyTable.vue:590` `sm:min-h-0` 그대로 |
| 2-1 | 입력 칸 6곳 공용 `Input`/`Select` 흡수 | 부분 | 5곳 흡수(`:859, 879, 1210, 1267, 1285`). 크기 변형(`size="cell"`) 대신 `CELL_SELECT_CLASS`(`:746`)·`sm:h-7` 덮어쓰기(`:1220`). 사유 textarea(`:1503-1512`) 수작업·`ring-offset-1` 잔존 |
| 2-2 | 월 선택 비활성 사유 표기 정정 | 해결 | `Select.vue:24-25, 89` `disabledReason` 필드, `Monthly.vue:205-211` 지난 달 "기록 없음"·이후 달 "예정" |
| 2-3 | 조 배지 추출 | 해결 | `src/components/monthly/GroupBadge.vue` 신설, 복제 3곳 → 컴포넌트 4곳 사용 |
| 3-1 | 재조회 배너 warning 전환 | 해결 | `Monthly.vue:413-422` `border-warning-border bg-warning-surface`, `Alert` 기본 변형이라 `role="status"`(`Alert.vue:30`) |
| 3-2 | DESIGN.md 열 색 규칙 갱신 | 부분 | DESIGN.md "열 색 약속 Rule"은 "나머지 열 무채색"으로 갱신. `src/index.css:11-12` 인수인계 메모는 옛 규칙(주황·파랑) 그대로 |

- 참고(1차 P3 중 목록 밖 항목)
  - `aria-describedby` 끊김: 해결. `#monthly-score-hint`가 `invalidScoreNames`가 있는 동안 항상 존재하고 검증 문구도 같은 문단에 표시(`MonthlyTable.vue:1002-1008`, 참조 `:1219`)
  - 상단 role=status 중복 낭독: 해결. 상단 문단 role 제거, 낭독은 하단 `aria-live="polite"` 한 곳(`:1328-1339`)

## 상세 목록

| 등급 | 파일:라인 | 문제 | 권장 조치 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|-----------|
| P3 | src/index.css:11-12 | 인수인계 메모 "기준 핸디는 주황, 당월·차월 핸디와 Net 은 파랑"이 DESIGN.md "원점수·핸디·조 같은 나머지 열은 무채색"과 반대. 코드를 여는 다음 작업자가 먼저 읽는 곳이라 색을 잘못 되살릴 위험이 1차 지적 그대로 남음 | 메모를 DESIGN.md 규칙과 같은 문장으로 교체(Net만 부호 색, 나머지 무채색) | /impeccable document | 예(index.css) |
| P3 | src/components/MonthlyTable.vue:743-746, 1220, 1273, 1291, 1503-1512 | 표 칸 규격(모바일 44px·sm 28px, 좁은 좌우 여백)을 공용 변형 없이 화면 상수·클래스 덮어쓰기로 처리. 수정 사유 textarea는 수작업에 포커스 `ring-offset-1`(공용 Input·Select·DESIGN.md는 offset 2px) | `Input`·`Select`에 `size="cell"` 추가 후 상수 제거, 공용 `Textarea` 신설(Input과 같은 포커스·오류 규칙) | /impeccable polish | 예(Input.vue, Select.vue, Textarea 신설) |
| P3 | src/components/MonthlyTable.vue:590, 1127-1134, 1178-1185 | 본인 줄 이름·참석 버튼 `ATTENDANCE_BUTTON_CLASS`가 `sm:min-h-0`. `compact`는 md 미만이라 640~767px 태블릿 터치에서 글자 높이(약 20px). 같은 표의 RowDetailButton은 `sm:min-h-8`(32px)로 고쳐져 두 버튼 규격이 어긋남. 줄 간격 덕에 2.5.8 간격 예외는 충족 | `sm:min-h-0`을 `sm:min-h-8`로 맞추고 `-my-2 sm:my-0` 여백도 RowDetailButton과 동일하게 | /impeccable adapt | 아니오 |
| P3 | src/components/MonthlyTable.vue:986 · src/pages/Monthly.vue:414-422 | `role="status"` 요소를 v-if로 내용과 동시에 삽입(잠금 해제 사유 줄, 재조회 실패 배너). 삽입과 동시 내용은 일부 낭독기에서 읽히지 않음. 1차에서 고친 패턴이 새 자리에 재등장 | 항상 있는 빈 live 영역에 문구만 바꿔 넣거나, 사유 줄은 시각 안내로 두고 role 제거 | /impeccable harden | 부분(Alert.vue 기본 role 동작) |
| P3 | src/pages/Monthly.vue:62-67 | 주소 ?month= 오류 시 "없는 달" 토스트가 `destructive`. 실제로는 기본 달로 옮겨 정상 표시한 안내라 오류색이 과함(토스트 destructive의 낭독 우선순위도 높음) | 기본 변형 또는 warning 계열로 낮추기 | /impeccable clarify | 아니오 |

## 반복 패턴

- 공용 컴포넌트에 변형이 없을 때 화면이 클래스 덮어쓰기로 해결: 표 칸(`CELL_SELECT_CLASS`, `sm:h-7`), 하단 저장 줄 버튼(`min-h-11 sm:min-h-0`, `:1349, 1355`), 재조회 배너(Alert에 warning 변형 없이 클래스 주입). 지금은 일관되나 공용 규칙 변경 시 누락 지점
- "나" 배지 마크업이 한 파일 안에 2벌(`MonthlyTable.vue:1025, 1140`). GroupBadge와 같은 방식 추출 후보(P3 미만, 기록만)

## 잘된 점

- 모바일 편집 입력 흐름: 열 제목 고정 상자, Enter로 다음 회원 점수 칸 이동(`:258-269`), 터치 기기만 ± 부호 버튼(`:1225-1230`), 하단 고정 저장 줄 44px(`:1346-1359`)
- 상태 안내 정리: 저장 차단 사유는 저장 버튼 가까이 시각 안내, 낭독은 하단 polite 영역 하나, 저장 실패만 alert 삽입(`:991-1008`, `:1320-1344`)
- 주의·오류 구분: 재조회 실패·참석만 있고 스코어 없음은 warning(`Monthly.vue:416`, `MonthlyTable.vue:1342`), 저장 실패·범위 오류만 destructive
- 월 선택 사유 정확화로 지난 빈 달이 "(예정)"으로 보이던 오표기 제거, 다른 화면은 기본값 '예정' 유지로 영향 없음
- 참석 패널: radiogroup + roving tabindex + 방향키, 선택을 색·체크 아이콘·굵기로 병행, 미응답 저장 잠금(`AttendancePanel.vue:55-62, 122-156, 191`)
- 편집 표 높이 계산 확인: 헤더 h-14 + 하단 탭 h-14 + 안전 영역 최대 34px + 저장 줄 약 62px = 약 146px < 13rem(208px) 중 상자 제외분. iPhone 홈 인디케이터 기준 여유 거의 0이라 저장 줄이 두 줄 이상 늘어나면 마지막 행 일부가 가릴 수 있음. 렌더 확인 권장(이슈로 계상하지 않음)

## 권장 명령 순서

1. [P3] `/impeccable document` — index.css 인수인계 메모 열 색 문장을 DESIGN.md와 일치
2. [P3] `/impeccable adapt` — 본인 줄 참석 버튼 sm 터치 규격을 RowDetailButton과 통일
3. [P3] `/impeccable harden` — v-if 삽입 role=status 2곳 정리
4. [P3] `/impeccable clarify` — "없는 달" 토스트 색 낮추기
5. [P3] `/impeccable polish` — Input·Select `size="cell"`, 공용 Textarea, 마지막 점검

렌더 실측 없이 코드로 판정함. 수정 후 로그인 세션으로 375px(편집 모드 포함)·768px 캡처 확인 권장.
