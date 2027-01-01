# impeccable audit · 월간 기록 (재감사 4차)

- 일자: 2027-01-01
- 대상: `src/pages/Monthly.vue`, `src/components/MonthlyTable.vue`, `src/components/AttendancePanel.vue`, `src/components/monthly/GroupBadge.vue`, `src/components/ui/Table.vue` (공용 `Alert.vue`·`RowDetailButton.vue`는 근거 확인용으로 참고)
- 감사자: 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용, 소스 수정 없음
- 방식: 코드 근거 판정. 로그인 필요 화면이라 렌더 실측(375px·640~767px·768px 캡처, 픽셀 대비) 미실시
- 이번 회차 변경(작업 트리 diff): `MonthlyTable.vue` 저장 확인 창에 "저장 시 스코어 삭제" 위험 줄·위험 확인 버튼 추가, 불참 보관 문구에 "저장 시 삭제" 추가, 읽기 모드 상세 버튼에 `compact-below="md"` 지정. `RowDetailButton.vue`에 `compactBelow` prop 신설
- 자동 검출기: `impeccable detect` 대상 5개 파일, 지적 0건. 정규식 규칙만 실행(요소 규칙은 .vue 미실행)이라 과소 집계 가능성 있음
- 하드코딩 색 grep(hex, `red-`·`blue-` 등 팔레트 클래스): 대상 파일 0건
- 테스트: `Monthly.test.ts`·`MonthlyTable.static.test.ts` 38건 통과
- 채점 기준: 3차 보고서(`re3-audit-월간.md`)에 P2 이슈 없음. P3 4건과 "20점까지 남은 것"(P3 1·3·4번)을 고정 기준으로 씀. 점수는 현재 코드 근거로 새로 매김
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 유휴 로그아웃(회원 3시간·관리자 30분), 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표의 세로 스크롤 상자(DESIGN.md 예외), 핸디 산식의 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 새 위험 줄은 색·굵기·"삭제" 글자 병행, 확인 버튼도 destructive 변형. 잔여는 v-if 삽입 재조회 배너 role=status 1곳(P3) |
| 2 | 성능 | 4 | 무거운 효과·레이아웃 반복 읽기 없음. `droppedScoreNames()`는 저장 버튼을 누를 때 1회만 계산 |
| 3 | 테마·토큰 | 4 | 하드코딩 색 0건. 새 위험 줄 `text-destructive`, 보관 문구 `text-warning` 모두 토큰 |
| 4 | 반응형 | 4 | 모든 조작 요소 24px 이상(AA 2.5.8). 640~767px 본인 줄(32px)과 다른 줄 상세 버튼(44px) 높이 차이는 새로 생긴 거친 부분(P3) |
| 5 | 구현 일관성 | 3 | 3차 지적(표 칸 덮어쓰기, 수작업 textarea, Alert warning 주입, offset 1px) 전부 그대로. 상세 버튼 분기점 변경이 본인 줄 버튼 상수와 어긋남 |
| **합계** | | **19/20** | **Excellent (소소한 다듬기)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 툴바 입력·선택·버튼 공용 컴포넌트 xs 유지, 결과조 배지 `GroupBadge.vue` 한 곳
  - 확인 창 공용화: 저장 요약·입력 폐기가 `askConfirm` 하나(`MonthlyTable.vue:633-636`), 위험 여부를 줄 타입(`ConfirmLine`)에서 파생(`:496`)해 버튼 변형과 줄 색이 따로 놀지 않음
  - 검출기 지적 0건
- 감점 요인
  - 공용 컴포넌트에 없는 규격을 화면 클래스 덮어쓰기로 메우는 패턴 4곳 그대로(3차와 동일)
  - 포커스 offset 규칙(2px) 이탈 2곳 그대로
  - 새로 생김: `RowDetailButton`에 `compactBelow` 분기점을 넘겼으나 같은 칸의 본인 줄 버튼 상수 `ATTENDANCE_BUTTON_CLASS`와 부모가 넘기는 `-my-2 sm:my-0`은 sm 기준으로 남음

