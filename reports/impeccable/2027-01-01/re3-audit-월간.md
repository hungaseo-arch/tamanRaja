# impeccable audit · 월간 기록 (재감사 3차)

- 일자: 2027-01-01
- 대상: `src/pages/Monthly.vue`, `src/components/MonthlyTable.vue`, `src/components/AttendancePanel.vue`, `src/components/monthly/GroupBadge.vue`, `src/components/ui/Table.vue` (공용 `Input.vue`·`Select.vue`·`Alert.vue`·`RowDetailButton.vue`, `src/index.css` 메모는 근거 확인용으로 참고)
- 감사자: 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용, 소스 수정 없음
- 방식: 코드 근거 판정. 로그인 필요 화면이라 렌더 실측(375px·768px 캡처, 픽셀 대비) 미실시
- 자동 검출기: `impeccable detect` 대상 5개 파일, 지적 0건. 정규식 규칙만 돌았고 요소 규칙(작은 글자·저대비)은 .vue에서 미실행이라 과소 집계 가능성 있음
- 테스트: `Monthly.test.ts`·`MonthlyTable.static.test.ts` 38건 통과
- 채점 기준: 2차 보고서(`re2-audit-월간.md`)는 19점이라 "18점 도달에 필요한 것" 절이 없음. 대신 2차의 1차 기준 판정표 중 해결되지 않은 항목(1-3, 2-1, 3-2)과 2차 P3 5건을 고정 기준으로 씀. 점수는 현재 코드 근거로 새로 매김
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 유휴 로그아웃(회원 3시간·관리자 30분), 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표의 세로 스크롤 상자(DESIGN.md 예외), 핸디 산식의 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 잠금 해제 사유 줄 role 제거, 본인 참석 버튼 sm 32px. 남은 것은 v-if로 삽입되는 재조회 배너 role=status 1곳(P3) |
| 2 | 성능 | 4 | 무거운 효과·레이아웃 반복 읽기 없음. 행별 `attendanceLabel()` 중복 호출은 30명 규모라 무시 가능 |
| 3 | 테마·토큰 | 4 | 대상 파일 하드코딩 색 0건(grep), 의미색 전부 토큰(`text-net-plus`·`text-warning`·`bg-row-self`·`bg-group-first`). index.css 메모도 DESIGN.md와 일치 |
| 4 | 반응형 | 4 | 모바일 편집 열 제목 고정 유지, 툴바 xs 통일, 본인 줄 버튼과 RowDetailButton 규격 일치 |
| 5 | 구현 일관성 | 3 | 표 칸 규격이 공용 변형 없이 클래스 덮어쓰기, 사유 textarea·참석 선택 칸 포커스 offset 1px(규칙은 2px), 재조회 배너 warning을 Alert 변형 없이 주입 |
| **합계** | | **19/20** | **Excellent (소소한 다듬기)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 툴바 입력·선택·버튼 모두 공용 컴포넌트 xs: `MonthlyTable.vue:892-915`(날짜·골프장·새 골프장명), `:1004-1024`(연·월 선택)
  - 결과조 배지 한 곳: `GroupBadge.vue`, 사용처 `MonthlyTable.vue:1114, 1364, 1390, 1483`
  - 열 색 규칙 문서 두 곳 일치: `index.css:11-12` "원점수·핸디·조 같은 나머지 열은 무채색" = DESIGN.md "열 색 약속 Rule"
  - 검출기 지적 0건
- 감점 요인: 공용 컴포넌트에 없는 규격(표 칸, 하단 저장 줄 44px, warning 배너)을 화면이 클래스로 덮어써 해결하는 패턴이 4곳 남음. 포커스 offset 규칙 어긋남 2곳

## 요약

- 점수 19/20 (Excellent)
- 건수: P0 0 · P1 0 · P2 0 · P3 4
- 고정 기준 판정(8항목): 해결 5 · 부분 2 · 미해결 1
- 주요 잔여 문제
  1. 표 칸 규격 `CELL_SELECT_CLASS`·`sm:h-7` 덮어쓰기와 수작업 textarea(`ring-offset-1`) 그대로
  2. 재조회 실패 배너가 v-if로 role=status와 내용을 동시에 삽입
  3. 참석 선택 칸(AttendancePanel) 포커스 `ring-offset-1`, DESIGN.md의 offset 2px와 불일치(새로 확인)

