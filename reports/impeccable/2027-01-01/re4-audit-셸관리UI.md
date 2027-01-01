# re4 audit · 앱 셸·로그인·관리 UI (2027-01-01)

- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts (+ 토큰 확인용 src/index.css, DESIGN.md)
- 감사자: 이번 수정에 참여하지 않은 독립 감사. 읽기 전용
- 방식: 작업 트리 diff(미커밋 변경 포함) 정독 + impeccable detect 정적 스캔 + 관련 정적 테스트 실행
  - 정적 스캔(49개 파일, regex): 안티패턴 0건, 권고 0건. regex 한정이라 대비·작은 글자 규칙은 미실행
  - 테스트: src/components/ui·Login·session·mobileShell·myProfileYear 등 7개 파일 78건 통과
  - 렌더 실측: 미실행. 관리 화면은 세션 없이 렌더 불가 → 코드 근거로 판정
- 채점 기준: re3 P3 이슈 5건 + "19점 이상에 필요한 것" 목록 고정. 점수는 현재 코드로 독립 채점
- 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 회원 3h·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자(DESIGN.md 예외), 핸디 산식 "26년 기준핸디" 약식 표기
- 참고: re3 에는 P2 이슈가 없어(P2 0건) P3 전부와 "19점 이상" 목록을 기준으로 삼음

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 상세 버튼 이름 중복 해소(AdminMembers.vue:730). 계정 버튼 aria-label 이 보이는 글자("이름 / 참석 응답")로 시작해 2.5.3 충족(Layout.vue:159,164-165). AA 위반 없음 |
| 2 | 성능 | 4 | 라우트 지연 로딩 유지, 새 회귀 없음. 추가된 watch·computed 는 가벼움 |
| 3 | 테마·토큰 | 4 | 대상 범위 직접 색값 0건, 탐지기 0건. DESIGN.md `--overlay` 미기재만 잔존(P3) |
| 4 | 반응형 | 3 | 넓은 화면 관리 버튼 막힘 사유 여전히 title 전용(AdminMembers.vue:768-797). 375px 관리 표 실측 없음 |
| 5 | 구현 일관성 | 3 | 로고 이모지 3곳, Select 주석 드리프트 잔존. 새로 PIN 저장 중 잠금이 강제 변경 창에만 적용되고 계정 창 로그아웃에는 빠짐 |
| **합계** | | **18/20** | **Excellent (마무리만 남음)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 모달 전부 Dialog 하나를 거침. 이번 회차에 PIN 저장 중 `busy` 전달 경로 추가(PinChangeForm.vue:33-34 → LoginModal.vue:86, App.vue:223-225)
  - 문구 정리 일관: "세션 만료" → "로그인 만료"(AdminLogs.vue:71, useAuth.ts:137), 조사 띄어쓰기 정리, 통신 실패 문구 한 벌 상수화(useAuth.ts:114)
  - 로그인 통신 실패 문구에서 근거 없는 "시도 횟수 차감 없음" 단정 제거(useAuth.ts:104-105)
  - 정적 탐지기 안티패턴·권고 0건
- 감점 요인: 로고 이모지, 넓은·좁은 화면 막힘 사유 노출 방식 불일치, 저장 중 잠금 적용 범위 불일치

## 이전 목록 판정표 (re3 P3 5건 + "19점 이상에 필요한 것")