## 요약

- 점수 19/20 (Excellent)
- 건수: P0 0 · P1 0 · P2 0 · P3 5 (기존 4, 신규 1)
- 고정 기준 판정(7항목): 해결 0 · 부분 0 · 미해결 7
- 이번 회차 변경은 고정 기준 항목을 건드리지 않음. 저장 시 기록 삭제 고지라는 별도 개선(데이터 손실 예방)은 잘 됐으나 점수 차원에서는 이미 4점인 영역
- 주요 잔여 문제
  1. 표 칸 규격 `CELL_SELECT_CLASS`·`sm:h-7` 덮어쓰기, 수작업 textarea `ring-offset-1`
  2. 재조회 실패 배너 v-if 삽입 role=status
  3. 640~767px 본인 줄과 다른 줄 이름 버튼 높이 불일치(신규)

## 고정 기준 판정표

| # | 항목(출처) | 판정 | 근거(파일:라인) |
|---|------------|------|-----------------|
| 3-P3-1 | 표 칸 공용 변형(`size="cell"`)·공용 Textarea(3차 P3 1번) | 미해결 | `MonthlyTable.vue:828` `CELL_SELECT_CLASS` 그대로, 사용처 `:1376, 1394`. 점수 칸 `sm:h-7` 덮어쓰기 `:1323`, ± 버튼 `h-11 sm:h-7` `:1331`. 사유 textarea 수작업 `:1611-1616`, `focus-visible:ring-offset-1`. `src/components/ui/`에 Textarea 없음 |
| 3-P3-2 | 재조회 실패 배너 v-if 삽입 role=status(3차 P3 2번) | 미해결 | `Monthly.vue:436-444` `<Alert v-if="reloadFailed">`, role 지정 없음 → `Alert.vue` 기본 변형이라 `role="status"`가 내용과 동시 삽입 |
| 3-P3-3 | 참석 선택 칸 포커스 offset 2px 통일(3차 P3 3번) | 미해결 | `AttendancePanel.vue:136` `focus-visible:ring-offset-1` 그대로 |
| 3-P3-4 | Alert `warning` 변형·하단 저장 줄 Button 크기 변형(3차 P3 4번) | 미해결 | `Monthly.vue:438` `border-warning-border bg-warning-surface` 주입, `Alert.vue` 변형은 default·destructive 둘뿐. 하단 저장 줄 `MonthlyTable.vue:1454, 1460` `min-h-11 sm:min-h-0` 덮어쓰기 |
| 20-1 | 20점 조건: P3 1번(공용 변형 추가) | 미해결 | 3-P3-1과 같음 |
| 20-2 | 20점 조건: P3 3번(offset 통일) | 미해결 | 3-P3-3과 같음. 수작업 textarea `:1616`도 offset 1px |
| 20-3 | 20점 조건: P3 4번(Alert warning·Button 크기 변형) | 미해결 | 3-P3-4와 같음 |

- 판정 집계: 해결 0 · 부분 0 · 미해결 7 (20-1~3은 3-P3-1·3·4와 같은 뿌리라 실질 4건)

## 상세 목록

