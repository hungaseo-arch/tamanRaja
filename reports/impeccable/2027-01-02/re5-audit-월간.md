# impeccable audit · 월간 기록 (재감사 5차)

- 일자: 2027-01-02
- 대상: `src/pages/Monthly.vue`, `src/components/MonthlyTable.vue`, `src/components/AttendancePanel.vue`, `src/components/monthly/GroupBadge.vue`, `src/components/monthly/saveErrors.ts`(신규), `src/components/ui/Table.vue`. 근거 확인용 공용: `ui/Alert.vue`·`Button.vue`·`Input.vue`·`Select.vue`·`Textarea.vue`(신규)·`RowDetailButton.vue`·`Toaster.vue`
- 감사자: 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용, 소스 수정 없음
- 방식: 코드 근거 판정. 로그인 필요 화면이라 렌더 실측(375px·700px·768px 캡처, 픽셀 대비) 미실시
- 이번 회차 변경(작업 트리 diff 기준)
  - 공용 변형 신설: `Input`·`Select` `size="cell"`, `Button` `size="bar"`, `Alert` `variant="warning"`, 공용 `Textarea`
  - 재조회 실패: 상시 sr-only `role="status"` + 보이는 배너 `role="none"`·문구 `aria-hidden`, 저장 완료 토스트에 재조회 실패 덧붙임
  - 이름 칸 본인 줄 버튼·상세 버튼 분기점 md 통일, 참석 패널 포커스 offset 2px
  - 편집 표 높이: 고정 `13rem` 대신 저장 줄 실측 높이(`useResizeObserver`)로 계산
  - 보관 문구 축약, "불참 전환 N명 · 저장 시 스코어 삭제" 저장 줄 한 줄, 시상 미복원 안내, 확인 버튼 "삭제 포함 저장"
  - 저장 거절 사유 규칙을 `monthly/saveErrors.ts`로 분리(규칙 2건 추가)
- 자동 검출기: `impeccable detect` 6개 파일 지적 0건. 정규식 규칙만 실행(.vue 요소 규칙 미실행)이라 과소 집계 가능
- 하드코딩 색 grep(hex, 팔레트 클래스): 대상 파일 0건
- 테스트·타입: `Monthly.test.ts`·`MonthlyTable.static.test.ts` 56건 통과, `vue-tsc --noEmit` 통과
- 채점 기준: 4차 보고서(`2027-01-01/re4-audit-월간.md`)의 P3 5건 + "20점 도달에 필요한 것" 7항목 고정. 점수는 현재 코드로 새로 매김
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 유휴 로그아웃(회원 3시간·관리자 30분), 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자(DESIGN.md 예외), 핸디 산식 "26년 기준핸디" 약식 표기, 인쇄 전용 11px(DESIGN.md 예외)

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | 재조회 배너 live 영역 정리 완료. 단, 편집 표 참석 토글이 "불참" 상태에서 보이는 글자와 접근 이름("홍길동 참석")이 불일치 → 엄격 해석 시 WCAG 2.5.3(A) 위반(P2, 이번에 처음 지적, 기존부터 있던 코드) |
| 2 | 성능 | 4 | 무거운 효과 없음. 저장 줄 높이는 ResizeObserver 1개로 측정, 레이아웃 반복 읽기 없음 |
| 3 | 테마·토큰 | 4 | 하드코딩 색 0건. warning 배너가 변형(`Alert.vue:14`)으로 들어가 토큰 주입 제거 |
| 4 | 반응형 | 4 | 본인 줄·상세 버튼 md 분기 일치(`MonthlyTable.vue:712-713, 1276`). 편집 표 높이가 저장 줄 줄 수 변화를 따라감(`:685-699`). 모든 조작 요소 24px 이상 |
| 5 | 구현 일관성 | 4 | 4차 반복 패턴(공용 컴포넌트 덮어쓰기) 대부분 해소. 잔여는 표 칸 원시 버튼 2종 `h-11 sm:h-7`, DESIGN.md 미기재(P3) |
| **합계** | | **19/20** | **Excellent (소소한 다듬기)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 표 칸 규격이 화면 상수(`CELL_SELECT_CLASS`)에서 공용 변형(`Input.vue:41`, `Select.vue:54`)으로 이동. 사용처 `MonthlyTable.vue:1369, 1423, 1442`
  - 사유 입력이 공용 `Textarea`(offset 2px, `aria-invalid` 오류 테두리)로 교체(`:1665`)
  - 하단 저장 줄 버튼이 `size="bar"`(`Button.vue:25`) 사용, 덮어쓰기 제거(`:1506, 1513`)
  - 저장 거절 규칙이 `saveErrors.ts` 한 곳, 테스트로 서버 문장 고정
  - 검출기 지적 0건