| # | re3 항목 | 판정 | 근거(파일:라인) |
|---|----------|------|-----------------|
| 1 | (P3·반응형) 넓은 화면 관리 버튼 막힘 사유 글자 노출 | 미해결 | AdminMembers.vue:768,778,786,794 여전히 `:disabled` + `:title` 전용. 좁은 화면 메뉴(613-633)만 hint 글자 |
| 2 | (P3·접근성) 상세 버튼 이름 중복 "○○ 상세 상세 보기" | 해결 | AdminMembers.vue:730 `:label="row.name"`. RowDetailButton.vue:33 와 합쳐 "홍길동 상세 보기" |
| 3 | (P3·반응형) 375px 관리 표 렌더 실측, 휴면 줄 여유 | 미해결 | 이번 회차도 세션 없어 실측 불가. AdminMembers.vue:741-743 휴면 줄 nowrap 그대로 |
| 4 | (P3·접근성) 토스트 닫기 `×` opacity-70 | 미해결 | Toaster.vue:57 그대로 |
| 5 | (P3·묶음) 로고 이모지 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 `🏌️` |
| 5 | (P3·묶음) DESIGN.md Colors 절 `--overlay` 기재 | 미해결 | DESIGN.md 에 `overlay` 검색 0건 |
| 5 | (P3·묶음) Select.vue:24 주석 "없으면 '예정'" | 미해결 | Select.vue:24 주석 그대로, 91행 실제 기본값 '선택 불가' |

- 해결 1 / 미해결 6. 점수 변동 요인인 반응형(1·3)·구현 일관성(5) 항목이 남아 점수 유지

## 요약

- 점수 18/20 (Excellent), re3 와 동일
- 건수: P0 0 · P1 0 · P2 0 · P3 6
- 이번 회차 변경은 문구·저장 중 잠금·터치 영역(RowDetailButton `compactBelow`) 위주. 동작 회귀 없음
- 상위 문제
  1. 넓은 화면 관리 버튼 막힘 사유가 title 뿐(키보드·태블릿 터치에서 안 보임)
  2. 계정 창에서 PIN 저장 중에도 로그아웃 버튼이 눌림(강제 변경 창과 처리 불일치)
  3. 375px 관리 표 렌더 실측 부재
  4. 로고 이모지·토스트 `×` 흐림·문서 드리프트

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|-----------|------|-----------|-----------|
| P3 | src/pages/AdminMembers.vue:763-806 | sm 이상에서 막힌 버튼(본인 잠금, 관리자 최소 인원) 사유가 `title` 에만 있음. disabled 버튼은 포커스 불가라 키보드·태블릿 터치 관리자는 사유 확인 불가. 좁은 화면 메뉴는 hint 로 노출해 폭에 따라 정보 수준이 갈림 | /impeccable clarify | 아니오 |
| P3 (신규) | src/components/LoginModal.vue:92-95,80-84 | PIN 저장 중 `busy` 로 X·Esc 닫기는 막지만 이름 줄 로그아웃 버튼은 그대로 활성. 누르면 `isOpen=false`(Dialog busy 는 사용자 닫기만 막음) → 폼 해제 → 저장 결과를 못 본 채 로그아웃. App.vue:225 강제 변경 창은 `:disabled="forcedPinSaving"` 으로 막아 처리 불일치. 참석 저장 중(`savingAttendance`)도 같은 경로 | /impeccable harden | 아니오 |
| P3 | src/pages/AdminMembers.vue:741-743 | 좁은 화면 회원 표 휴면 줄("휴면 2026년 3월~", nowrap) 폭 여유 약 0px 추정. 긴 이름과 겹치면 가로 넘침 가능. 렌더 실측 필요 | /impeccable adapt | 아니오 |
| P3 | src/components/ui/Toaster.vue:57 | 오류 토스트 닫기 `×` opacity-70 → 흰 글자/빨강 약 3.1:1. 아이콘으로 보면 1.4.11 통과, 18px 글자로 보면 4.5 미달 | /impeccable polish | 예 (전역 토스트) |
| P3 (신규) | src/composables/useAuth.ts:124-127 | 임시 PIN 안내 분기를 화면 라벨 문자열 `oldLabel === '임시 PIN'` 비교로 판단. App.vue:223 라벨 문구를 바꾸면 안내가 조용히 빠짐. `mode: 'forced'` 같은 의미 인자나 상수 공유 권장 | /impeccable harden | 예 (PinChangeForm 두 곳) |
| P3 | src/components/Layout.vue:117, src/pages/Login.vue:39, src/pages/NotFound.vue:17, DESIGN.md(Colors 절), src/components/ui/Select.vue:24 | (묶음) 로고 이모지 🏌️ 라 OS마다 그림·색 상이. DESIGN.md 에 `--overlay` 토큰 미기재. Select.vue:24 주석이 91행 실제 기본값과 불일치 | /impeccable polish | 일부 (셸 3곳·디자인 문서·Select) |