| 등급 | 파일:라인 | 문제 | 권장 조치 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|-----------|
| P3 | src/components/MonthlyTable.vue:828, 1323, 1331, 1376, 1394, 1611-1616 | 표 칸 규격(모바일 44px·sm 28px, 좁은 좌우 여백)을 화면 상수·클래스 덮어쓰기로 처리. 수정 사유 textarea는 수작업에 `ring-offset-1`. 공용 Input·Select 규칙이 바뀌면 이 칸들만 빠짐(3차부터 이월) | `Input`·`Select`에 `size="cell"` 추가 후 상수 제거, 공용 `Textarea` 신설(Input과 같은 포커스·오류 규칙, offset 2px) | /impeccable polish | 예(Input.vue, Select.vue, Textarea 신설) |
| P3 | src/pages/Monthly.vue:436-444 | 재조회 실패 배너를 v-if로 삽입하며 role=status와 내용이 동시에 생김. iOS VoiceOver 등 일부 낭독기는 삽입과 동시 내용의 live 영역을 읽지 않음. "표가 이전 값일 수 있음"은 저장 완료 토스트에 없음(3차부터 이월) | 항상 있는 빈 live 영역에 문구만 넣거나, 배너는 `role="none"`으로 두고 저장 완료 토스트 설명에 재조회 실패를 덧붙임 | /impeccable harden | 부분(Alert.vue 기본 role 동작) |
| P3 | src/components/MonthlyTable.vue:666-667, 1228, 1231 · src/components/ui/RowDetailButton.vue:25 | (신규) 읽기 모드 상세 버튼은 `compact-below="md"`로 640~767px에서도 44px인데, 같은 이름 칸의 본인 줄 버튼 `ATTENDANCE_BUTTON_CLASS`는 `sm:min-h-8`(32px). 부모가 넘기는 `-my-2 sm:my-0`도 sm 기준이라 그 폭에서 상세 버튼이 음수 여백 없이 44px을 차지해 다른 줄만 약 12px 높아짐. 3차 1-3에서 맞춰 둔 두 버튼 규격이 다시 갈라짐. 둘 다 24px 이상이라 AA 위반은 아님 | 본인 줄 버튼 상수도 `md:min-h-8 md:my-0`으로 옮기고 부모 여백 클래스를 `-my-2 md:my-0`으로 통일. 또는 분기점을 `useCompactTable('md')` 값 하나에서 파생 | /impeccable adapt | 부분(RowDetailButton.vue 신규 prop) |
| P3 | src/components/AttendancePanel.vue:136 | 참석·미정·불참 선택 칸 포커스 `ring-offset-1`. DESIGN.md "ring-2 + offset 2px"와 불일치. 선택 테두리와 포커스 링이 1px 간격으로 붙어 보임(3차부터 이월) | `ring-offset-2`로 통일 | /impeccable polish | 아니오 |
| P3 | src/pages/Monthly.vue:438 · src/components/MonthlyTable.vue:1454, 1460 | Alert warning 색을 변형 없이 주입, 하단 저장 줄 버튼 `min-h-11 sm:min-h-0`으로 xs 높이 덮어쓰기. 다른 화면에서 같은 배너를 만들 때 복제 출발점(3차부터 이월) | `Alert`에 `warning` 변형(role 기본값 포함), `Button`에 하단 고정 줄용 크기(모바일 44px·sm xs) 추가 | /impeccable polish | 예(Alert.vue, Button.vue) |

## 반복 패턴

- 공용 컴포넌트에 변형이 없을 때 화면이 클래스 덮어쓰기로 해결: 표 칸, 하단 저장 줄 버튼, warning 배너, 사유 textarea. 3차에 이어 이번 회차에도 줄지 않음
- 반응형 분기점이 한 곳에서 파생되지 않음: 표의 compact 판정은 `useCompactTable('md')`(`:651`)인데 버튼 높이·음수 여백은 각 요소가 `sm`/`md` 문자열을 따로 가짐. 이번 `compactBelow` 추가로 sm·md가 한 칸 안에 섞임
- 포커스 offset 2px 이탈은 공용 컴포넌트를 거치지 않은 수작업 요소 2곳에서만 발생

## 잘된 점