- 감점 없음 사유: 잔여 항목이 원시 `<button>` 2곳과 문서 미반영으로 한정. 공용 컴포넌트를 화면에서 덮어쓰는 패턴은 남지 않음

## 요약

- 점수 19/20 (Excellent)
- 건수: P0 0 · P1 0 · P2 1 · P3 4
- 고정 기준 판정(12항목): 해결 9 · 부분 2 · 미해결 1
- 4차 지적은 사실상 정리됨. 점수를 막는 것은 이번에 새로 찾은 참석 토글 접근 이름 불일치(접근성)
- 주요 잔여 문제
  1. 참석 토글 "불참" 상태의 이름 불일치(2.5.3)
  2. 표 칸 원시 버튼(± 부호, 참석 토글)의 `h-11 sm:h-7` 수작업 규격
  3. 재조회 실패 알림 이중 낭독·문구 불일치("새로고침" vs "다시 불러오기")
  4. 새 공용 변형 4종 DESIGN.md 미기재

## 고정 기준 판정표

| # | 항목(출처) | 판정 | 근거(파일:라인) |
|---|------------|------|-----------------|
| 4-P3-1 | 표 칸 규격 덮어쓰기·수작업 textarea | 부분 | 해결: `CELL_SELECT_CLASS` 삭제, 점수 칸 `size="cell"`(`MonthlyTable.vue:1369`), 조·시상 `size="cell"`(`:1423, 1442`), 사유 `Textarea`(`:1665`). 미해결: ± 버튼 `h-11 sm:h-7` 그대로(`:1378`, 4차 지적 위치 `:1331`) |
| 4-P3-2 | 재조회 배너 v-if 삽입 role=status | 해결 | 상시 sr-only `role="status"`(`Monthly.vue:429`), 배너 `role="none"`(`:432`), 보이는 문구 `aria-hidden`(`:436`), 토스트 보완(`:406-410`). 부작용은 신규 P3로 따로 적음 |
| 4-P3-3 | 본인 줄 버튼·상세 버튼 sm/md 분기 불일치 | 해결 | `ATTENDANCE_BUTTON_CLASS` `-my-2 md:my-0 … min-h-11 md:min-h-8`(`MonthlyTable.vue:712-713`), 상세 버튼 부모 여백 `-my-2 md:my-0`(`:1276`), `RowDetailButton` `compact-below="md"` |
| 4-P3-4 | 참석 선택 칸 포커스 offset 1px | 해결 | `AttendancePanel.vue:136` `focus-visible:ring-offset-2` |
| 4-P3-5 | Alert warning 주입·저장 줄 버튼 덮어쓰기 | 해결 | `Alert.vue:14` warning 변형, `Monthly.vue:433` `variant="warning"`·클래스 주입 제거. `Button.vue:25` `bar`, `MonthlyTable.vue:1506, 1513` `min-h-11 sm:min-h-0` 제거 |
| 20-1 | Input·Select `size="cell"`, `CELL_SELECT_CLASS`·`sm:h-7` 제거 | 부분 | 4-P3-1과 같음. Input·Select는 완료, ± 버튼 `:1378` 남음 |
| 20-2 | 공용 Textarea 신설·사유 입력 교체 | 해결 | `ui/Textarea.vue`(offset 2px, `aria-invalid:border-destructive`, 모바일 16px), `MonthlyTable.vue:1665` |
| 20-3 | 포커스 offset 2px 통일 | 해결 | `AttendancePanel.vue:136`, 수작업 textarea 제거 |
| 20-4 | Alert warning 변형 + 재조회 배너 role 정리 | 해결 | 4-P3-2·4-P3-5와 같음 |
| 20-5 | Button 하단 줄 크기 변형 | 해결 | `Button.vue:25`, `MonthlyTable.vue:1506, 1513` |
| 20-6 | 이름 칸 버튼 분기점 md 통일 | 해결 | 4-P3-3과 같음 |
| 20-7 | 로그인 세션 375·700·768px 캡처 검증 | 미해결 | 이번 회차도 렌더 실측 기록 없음(감사자도 로그인 세션 없음) |

- 판정 집계: 해결 9 · 부분 2 · 미해결 1 (20-1·4-P3-1은 같은 뿌리라 실질 부분 1건)

