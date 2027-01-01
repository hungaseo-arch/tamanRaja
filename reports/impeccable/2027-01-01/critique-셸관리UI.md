⚠️ DEGRADED: single-context (서브에이전트 도구 없음, 브라우저 렌더 미실행. 소스 판독 + `impeccable detect` 로만 진단)

# impeccable critique: 셸·관리·공용 UI (2027-01-01)

- 모드: Operate. 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginModal.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/* (참고: PinChangeForm.vue, useAuth.ts, useIdleLogout.ts, lib/session.ts, router/index.ts, index.css)
- 기준: PRODUCT.md, DESIGN.md, critique 레퍼런스. 비교 대상: 00_통합표.md, critique3-셸관리UI.md (2026-11-21, 29/40)
- 제외(사용자 결정): Button/Select xs 32px·13px, 한도 빨강, 본문 14px, 삭제한 안내문구 복원, 모바일 Input·Select 16px, 자동 로그아웃 시간(회원 3시간·관리자 30분) 정책 자체
- 코드 수정 없음. `.impeccable/critique/` 스냅샷 저장 생략(보고서는 이 파일에만 저장하라는 지시)
- 한계: 375px 렌더 실측 없음. 대비·이중 스크롤·키보드 가림은 코드 기준 추정

## 1. 요약

| 항목 | 값 |
|---|---|
| 휴리스틱 합계 | **29/40 (Good, 하단)** |
| 건수 | **P0 0 / P1 1 / P2 8 / P3 14** |
| detector | advisory 2건(Button.vue:23, Select.vue:48 의 13px). 사용자 결정 사항이라 제외. 안티패턴 0건 |
| 직전 대비 | 29 → 29. 해소 5건, 부분 해소 4건, 신규 P1 1건(재접속 경로)으로 상쇄 |

### 1.1 직전(critique3) 항목 처리 현황 (반복 기재 안 함)

| 직전 항목 | 상태 | 근거 |
|---|---|---|
| P2-1 유휴 로그아웃 안내 6초 | 해소(앱이 열려 있던 경우) | App.vue:131-136 `duration: 0` |
| P2-2 토스트 호버·포커스 중 소멸 | 해소 | Toaster.vue:32-35, useToast.ts:102-111 |
| P2-3 입력 모달 바깥 터치 닫힘 | 부분 해소 | Dialog.vue:29,124 `closeOnOutside`. 저장 중 Esc·X 닫힘은 남음(아래 P2-2) |
| P2-4 시작월 자유 입력 | 부분 해소 | AdminMembers.vue:711,768 `type="month"`. form·Enter 제출은 남음(P2-3) |
| P2-5 Select 오류 연결 | 부분 해소 | Login.vue:126-127, LoginModal.vue:213-214 aria 연결. 빨간 테두리 없음(P2-4) |
| P2-7 드롭다운 hint 12px | 부분 해소 | DropdownMenu.vue:139 text-sm. opacity-50 은 남음(P2-5) |
| P2-10 이중 스크롤 | 완화 | fbbbf41 main `relative` 기준. body `min-h-screen` 은 남아 P3 로 내림 |
| P2-6 로그인 폼 이중 구현 | P3 로 하향 | LoginModal 로그인 폼은 404·세션 폐기 때만 보임(라우터 가드가 보호 화면을 모두 홈으로 보냄) |

## 2. 휴리스틱 점수

| # | 휴리스틱 | 점수 | 핵심 |
|---|---|---|---|
| 1 | 시스템 상태 가시성 | 3 | 앱 안 유휴 로그아웃 안내는 유지됨. 앱을 다시 열 때의 로그아웃은 이유 없이 로그인 화면(P1-1), 세션 폐기 시 빈 화면(P2-1) |
| 2 | 현실 세계 일치 | 3 | 모임 용어 일관. "이 기기에서 로그인 유지"가 3시간 유휴 규칙과 어긋남(P1-1), "기획 이력" 용어(P3-9) |
| 3 | 사용자 통제 | 3 | 바깥 터치 보호 추가. 저장 중 Esc·X 로 닫혀 결과를 놓침(P2-2) |
| 4 | 일관성·표준 | 3 | 토큰·Dialog·Table 일관. Select 만 시각 오류 상태 없음, Badge 12px, 로그인 폼 2벌 |
| 5 | 오류 예방 | 3 | 확인 창·막힘 규칙·month 입력 양호. 기준핸디 소수·가입연도 사전 검증 없음(P2-3) |
| 6 | 인식 우선 | 3 | 탭 라벨 병기, 막힘 이유 글자 표시. 참석 확인이 계정 버튼 뒤(P2-8) |
| 7 | 유연성·효율 | 2 | 관리 폼 Enter 제출 불가, 회원 검색 없음, 접속 기록 필터가 주소에 남지 않음 |
| 8 | 미니멀 | 4 | 크롬 최소(헤더 56px + 탭 56px), 표·카드 절제, 푸터 lg 한정 |
| 9 | 오류 인식·복구 | 3 | 서버 사유 문구화·재시도 양호. PIN 변경 네트워크 실패 "저장 실패"뿐(P2-7), 정수 아닌 기준핸디 입력 시 원문 오류 |
| 10 | 도움말 | 2 | 입력 힌트 있음. 로그인 유지 범위·관리 용어 설명 없음, 계정 창 로그인에 PIN 분실 안내 없음 |
| **합계** | | **29/40** | **Good (28~35 구간 하단)** |

## 3. 디자인 특이성

- 판단: 숫자 고정폭, 초록 hue 145 토큰, 임시 PIN 1회 표시 창(AdminMembers.vue:835-853), 막힌 이유를 글자로 보이는 메뉴가 이 모임 도구에 맞는 성격을 줌. 셸 골격은 shadcn 계열이나 Operate 모드에 맞음
- 남은 기회: "월 1회 들어오는 중장년 회원"이라는 실제 사용 장면. 매 방문이 재로그인이 되는 흐름을 앱이 설명하지 않음(P1-1)
- detector: advisory 2건 외 없음. LLM 판독과 충돌 없음. 오탐 없음(사용자 결정으로 제외만)

## 4. 잘 된 점

- 유휴 로그아웃 토스트를 닫을 때까지 남게 바꾼 판단(App.vue:134-135). 자리를 비운 사이 뜬 안내라는 맥락을 코드 주석과 동작이 함께 반영
- 입력 폼 모달 전부에 `:close-on-outside="false"`(AdminMembers.vue:691,739,759,785, LoginModal.vue:152). 확인만 하는 삭제 창(810)은 기본값 유지로 구분이 맞음
- 접속 기록을 세션 한 줄로 묶고(159701d) 좁은 화면은 시각 칸을 눌러 상세를 보는 구조. 기기 문자열을 "아이폰 · Safari"로 번역(AdminLogs.vue:211-227)

## 5. 항목

범례: 공유 자원 = 여러 화면이 쓰는 컴포넌트·토큰·composable 이라 수정이 다른 화면에 파급됨. H = 가장 관련된 휴리스틱 번호

### P0

- 없음

### P1

**P1-1. 앱을 다시 열면 이유 없는 로그인 화면, "로그인 유지" 문구와 실제 동작 불일치 (신규)**
- 파일:라인: src/lib/session.ts:121-124, src/router/index.ts:107-109, src/pages/Login.vue:149-154, src/components/LoginModal.vue:238-243
- 문제: 유휴 판정이 `loadSession()` 안에서 조용히 세션을 지우고, 가드는 홈(로그인)으로 보냄. 토스트는 앱이 열려 있던 경우(useIdleLogout)에만 뜸. 월 1회 접속하는 회원은 거의 매번 이 경로로 들어오며 이유 안내 없이 로그인 화면을 봄. 동시에 기본 켜짐인 "이 기기에서 로그인 유지"는 3시간 유휴 규칙을 말하지 않아, 켜 두었는데 매번 PIN 을 묻는 상황을 오류로 받아들일 가능성이 큼. 관리자 문의로 이어질 성격이라 P1
- 추천 명령: `/impeccable clarify` (체크박스 문구에 범위 명시, 예: "이 기기에서 로그인 유지 (3시간 미사용 시 해제)"), `/impeccable harden` (세션이 유휴로 지워졌으면 사유를 남겨 Login.vue 상단에 한 줄 안내)
- 공유 자원: 예 (session.ts, 로그인 폼 2곳)
- 비고: 유휴 시간 정책 자체는 변경 대상 아님. 안내만 다룸
- H: 1, 2, 10

### P2

**P2-1. 서버가 세션을 끊으면 보호 화면에 빈 내용만 남음 (신규)**
- 파일:라인: src/App.vue:143-153, src/composables/useAuth.ts:199-202
- 문제: 가드는 저장된 세션으로 통과, 그 뒤 `revalidate()`가 무효 판정하면 `clearData()`만 실행. 화면은 월간 기록 등에 머물며 데이터가 비고 헤더에 "로그인" 버튼만 생김. 관리자 PIN 초기화 직후의 회원이 대표 사례. 사유·이동 없음
- 추천 명령: `/impeccable harden` (로그인 상태가 true→false 로 바뀌면 홈으로 replace + 사유 토스트)
- 공유 자원: 예 (useAuth, App)
- H: 1, 9

**P2-2. 입력 모달이 저장 중에도 Esc·X 로 닫혀 실패 사유가 사라짐 (직전 P2-3 잔여)**
- 파일:라인: src/components/ui/Dialog.vue:50-57,148-156 / src/pages/AdminMembers.vue:227-249,314-331,397-409
- 문제: `closeOnOutside`는 바깥 터치만 막음. 저장 요청 중 Esc·X 가 동작하고, 닫힌 뒤 서버가 거절하면 `addError`·`dormantError`·`resetError`가 닫힌 창 안에 쓰여 아무도 못 봄. 성공처럼 오인 가능
- 추천 명령: `/impeccable harden` (Dialog 에 `busy` prop, 저장 중 Esc·X 잠금)
- 공유 자원: 예 (Dialog)
- H: 3, 9

**P2-3. 회원 추가·휴면 폼이 `<form>`이 아니고 숫자 칸 사전 검증 없음 (직전 P2-4 잔여 + 신규)**
- 파일:라인: src/pages/AdminMembers.vue:691-735 (기준핸디 701, 가입연도 705), 759-781, 235-236
- 문제: Enter·모바일 "이동" 키로 제출 안 됨. 기준핸디는 서버가 integer(0~54)인데 `inputmode="numeric"`·범위 힌트가 없고 "24.5"를 넣으면 형 변환 오류 원문이 토스트로 나옴(추정, 실측 없음). 가입연도는 "20"도 그대로 저장됨
- 추천 명령: `/impeccable harden` (form + submit, 기준핸디 정수·0~54 즉시 검증과 힌트, 가입연도 4자리 범위)
- 공유 자원: 아니오
- H: 5, 7, 9

**P2-4. Select 에 시각 오류 상태가 없음 (직전 P2-5 잔여)**
- 파일:라인: src/components/ui/Select.vue:72-76 (비교: src/components/ui/Input.vue:71 `ariaInvalid && 'border-destructive'`)
- 문제: 회원을 안 고르고 로그인하면 PIN 칸은 빨간 테두리가 생기는데 회원 칸은 변화 없음. aria 연결은 됐으나 눈으로 보는 단서가 Alert 하나. 같은 오류 흐름 안에서 두 칸의 반응이 다름
- 추천 명령: `/impeccable harden` (`aria-[invalid=true]:border-destructive` 한 줄)
- 공유 자원: 예 (Select)
- H: 4, 9

**P2-5. 드롭다운 막힘 안내가 항목 전체 opacity-50 에 묻힘 (직전 P2-7 잔여)**
- 파일:라인: src/components/ui/DropdownMenu.vue:133,139
- 문제: hint 는 14px 로 올랐지만 부모 버튼의 `disabled:opacity-50`이 그대로라 muted-foreground 가 절반 투명. 대비 약 2.2:1 추정(AA 미달). 가장 필요한 설명이 가장 흐림
- 추천 명령: `/impeccable colorize` (opacity 를 label span 에만, hint 는 불투명 muted-foreground)
- 공유 자원: 예 (DropdownMenu)
- H: 6, 1

**P2-6. Badge 12px 가 표 안 핵심 값에 쓰임 (직전 P2-8 잔여)**
- 파일:라인: src/components/ui/Badge.vue:7 (사용: src/pages/AdminLogs.vue:332,374, src/pages/AdminMembers.vue:604)
- 문제: 같은 행 텍스트 14px 인데 "구분"·"등급" 배지가 12px. PRODUCT 원칙 1(본문 14px 이상)과 어긋남. 접속 기록 모바일은 구분 열이 이 배지 하나
- 추천 명령: `/impeccable typeset` (text-sm 또는 표 안 배지만 13px)
- 공유 자원: 예 (Badge)
- H: 4, 8

**P2-7. PIN 변경 네트워크 실패가 "저장 실패"뿐 (직전 P2-9 잔여)**
- 파일:라인: src/components/PinChangeForm.vue:95-97
- 문제: 원인·다음 행동 없음, `errorField=null`이라 포커스도 안 움직임. 임시 PIN 강제 변경 창(App.vue:183-208)에서 막히면 나갈 길은 로그아웃뿐
- 추천 명령: `/impeccable clarify` ("네트워크 확인 후 다시 시도", 포커스를 제출 버튼으로)
- 공유 자원: 예 (PinChangeForm, App·LoginModal 두 곳 사용)
- H: 9

**P2-8. 참석 확인이 계정 버튼 뒤, 미응답 단서 없음 (직전 P2-11 잔여)**
- 파일:라인: src/components/Layout.vue:35-36,147-157 / src/components/LoginModal.vue:85-91,167-184
- 문제: PRODUCT 성공 기준(참석 상태 확인)의 동작이 이름 칩 아래 첫 탭. 칩에 미응답 표시·"참석" 단서 없음. 월 1회 기능이라 위치를 잊기 쉬움
- 추천 명령: `/impeccable shape` 후 `/impeccable clarify` (이름 칩에 미응답 점 또는 "참석 미응답" 보조 표기)
- 공유 자원: 예 (Layout, LoginModal)
- H: 6

### P3

| # | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3-1 | src/components/LoginModal.vue:193-255 / src/pages/Login.vue:107-168 | 로그인 폼 2벌. 모달 쪽에 PIN 분실 안내 없음. 모달 로그인은 404·세션 폐기 때만 보여 영향 작음(직전 P2-6 하향) | `/impeccable extract` | 예 (신규 LoginForm) |
| P3-2 | src/components/LoginModal.vue:127-130 / src/pages/NotFound.vue:11-13 | 404 화면에서 계정 버튼으로 로그인하면 404 에 그대로 머묾 | `/impeccable harden` | 아니오 |
| P3-3 | src/App.vue:82-101 | 참석 저장 성공 후 `loadData()` 동안 창이 열린 채 버튼이 다시 활성. "저장 완료" 토스트와 창이 겹쳐 두 번 누를 여지 | `/impeccable harden` | 아니오 |
| P3-4 | src/components/Layout.vue:21-28,126,195,203,235 / 41-43 | `tabLabel`·`accent` 분기가 쓰이지 않는 코드(27년 확정 후 accent 항목 없음). "27년" 라벨 하드코딩 | `/impeccable polish` | 예 (Layout) |
| P3-5 | src/components/ui/Toaster.vue:48 | 토스트 동작 버튼(PWA "새로고침") `min-h-9` 36px, 44px 미달 | `/impeccable adapt` | 예 |
| P3-6 | src/index.css:191 / src/components/Layout.vue:93 | body `min-h-screen`(100vh)과 셸 `h-dvh` 혼용. iOS 주소창 표시 때 문서 스크롤 가능성(실기기 확인 필요, 직전 P2-10 하향) | `/impeccable adapt` | 예 (전역) |
| P3-7 | src/pages/AdminLogs.vue:66-74,107-112 | 구분 필터 "접속"이 표 배지에는 없는 말(배지는 로그아웃·자동 로그아웃·접속 중). PIN 초기화가 로그아웃과 같은 secondary 색 | `/impeccable clarify`, `/impeccable colorize` | 아니오 |
| P3-8 | src/pages/AdminMembers.vue:635-641,646-647,661-662 | 데스크톱 버튼 "회원으로/관리자로"가 모바일 메뉴 문구보다 모호. 막힘 이유가 `title`뿐이라 태블릿 터치에서 안 보임 | `/impeccable clarify` | 아니오 |
| P3-9 | src/pages/AdminMembers.vue:871 | "기획 이력"(hosted_count)이 시상 용어 Host 와 다른 말. 월간 코드 주석의 "기획"은 미래월 뜻이라 혼선 | `/impeccable clarify` | 아니오 |
| P3-10 | src/pages/AdminMembers.vue:104-112 / src/pages/AdminLogs.vue:96-98 | 회원 검색 없음. 접속 기록 필터가 주소에 남지 않아 새로고침·뒤로가기 때 초기화 | `/impeccable harden` | 아니오 |
| P3-11 | src/pages/Login.vue:166, 109-116 | 관리자 실명 하드코딩. 로딩 중 `<Label for="member-select">`가 div 를 가리킴 | `/impeccable harden` | 아니오 |
| P3-12 | src/components/ui/Select.vue:81 | 비활성 옵션 뒤 "(예정)" 도메인 문구가 공용 컴포넌트에 고정 | `/impeccable clarify` | 예 |
| P3-13 | src/components/ui/Dialog.vue:50-52 / src/index.css:171-175 | Esc 리스너가 인스턴스별이라 창이 겹치면 한 번에 모두 닫힘(추정). 전역 `:focus-visible` border-radius 가 원형·pill 요소 모서리를 바꿈 | `/impeccable harden`, `/impeccable polish` | 예 |
| P3-14 | src/App.vue:190-201 / src/index.css:38-39 | 강제 PIN 창 안내 4항목 중 "다음 로그인부터 새 PIN 사용"이 완료 토스트(119)와 중복. 크기 규약 주석이 xs 를 "모바일 44px·sm 이상 12px"로 기술해 실제(32px·13px)와 다름 | `/impeccable distill`, `/impeccable document` | 예 |

## 6. 페르소나 레드 플래그

**따만라자 회원(60대, 아이폰 한 손, 월 1회 접속)**
- 지난달 "로그인 유지"를 켰는데 이번 달에도 PIN 을 물음. 이유 안내 없음(P1-1)
- 관리자가 PIN 을 초기화한 날 열면 월간 기록이 비어 보이고 헤더에 "로그인"만 생김(P2-1)
- 회원을 안 고르고 로그인하면 PIN 칸은 빨갛지 않은데 회원 칸도 그대로(P2-4)
- 참석 응답하러 들어왔는데 메뉴에 참석이 없음(P2-8)

**관리자(월 1회 입력, 모바일)**
- 회원 추가 후 Enter 가 안 먹고, 저장 중 Esc 를 누르면 창이 닫혀 실패 여부를 모름(P2-2, P2-3)
- 막힌 메뉴 이유가 흐려 읽기 어려움(P2-5)
- 접속 기록 필터를 맞춰 둔 뒤 새로고침하면 처음으로 돌아감(P3-10)

**Sam형(키보드·낭독)**
- 포커스 트랩·skip link·aria-invalid 연결·토스트 포커스 일시정지는 양호
- 막힘 hint 대비 미달(P2-5), 겹친 창 Esc 일괄 닫힘(P3-13)

## 7. 35점 도달 조건

현재 29점. +6 필요. 아래 6개 휴리스틱을 각 1점씩 올리는 조합이 가장 짧은 경로. 사용자 결정 사항(xs 32px·13px, 본문 14px, 유휴 시간)은 건드리지 않음.

| 휴리스틱 | 현재→목표 | 충족 조건 | 관련 항목 |
|---|---|---|---|
| H1 시스템 상태 | 3→4 | 재접속 시 유휴 해제 사유를 로그인 화면에 표시. 세션 폐기 감지 시 홈 이동 + 사유 토스트 | P1-1, P2-1 |
| H2 현실 세계 일치 | 3→4 | "로그인 유지" 문구에 3시간 범위 명시. "기획 이력"을 시상 용어와 맞춤. 접속 기록 필터 라벨을 배지와 일치 | P1-1, P3-7, P3-9 |
| H3 사용자 통제 | 3→4 | Dialog 저장 중 잠금(busy). 404 에서 로그인 후 월간으로 이동 | P2-2, P3-2 |
| H7 유연성·효율 | 2→3 | 관리 폼 2개를 `<form>`으로(Enter 제출). 접속 기록 필터를 쿼리에 보존. 회원 이름 검색 한 칸 | P2-3, P3-10 |
| H9 오류 복구 | 3→4 | PIN 변경 네트워크 실패 문구·포커스. 기준핸디·가입연도 즉시 검증으로 원문 오류 제거. Select 빨간 테두리 | P2-3, P2-4, P2-7 |
| H10 도움말 | 2→3 | LoginForm 추출로 분실 안내 통일. 관리 화면 용어(기준핸디 범위, 휴면 의미)를 입력 칸 힌트로 | P3-1, P2-3 |

- 최소 작업 묶음: P1-1, P2-1, P2-2, P2-3, P2-4, P2-7 처리로 H1·H2·H3·H7·H9 +5, 여기에 P3-1(LoginForm 추출)로 H10 +1
- 파일 기준: 공유 자원 5개(session.ts, useAuth.ts, Dialog.vue, Select.vue, PinChangeForm.vue) 순차 + 단독 화면 3개(App.vue, Login.vue, AdminMembers.vue)
- 주의: H4(일관성)·H6(인식)은 P2-5·P2-6·P2-8 로 올릴 수 있으나 위 조합만으로 35 도달. P2-8(참석 위치)은 shape 단계가 필요해 후순위

## 8. 권장 순서

1. `/impeccable clarify` + `/impeccable harden`: P1-1 (session.ts 사유 플래그, 로그인 유지 문구)
2. `/impeccable harden`: P2-1, P2-2, P2-4 (useAuth, Dialog, Select 공유 자원 순차)
3. `/impeccable harden`: P2-3 (AdminMembers 폼)
4. `/impeccable clarify`: P2-7, P3-7~P3-9
5. `/impeccable colorize`·`/impeccable typeset`: P2-5, P2-6
6. `/impeccable extract`: P3-1 LoginForm
7. `/impeccable shape`: P2-8
8. `/impeccable polish`: P3 나머지

공유 자원 파일(파급 큼): session.ts, useAuth.ts, Dialog.vue, Select.vue, DropdownMenu.vue, Badge.vue, Toaster.vue, PinChangeForm.vue, Layout.vue, LoginModal.vue, index.css
단독 화면 파일: App.vue, Login.vue, AdminMembers.vue, AdminLogs.vue, NotFound.vue

Questions skipped: 서브에이전트 실행이라 사용자 질문 도구 없음, 호출자가 3줄 응답을 지정함
