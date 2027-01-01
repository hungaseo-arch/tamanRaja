# re3 audit · 앱 셸·로그인·관리 UI (2027-01-01)

- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts (+ 토큰 확인용 src/index.css, DESIGN.md)
- 방식: 코드 정독 + impeccable detect 정적 스캔 + 관련 정적 테스트 실행
  - 정적 스캔(46개 파일, regex): 안티패턴 0건, 권고 0건. re2 의 13px 권고 6건 소멸(DESIGN.md:42 caption 13px 단계 추가)
  - 테스트: modalConsistency.static·Login·mobileShell 3개 파일 38건 통과
  - 렌더 실측: 미실행. 관리 화면은 세션 없이 렌더 불가 → 코드 근거로 판정
- 채점 기준: re2 "18점 도달에 필요한 것" 목록 고정. 점수는 현재 코드로 독립 채점
- 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 회원 3h·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자(DESIGN.md:199 예외), 핸디 산식 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | Dialog 복귀를 주소 변경 시 생략(Dialog.vue:94,106,114-115), rememberHint 연결(LoginForm.vue:178, Checkbox.vue:12,35). AA 위반 없음. 남은 것은 상세 버튼 이름 중복·넓은 화면 막힘 사유 title 전용 |
| 2 | 성능 | 4 | 라우트 지연 로딩(router/index.ts:29-86), 새 회귀 없음 |
| 3 | 테마·토큰 | 4 | `--overlay` 토큰 추가(index.css:111-112,170) 후 Dialog.vue:153 `bg-overlay`. DESIGN.md 표 14px·caption 13px·12px 이하 금지 일치. 대상 범위 직접 색값 0건 |
| 4 | 반응형 | 3 | 넓은 화면 관리 버튼 막힘 사유가 여전히 title 뿐(AdminMembers.vue:767-793). 375px 관리 표 렌더 실측 없음 |
| 5 | 구현 일관성 | 3 | 탐지기 0건, Select 기본 문구 정리. 로고 이모지 3곳, 상세 버튼 이름 중복 잔존 |
| **합계** | | **18/20** | **Excellent (최소 마무리만 남음)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 모든 모달이 Dialog 하나를 거침(포커스 가둠, 스택 Esc, busy·dismissible·closeOnOutside, 주소 변경 시 복귀 생략)
  - 색 출처가 `:root` 토큰 한 곳. 배경막까지 토큰화되어 대상 범위 화면 코드 직접 색값 0건
  - 정적 탐지기 안티패턴·권고 모두 0건
  - 좁은 화면 관리 메뉴는 막힘 사유를 hint 글자로 노출(AdminMembers.vue:612-633)
- 감점 요인: 로고 이모지(OS별 그림 상이), RowDetailButton 이름 중복, 넓은 화면·좁은 화면 사유 노출 방식 불일치

## 이전 목록 판정표 (re2 "18점 도달에 필요한 것")