- 새로 생긴 문제: 2건(로그아웃 저장 중 잠금 누락, 라벨 문자열 분기). 둘 다 드문 경로·유지보수 위험 수준이라 P3

## 패턴·구조적 문제

- 같은 규칙을 두 곳에 적용할 때 한 곳만 따라오는 경향 유지
  - 막힘 사유: 좁은 화면 hint ↔ 넓은 화면 title
  - 저장 중 잠금: 강제 변경 창 로그아웃 잠금 ↔ 계정 창 로그아웃 미잠금
  - 문서: 토큰 추가 ↔ DESIGN.md·주석 미갱신
- 남은 결함은 전부 P3. 동작 결함 없음

## 잘 된 점

- RowDetailButton 에 `compactBelow` 추가로 가로 휴대폰(640~767px)에서도 44px 유지. Tailwind 가 읽도록 클래스 문자열을 그대로 둔 처리(RowDetailButton.vue:24-25)와 정적 테스트(myProfileYear.test.ts:144-145) 동반
- PinChangeForm 이 `busy` 를 내보내고 해제 시 `false` 를 보장(PinChangeForm.vue:33-34). 저장 중 창 닫힘 방지가 부품 수준에서 가능해짐
- 통신 실패 문구가 확인 불가능한 사실(시도 횟수 차감 없음)을 단정하지 않도록 정정
- 휴면 회원이 로그인 명단에서 이름을 못 찾는 경우 안내 줄 추가(LoginForm.vue:198-201)
- 휴면 해제 되돌리기 토스트 15초로 연장(AdminMembers.vue:456-457). 토스트는 포커스·마우스 시 멈춤(Toaster.vue:32-35)
- 대상 범위 직접 색값 0건, 탐지기 권고 0건 유지

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

- 반응형 3→4
  - 넓은 화면 관리 버튼 막힘 사유를 글자로 노출(AdminMembers.vue:763-806). 예: `aria-disabled` + `aria-describedby` 로 사유 연결, 또는 표 아래 사유 줄
  - 로그인 세션으로 회원 관리·접속 기록 375px 렌더 실측(휴면 줄·긴 이름 포함), 넘치면 휴면 줄 줄바꿈 허용
- 구현 일관성 3→4
  - LoginModal.vue:92 로그아웃 버튼을 `pinSaving || savingAttendance` 동안 disabled 로 맞춤
  - useAuth.ts:124 임시 PIN 분기를 라벨 문자열 대신 의미 인자로 변경
  - 로고 이모지를 SVG 마크(초록 토큰)로 교체(Layout.vue:117, Login.vue:39, NotFound.vue:17)
  - DESIGN.md Colors 절에 `--overlay` 추가, Select.vue:24 주석 정정
- 접근성 유지 조건
  - Toaster.vue:57 `×` opacity 제거 또는 100% 로 대비 4.5 이상 확보

## 추천 순서

1. [P3] /impeccable clarify: 넓은 화면 막힘 사유 글자화
2. [P3] /impeccable harden: 계정 창 저장 중 로그아웃 잠금, 임시 PIN 분기 의미 인자화
3. [P3] /impeccable adapt: 375px 관리 표 렌더 실측·휴면 줄 여유 확보
4. [P3] /impeccable polish: 토스트 `×` 대비, 로고 이모지, DESIGN.md `--overlay`·Select 주석 정리

수정 후 `/impeccable audit` 재실행으로 점수 확인.