## 고정 기준 판정표

| # | 항목(출처) | 판정 | 근거(파일:라인) |
|---|------------|------|-----------------|
| 1-3 | RowDetailButton·본인 줄 버튼 태블릿 터치 영역 정렬(1차, 2차 부분) | 해결 | `MonthlyTable.vue:646-647` `ATTENDANCE_BUTTON_CLASS`가 `min-h-11 sm:min-h-8`, `-my-2 sm:my-0`. `RowDetailButton.vue` `min-h-11 sm:min-h-8`과 같은 규격. 640~767px에서도 32px, AA 2.5.8 충족 |
| 2-1 | 입력 칸 공용 `Input`/`Select` 흡수 + 크기 변형(1차, 2차 부분) | 부분 | 표 안 점수·조·시상은 공용 컴포넌트 사용(`:1291-1306, 1349-1375`). 단 `size="cell"` 변형 없이 `CELL_SELECT_CLASS`(`:808`)·`sm:h-7`(`:1303`) 덮어쓰기 유지 |
| 3-2 | DESIGN.md·index.css 열 색 규칙 일치(1차, 2차 부분) | 해결 | `src/index.css:11-12` 메모가 "Net 부호 색, 나머지 열 무채색"으로 갱신 |
| P3-1 | index.css 인수인계 메모 정정(2차) | 해결 | 위 3-2와 같음 |
| P3-2 | 표 칸 공용 변형·공용 Textarea(2차) | 미해결 | `MonthlyTable.vue:808, 1303` 덮어쓰기 그대로. 사유 textarea `:1588-1597` 수작업, `focus-visible:ring-offset-1` |
| P3-3 | 본인 줄 참석 버튼 sm 터치 규격(2차) | 해결 | `MonthlyTable.vue:646-647`, 사용처 `:1208, 1266` |
| P3-4 | v-if 삽입 role=status 2곳(2차) | 부분 | 잠금 해제 사유 줄은 role 없는 시각 안내로 바뀜(`MonthlyTable.vue:1052-1055`). 재조회 배너는 `Monthly.vue:436-444` `<Alert v-if="reloadFailed">`, 기본 변형이라 `role="status"`(`Alert.vue:27`) 그대로 |
| P3-5 | "없는 달" 토스트 destructive 과함(2차) | 해결 | `Monthly.vue:63-66` variant 지정 없음(기본 변형) |

- 판정 집계: 해결 5 · 부분 2 · 미해결 1 (1-3·3-2·P3-1·P3-3·P3-5 해결, 2-1·P3-4 부분, P3-2 미해결). 2-1과 P3-2는 같은 뿌리

## 상세 목록

| 등급 | 파일:라인 | 문제 | 권장 조치 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|-----------|
| P3 | src/components/MonthlyTable.vue:808, 1303, 1356, 1374, 1588-1597 | 표 칸 규격(모바일 44px·sm 28px, 좁은 좌우 여백)을 공용 변형 없이 화면 상수·클래스 덮어쓰기로 처리. 수정 사유 textarea는 수작업에 `ring-offset-1`(공용 Input·DESIGN.md는 offset 2px). 공용 규칙이 바뀌면 이 칸들만 빠짐 | `Input`·`Select`에 `size="cell"` 추가 후 상수 제거, 공용 `Textarea` 신설(Input과 같은 포커스·오류 규칙) | /impeccable polish | 예(Input.vue, Select.vue, Textarea 신설) |
| P3 | src/pages/Monthly.vue:436-444 | 재조회 실패 배너를 v-if로 삽입하면서 role=status와 내용이 동시에 생김. 일부 낭독기(특히 iOS VoiceOver)는 삽입과 동시 내용의 live 영역을 읽지 않음. 저장 완료 토스트와 같은 시점이라 놓쳐도 토스트가 일부 대신하나, "표가 이전 값일 수 있음"은 토스트에 없음 | 항상 있는 빈 live 영역에 문구만 넣거나, 배너는 `role="none"`으로 두고 저장 완료 토스트 설명에 재조회 실패를 덧붙임 | /impeccable harden | 부분(Alert.vue 기본 role 동작) |
| P3 | src/components/AttendancePanel.vue:136 | 참석·미정·불참 선택 칸 포커스 `focus-visible:ring-offset-1`. DESIGN.md Buttons·Inputs "ring-2 + offset 2px"와 불일치. 선택 상태 테두리(`border-primary`)와 포커스 링이 1px 간격이라 키보드 포커스와 선택 표시가 붙어 보임 | `ring-offset-2`로 통일 | /impeccable polish | 아니오 |
| P3 | src/pages/Monthly.vue:436-438 · src/components/MonthlyTable.vue:1434, 1440 | 공용 컴포넌트 변형 부재를 클래스 주입으로 메움: 재조회 배너 warning 색(`border-warning-border bg-warning-surface`)을 Alert 변형 없이 주입, 하단 저장 줄 버튼 `min-h-11 sm:min-h-0`으로 xs 높이 덮어쓰기. 현재는 일관되나 다른 화면에서 같은 warning 배너를 만들 때 복제 출발점 | `Alert`에 `warning` 변형, `Button`에 하단 고정 줄용 크기(모바일 44px·sm xs) 추가 | /impeccable polish | 예(Alert.vue, Button.vue) |