| # | re2 항목 | 판정 | 근거(파일:라인) |
|---|----------|------|-----------------|
| 1 | 배경막 토큰 추가 후 Dialog 배경 교체 (테마 +1) | 해결 | src/index.css:111-112 `--overlay: oklch(0 0 0 / 0.5)`, 170 `--color-overlay`. src/components/ui/Dialog.vue:153 `bg-overlay`. 단 DESIGN.md Colors 절에 `--overlay` 기재 없음(P3) |
| 2 | DESIGN.md 표·숫자 글자를 모바일 14px로 정정 | 해결 | DESIGN.md:34-41 table·numeric 0.875rem, 134 "표 안 글자도 모바일 포함 14px", 177 `text-sm(14px)`. index.css:42-44 와 일치 |
| 3 | DESIGN.md 172행 `text-xs` 기재 수정 | 해결 | DESIGN.md:172 "모바일 32px·16px, sm 이상 28px·13px". `text-xs` 기재 없음 |
| 4 | 184행 11px·12px 예외 삭제 또는 187행과 일치 | 해결 | DESIGN.md:189 "표 안 라벨·관리자 버튼도 글자 13px, 버튼 32px 이상(모바일 44px)", 192 "12px 이하는 쓰지 않는다". 자기모순 해소. 대상 범위 코드에 `text-xs`·`text-[11px]`·`text-[12px]` 0건 |
| 5 | 타입 램프에 13px(보조) 단계 추가 | 해결 | DESIGN.md:42-45 caption 13px, 136 Caption 항목. 탐지기 13px 권고 6→0건 |
| 6 | (19점용) 넓은 화면 관리 버튼 막힘 사유 글자 노출 | 미해결 | AdminMembers.vue:767-768,777-778,785-786,792-793 여전히 `:title` 전용. disabled 버튼이라 포커스·터치로 사유 확인 불가 |
| 7 | (19점용) 회원 관리·접속 기록 375px 렌더 실측 | 미해결 | 이번 회차도 세션 없어 실측 불가. 휴면 줄(AdminMembers.vue:739-742, nowrap) 여유 약 0px 추정 그대로 |
| 8 | (접근성 유지) Dialog 닫힘 복귀를 라우트 변경 시 생략 (P2) | 해결 | Dialog.vue:92-94 `openedAt`, 106 열 때 해시 기록, 114-115 해시가 바뀌었으면 복귀 생략. 더보기 메뉴 선택 시 vue-router 가 주소를 바꾼 뒤 Layout.vue:67 이 창을 닫으므로 Layout.vue:72-77 의 main 포커스가 유지됨 |
| 9 | (접근성 유지) AdminMembers 상세 버튼 이름 중복 제거 | 미해결 | AdminMembers.vue:729 `` :label="`${row.name} 상세`" `` + RowDetailButton.vue:26 `` `${label} 상세 보기` `` → "홍길동 상세 상세 보기" 그대로 |
| 10 | (접근성 유지) rememberHint 연결 | 해결 | Checkbox.vue:11-12 `describedBy` prop, 35 `aria-describedby`. LoginForm.vue:178 `:described-by="ids.rememberHint"`, 183 id 부여 |
| - | (re2 P3 묶음) Select 기본 문구 '예정' | 해결 | Select.vue:91 기본값 '선택 불가'. 도메인 문구는 호출 측(Monthly.vue:210)으로 이동. 단 24행 주석 "없으면 '예정'" 이 코드와 불일치(P3) |
| - | (re2 P3) 토스트 닫기 `×` opacity-70 | 미해결 | Toaster.vue:57 그대로 |
| - | (re2 P3) 로고 이모지 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 |

- 고정 목록 18점 필수 항목(1~5) 전부 해결 → 테마·토큰 3→4

## 요약