- 데이터 손실 고지: 서버에 스코어가 있던 회원이 이번 저장으로 빠지면 확인 창 둘째 줄에 "저장 시 스코어 삭제 N명: 이름(사유)"를 오류색·굵게 표시하고 확인 버튼을 destructive로 바꿈(`MonthlyTable.vue:490-497, 505-536, 1588-1596`). 사유를 "불참 전환"·"스코어 지움"으로 나눠 실수 유형까지 알림. PRODUCT.md 원칙 4(저장 전 확인)와 맞음
- 색만으로 전달하지 않음: 위험 줄은 "삭제"라는 글자, 굵기, 색 세 가지 병행
- 보관 문구 정정: "보관 · 참석 시 복원 · 저장 시 삭제"(`:254`)로 보관이 편집 중에만 유효하다는 사실을 칸 아래 보이는 글자로 적음. `aria-describedby`로 참석 토글에 연결(`:1263, 1275`)
- 상태 안내 구조 유지: 저장 실패만 `role="alert"` 삽입(`:1429`), 나머지는 항상 있는 `aria-live="polite"` 한 곳(`:1433-1444`)
- 참석 패널: radiogroup + roving tabindex + 방향키, 선택을 색·체크 아이콘·굵기로 병행
- 가로 스크롤 표: `Table.vue` scroll일 때 `tabindex=0`·`role=region`·이름

## 참고(이슈로 계상하지 않음)

- 보관 문구가 길어짐: `max-w-28`(112px)·13px 칸에서 "스코어 85 보관 · 참석 시 복원 · 저장 시 삭제"가 3~4줄로 접혀 모바일 편집 표의 해당 줄이 높아짐. 불참 전환 직후에만 보이므로 감점하지 않음. 375px 렌더 확인 권장
- 편집 표 높이 `max-h-[calc(100dvh-13rem)]`: 저장 줄에 실패 사유+복구 문구+주의 문구가 동시에 뜨면 마지막 행이 저장 줄에 가릴 수 있음(3차 참고 사항 그대로). 로그인 세션 375px 렌더 확인 권장
- 확인 창 `li` key가 줄 글자라 같은 글자 두 줄이면 key 충돌 가능. 현재 줄 구성상 중복 없음

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

1. 표 칸 공용 변형: `Input`·`Select`에 `size="cell"`(모바일 44px·sm 28px·좁은 여백) 추가, `CELL_SELECT_CLASS`(`MonthlyTable.vue:828`)와 `sm:h-7` 덮어쓰기(`:1323, 1331`) 제거
2. 공용 `Textarea` 신설(Input과 같은 테두리·포커스 offset 2px·`aria-invalid` 오류 규칙) 후 사유 입력(`:1611-1616`) 교체
3. 포커스 offset 2px 통일: `AttendancePanel.vue:136`
4. `Alert`에 `warning` 변형 추가 후 `Monthly.vue:438` 클래스 주입 제거, 재조회 배너의 삽입형 role=status 정리(`role="none"` + 토스트 보완 또는 상시 live 영역)
5. `Button`에 하단 고정 줄 크기 변형 추가 후 `MonthlyTable.vue:1454, 1460` `min-h-11 sm:min-h-0` 제거
6. 이름 칸 버튼 분기점 통일: `ATTENDANCE_BUTTON_CLASS`(`:666-667`)와 부모 여백(`:1231`)을 `RowDetailButton compact-below="md"`와 같은 md 기준으로 맞춤
7. 검증: 로그인 세션 375px(편집 모드·불참 전환 보관 문구·저장 실패 상태)·700px(가로 휴대폰, 본인 줄과 다른 줄 높이)·768px 캡처

## 권장 명령 순서

1. [P3] `/impeccable harden` — 재조회 실패 배너의 v-if 삽입 role=status 정리
2. [P3] `/impeccable adapt` — 이름 칸 버튼 sm/md 분기점 통일
3. [P3] `/impeccable polish` — Input·Select `size="cell"`, 공용 Textarea, Alert warning 변형, Button 하단 줄 크기, 포커스 offset 2px 통일, 마지막 점검

렌더 실측 없이 코드로 판정함. 수정 후 로그인 세션으로 위 7번 폭·상태 캡처 확인 권장.