## 반복 패턴

- 공용 컴포넌트에 변형이 없을 때 화면이 클래스 덮어쓰기로 해결: 표 칸, 하단 저장 줄 버튼, warning 배너, 사유 textarea. 2차와 같은 패턴이며 이번 회차에서 줄지 않음
- 포커스 offset 규칙(2px) 이탈이 수작업 요소 2곳(textarea, 참석 선택 칸)에 있음. 공용 컴포넌트를 거치지 않은 요소에서만 발생
- "나" 배지 마크업 2벌(`MonthlyTable.vue:1091, 1214-1217`). GroupBadge 방식 추출 후보(기록만, 감점 없음)

## 잘된 점

- 2차 지적 5건 중 3건 완전 해결, 1건 절반 해결. 특히 본인 줄 버튼과 상세 버튼 규격 통일로 태블릿 폭 터치 영역 불일치 해소
- 상태 안내 구조 유지: 저장 차단 사유는 저장 버튼 가까이 시각 안내(`:1061-1073`), 낭독은 하단 `aria-live="polite"` 한 곳(`:1413-1424`), 저장 실패만 `role="alert"` 삽입(`:1409`)
- 주의·오류 구분: 재조회 실패·참석만 있고 스코어 없음·잠금 해제 아이콘은 warning, "없는 달"은 기본 토스트, 저장 실패·범위 오류만 destructive
- 모바일 편집 입력 흐름: 열 제목 고정 상자(`:1156-1161`), Enter로 다음 회원 칸 이동, 터치 기기만 ± 부호 버튼(`:1308-1314`), 하단 고정 저장 줄 44px
- 참석 패널: radiogroup + roving tabindex + 방향키, 선택을 색·체크 아이콘·굵기로 병행, 미응답 저장 잠금(`AttendancePanel.vue:55-62, 125-157, 187`)
- 가로 스크롤 표의 키보드 접근: `Table.vue` scroll일 때 `tabindex=0`·`role=region`·이름, 오른쪽 가려진 열 그라데이션 힌트

## 참고(이슈로 계상하지 않음)

- 편집 표 높이 `max-h-[calc(100dvh-13rem)]`: 헤더·하단 탭·안전 영역·저장 줄 합이 약 146px로 208px 안이지만, 저장 줄에 실패 사유+복구 문구+주의 문구가 동시에 뜨면 줄이 3~4줄로 늘어 마지막 행이 저장 줄에 가릴 수 있음. 로그인 세션 375px 렌더 확인 권장
- 18점 이상이라 "18점 도달에 필요한 것" 절 생략. 20점까지 남은 것은 구현 일관성 1점: 위 P3 중 1·4번(공용 변형 추가)과 3번(offset 통일)

## 권장 명령 순서

1. [P3] `/impeccable harden` — 재조회 실패 배너의 v-if 삽입 role=status 정리
2. [P3] `/impeccable polish` — Input·Select `size="cell"`, 공용 Textarea, Alert warning 변형, 포커스 offset 2px 통일, 마지막 점검

렌더 실측 없이 코드로 판정함. 수정 후 로그인 세션으로 375px(편집 모드·저장 실패 상태 포함)·768px 캡처 확인 권장.