- 점수 18/20 (Excellent), re2 대비 +1(테마·토큰 3→4)
- 건수: P0 0 · P1 0 · P2 0 · P3 5
- 상위 문제
  1. 넓은 화면 관리 버튼 막힘 사유가 title 뿐(태블릿 터치·키보드에서 안 보임)
  2. 회원 관리 상세 버튼 낭독 이름 "○○ 상세 상세 보기" 중복
  3. 375px 관리 표 렌더 실측 부재(휴면 줄 폭 여유 약 0 추정)
  4. 로고 이모지·토스트 `×` 흐림·문서 소소한 드리프트

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|-----------|------|-----------|-----------|
| P3 | src/pages/AdminMembers.vue:763-805 | sm(640px) 이상에서 막힌 버튼 사유(본인 잠금, 관리자 최소 인원 등)가 `title` 에만 있음. disabled 버튼은 포커스 불가라 키보드·태블릿 터치 관리자는 사유 확인 불가. 좁은 화면 메뉴(612-633)는 hint 글자로 노출해 폭에 따라 정보 수준이 갈림 | /impeccable clarify | 아니오 |
| P3 | src/pages/AdminMembers.vue:729, src/components/ui/RowDetailButton.vue:26 | label 에 "상세" 를 붙여 넘겨 낭독 이름이 "홍길동 상세 상세 보기". MonthlyTable.vue:1211·AdminLogs.vue:371 은 이름만 넘김 | /impeccable clarify | 아니오 |
| P3 | src/pages/AdminMembers.vue:739-742 | 좁은 화면 회원 표 휴면 줄("휴면 2026년 3월~", nowrap) 폭 추정 약 325px / 가용 약 327px. 긴 이름과 겹치면 가로 넘침 가능. 렌더 실측 필요 | /impeccable adapt | 아니오 |
| P3 | src/components/ui/Toaster.vue:57 | 오류 토스트 닫기 `×` opacity-70 → 흰 글자/빨강 약 3.1:1. 아이콘으로 보면 1.4.11 통과, 18px 글자로 보면 4.5 미달 | /impeccable polish | 예 (전역 토스트) |
| P3 | src/components/Layout.vue:117, src/pages/Login.vue:39, src/pages/NotFound.vue:17, DESIGN.md:92-117, src/components/ui/Select.vue:24 | (묶음) 로고가 이모지 🏌️ 라 OS마다 그림·색 상이. DESIGN.md Colors 절에 새 `--overlay` 토큰 미기재. Select.vue:24 주석 "없으면 '예정'" 이 91행 실제 기본값 '선택 불가' 와 불일치 | /impeccable polish | 일부 (셸 3곳·디자인 문서·Select) |

- 새로 생긴 문제: 문서·주석 드리프트 2건(`--overlay` 미기재, Select 주석)만 확인. 동작 회귀 없음

## 패턴·구조적 문제

- 남은 결함이 전부 P3 마무리 영역. 동작 결함(Dialog 복귀 순서)은 해소
- 좁은 화면(DropdownMenu hint)과 넓은 화면(Button title)이 같은 막힘 정보를 다른 부품으로 그리는 구조가 유일한 반복 패턴
- 토큰·문서 수정 시 주변 주석·문서 한 줄이 따라오지 않는 경향(Select 주석, DESIGN.md overlay)

## 잘 된 점

- Dialog 복귀 생략을 "주소 변경" 한 조건으로 해결. Layout 의 낭독 위치 초기화와 충돌 없음(Dialog.vue:92-94 주석에 이유 기록)
- Checkbox 에 `describedBy` prop 을 두어 공용 부품 수준에서 설명 연결 경로 확보
- DESIGN.md 와 index.css 가 14px·13px·12px 금지 규칙을 같은 말로 기술. 탐지기 권고 0건
- 배경막까지 `:root` 토큰화. 대상 범위 직접 색값 0건
- 정적 테스트(modalConsistency·mobileShell·Login) 38건 통과로 규격 회귀 방지 유지

## 19점 이상에 필요한 것 (참고)

- 18점 도달. 아래는 19·20점용
- 반응형 +1
  - 넓은 화면 관리 버튼 막힘 사유를 글자로 노출(AdminMembers.vue:763-805). 예: disabled 대신 aria-disabled + 설명 연결, 또는 표 아래 사유 줄
  - 로그인 세션으로 회원 관리·접속 기록 375px 렌더 실측(휴면 줄, 긴 이름 포함)
- 구현 일관성 +1
  - AdminMembers.vue:729 label 을 `row.name` 으로 변경
  - 로고 이모지를 SVG 마크(초록 토큰)로 교체
  - DESIGN.md Colors 절에 `--overlay` 추가, Select.vue:24 주석 정정

## 추천 순서

1. [P3] /impeccable clarify: 넓은 화면 막힘 사유 글자화, 상세 버튼 이름 중복 제거
2. [P3] /impeccable adapt: 375px 관리 표 렌더 실측·휴면 줄 여유 확보
3. [P3] /impeccable polish: 토스트 `×` 대비, 로고 이모지, DESIGN.md `--overlay`·Select 주석 정리

수정 후 `/impeccable audit` 재실행으로 점수 확인.