## 상세 목록

| 등급 | 파일:라인 | 문제 | 권장 조치 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|-----------|
| P2 | src/components/MonthlyTable.vue:1305-1316 | (신규 지적, 기존 코드) 편집 표 참석 토글이 `aria-label="홍길동 참석"`·`aria-pressed`인데 보이는 글자는 상태에 따라 "참석"/"불참"으로 바뀜. "불참" 상태에서 보이는 글자가 접근 이름에 없음 → WCAG 2.5.3 Label in Name(A) 엄격 해석 시 위반. 음성 제어 사용자가 "불참 누르기"로 조작 불가. 관리자 전용·한 상태에서만 생겨 P2로 둠 | 보이는 글자를 이름에 포함: `aria-label` 제거 후 보이는 "참석"/"불참" + sr-only 회원명, 또는 `aria-pressed`를 빼고 "홍길동 참석 여부: 불참" 식 이름과 보이는 글자 일치. 토글 패턴을 유지하려면 보이는 글자를 "참석"으로 고정하고 상태는 체크 아이콘·색·굵기로 표시 | /impeccable harden | 아니오 |
| P3 | src/components/MonthlyTable.vue:1310, 1378 | 표 칸 원시 버튼 2종(참석 토글, ± 부호)이 `h-11 sm:h-7`을 직접 씀. Input·Select는 `size="cell"`로 옮겨졌으나 버튼 쪽 표 칸 규격은 공용 변형이 없어 규칙이 두 곳으로 갈림(4차 P3-1 잔여) | `Button`에 `size="cell"`(모바일 44px·sm 28px) 추가 후 두 버튼을 `Button`(또는 토글 전용 소형 컴포넌트)으로 교체 | /impeccable polish | 예(Button.vue) |
| P3 | src/pages/Monthly.vue:406-410, 429, 436 | (신규) 재조회 실패 시 sr-only status와 저장 완료 토스트(`Toaster.vue:18` status 영역)가 같은 내용을 동시에 낭독. 토스트는 "새로고침", 배너 버튼은 "다시 불러오기"로 다음 행동 용어 불일치(브라우저 새로고침으로 읽힘). 보이는 배너 문구가 `aria-hidden`이라 알림이 지나간 뒤 낭독기 사용자는 맥락 없는 "다시 불러오기" 버튼만 만남 | 토스트 문구를 "· 다시 불러오기 필요"로 통일. 배너 문구 `aria-hidden` 해제하고 sr-only 상태 영역에는 짧은 알림만, 또는 버튼에 `aria-describedby`로 배너 문구 연결 | /impeccable clarify | 부분(Toaster 공용 live 영역) |
| P3 | DESIGN.md:166-182 | (신규) 새 공용 변형 4종(`Input`·`Select` `size="cell"`, `Button` `size="bar"`, `Alert` `variant="warning"`, `Textarea`)이 DESIGN.md Components 절에 없음. "화면마다 h-7/h-8을 덮어쓰지 않음" 규칙의 대안이 문서에 없어 다른 화면이 다시 덮어쓰기로 출발할 수 있음. `Table.vue:13` 주석 예시도 옛 `max-h-[calc(100dvh-13rem)]` 그대로 | Inputs·Buttons 절에 cell·bar 규격, Alerts 절에 warning(role 기본 status), Textarea 한 줄 추가. Table.vue 주석 예시를 `max-h-(--monthly-table-max-h)`로 갱신 | /impeccable document | 예(DESIGN.md, Table.vue) |
| P3 | (검증) | 로그인 세션 렌더 실측 없음. 저장 줄 실측 높이 기반 표 상자(`MonthlyTable.vue:685-699`), 보관·시상 미복원 문구 줄바꿈(`:1319-1323`), 700px 이름 칸 높이가 코드로만 판정됨 | 375px(편집·불참 전환·저장 실패+주의 3줄)·700px·768px 캡처 | /impeccable audit | 아니오 |

## 반복 패턴

- 공용 변형이 없을 때 화면이 규격을 직접 적는 패턴: Input·Select·Alert·Textarea·저장 줄 Button은 해소. 표 칸 버튼만 남음
- 접근 이름을 `aria-label`로 덮으면서 보이는 글자와 어긋나는 패턴: 참석 토글 1곳 확인. 상세 버튼(`RowDetailButton` "홍길동 상세 보기" ⊃ 보이는 "홍길동")은 일치해 문제없음
- 같은 사건을 두 live 영역이 알리는 패턴: 재조회 실패 1곳

## 잘된 점

- 재조회 실패 알림 구조: 상시 존재하는 빈 status 영역에 문구만 넣는 방식으로 iOS VoiceOver 누락 문제 해결(`Monthly.vue:429`)
- 편집 표 높이: 저장 줄이 실패 사유·주의 문구로 1~4줄로 변해도 ResizeObserver로 실제 높이를 빼서 마지막 회원 줄이 가리지 않음. 재기 전 기본값 4rem, 안전 영역 포함(`MonthlyTable.vue:685-699`)
- 데이터 손실 고지 강화: 확인 버튼 문구 "삭제 포함 저장"(`:523`)으로 색 외 글자로도 위험 구분. 저장 줄에 "불참 전환 N명 · 저장 시 스코어 삭제"(`:1501-1503`)를 모아 좁은 칸 문구는 짧게 유지
- 시상 미복원 안내(`:266, 320`): 참석 복원 시 시상이 다른 회원에게 가 있으면 조용히 넘기지 않고 칸 아래 글자로 알림, 재지정 시 자동 해제(`:431`)
- 저장 거절 규칙 분리(`saveErrors.ts`)와 서버 문장 기반 테스트 고정
- 읽기 모드 Net·차월 핸디·스코어 표시 조건을 `isPresent(row)`로 통일해 서버 규칙(참석 또는 스코어 있음)과 일치

## 참고(이슈로 계상하지 않음)

- 이름 칸 텍스트 버튼(`ATTENDANCE_BUTTON_CLASS`, `RowDetailButton`, "자동 계산으로 되돌리기" `:1145`)은 포커스 링 offset 0. 밑줄 텍스트 버튼이라 링이 글자에 붙는 의도로 보고 감점하지 않음. DESIGN.md에 "텍스트 버튼은 offset 0" 예외를 적어 두면 다음 감사에서 논란 없음
- `Textarea` 오류 표시는 `aria-invalid:` 변형, `Input`은 prop 기반. 결과 같음. DESIGN.md "Error: border-destructive bg-destructive/10" 중 배경색은 Input·Textarea 모두 미적용(기존부터)
- `Button size="bar"` 모바일 44px에 글자 13px. 툴바 xs와 같은 글자 크기라 감점하지 않음
- `heldScoreCount`는 서버 저장 여부와 무관하게 보관 중인 스코어를 셈. 방금 입력한(서버에 없던) 스코어도 "저장 시 스코어 삭제"로 표시되나 실제로 입력값이 사라지는 것은 맞아 문제 삼지 않음

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

1. 참석 토글 이름 일치(`MonthlyTable.vue:1305-1316`): "불참" 상태에서도 보이는 글자가 접근 이름에 포함되도록 수정(2.5.3). 이 항목이 접근성 4점의 조건
2. 표 칸 버튼 공용 규격: `Button size="cell"` 추가 후 참석 토글(`:1310`)·± 버튼(`:1378`)의 `h-11 sm:h-7` 제거
3. 재조회 실패 알림 정리: 토스트 "새로고침" → "다시 불러오기" 용어 통일(`Monthly.vue:409`), 이중 낭독 제거, 배너 문구를 버튼과 연결(`:436`)
4. DESIGN.md Components 절에 cell·bar·Alert warning·Textarea 규격 기재, `Table.vue:13` 주석 예시 갱신
5. 검증: 로그인 세션 375px(편집 모드·불참 전환 보관 문구·시상 미복원 문구·저장 실패+주의 문구 동시 표시 시 마지막 줄 가림 여부)·700px(본인 줄·다른 줄 높이)·768px 캡처. 가능하면 VoiceOver로 재조회 실패 알림 1회 낭독 확인

## 권장 명령 순서

1. [P2] `/impeccable harden` — 참석 토글 접근 이름과 보이는 글자 일치
2. [P3] `/impeccable clarify` — 재조회 실패 토스트·배너 문구 통일, 이중 낭독 정리
3. [P3] `/impeccable polish` — Button `size="cell"` 추가, 표 칸 원시 버튼 교체
4. [P3] `/impeccable document` — 새 공용 변형 DESIGN.md 기재
5. [P3] `/impeccable polish` — 로그인 세션 캡처로 최종 점검

렌더 실측 없이 코드로 판정함. 수정 후 로그인 세션으로 위 5번 폭·상태 캡처 확인 권장.
