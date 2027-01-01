# re2 audit · 앱 셸·로그인·관리 UI (2027-01-01)

- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts (+ 토큰 확인용 src/index.css, DESIGN.md)
- 방식: 코드 정독 + 토큰 대비 근사 계산(oklch L³≈상대휘도, WCAG 식) + impeccable detect 정적 스캔
  - 정적 스캔: 안티패턴 0건, 권고 6건(전부 13px, 사용자 결정. 원인은 DESIGN.md 타입 램프에 13px 단계 미기재)
  - 렌더 실측: 미실행. 로그인 뒤 화면(관리 표·계정 창·더보기)은 세션 없이 렌더 불가 → 코드 근거로 판정
- 채점 기준: re1 "18점 도달에 필요한 것" 목록 고정. 점수는 현재 코드로 독립 채점
- 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 회원 3h·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자(DESIGN.md:194 예외)

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 입력 테두리 약 3.3:1, 틴트 위 글자 `--primary-strong` 약 6:1, Alert role 변형별 분리, 토스트 설명 opacity 제거. 남은 것은 AA 위반 아닌 포커스 세부·설명 연결 |
| 2 | 성능 | 4 | 라우트 지연 로딩·요청 순번·캐시 유지, 새 회귀 없음 |
| 3 | 테마·토큰 | 3 | `--input`·`--primary-strong` 토큰 분리 완료. 배경막 `bg-black/50` 직접 값 잔존, DESIGN.md 표·숫자 글자 수치 여전히 불일치 |
| 4 | 반응형 | 3 | 계정 창 로그아웃·회원 목록 재시도 44px 완료. 375px 관리 표 렌더 실측 없음(폭 여유 추정 약 0), 넓은 화면 막힘 사유가 title 뿐(태블릿 터치에서 안 보임) |
| 5 | 구현 일관성 | 3 | 탐지기 0건, Badge hover 제거. 로고 이모지·Select 기본 "예정"·상세 버튼 이름 중복 등 소소한 결함 |
| **합계** | | **17/20** | **Good (테마·토큰 보강 시 18)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 모든 모달이 Dialog 하나를 거침(포커스 가둠, 스택 Esc, busy·dismissible·closeOnOutside)
  - 색 출처가 `:root` 토큰 한 곳. 대상 범위 화면 코드에 직접 색값 없음(Dialog 배경막 1곳 제외)
  - Alert(src/components/ui/Alert.vue:30)가 destructive=alert, 그 밖=status 기본값. Toaster 라이브 영역 중첩 주석(Toaster.vue:14-15)과 일관
  - 탐지기 안티패턴 0건
- 감점 요인: 로고 이모지, 범용 Select 도메인 기본 문구, RowDetailButton 이름 중복, DESIGN.md 드리프트

## 이전 목록 판정표 (re1 "18점 도달에 필요한 것")

| # | re1 항목 | 판정 | 근거(파일:라인) |
|---|----------|------|-----------------|
| 1 | `--input` 배경 대비 3:1 이상 분리 (P1) | 해결 | src/index.css:77-79 `--input: oklch(0.64 0.02 145)` → 배경(0.99) 약 3.3:1, 카드(0.98) 약 3.2:1. Input.vue:78·Select.vue:82 `border-input` |
| 2 | primary 틴트 위 글자 4.5:1 이상 (P2) | 해결 | src/index.css:66-67 `--primary-strong`, PinChangeForm.vue:176-178·Layout.vue:245 `text-primary-strong` → `bg-primary/10` 위 약 6:1 |
| 3 | 오류 토스트 설명 opacity 제거 (P2) | 해결 | src/components/ui/Toaster.vue:45 `text-sm`만 남음. 단 닫기 `×`(57행 opacity-70)는 약 3.1:1 그대로 |
| 4 | Alert role 변형별 분리 (P2) | 해결 | src/components/ui/Alert.vue:24,30,36. LoginForm.vue:127 안내 Alert → status |
| 5 | Dialog 복귀 대상 DOM 없음·라우트 변경 시 복귀 생략 (P2) | 부분 | Dialog.vue:110 `isConnected` 가드 추가(분리된 요소 문제 해결). 라우트 변경 가드 없음 → Layout.vue:67,72-77 이 main 에 준 포커스를 Dialog 감시가 뒤이어 더보기 버튼으로 되돌림(감시 실행 순서 기준 추정) |
| 6 | 컨트롤 경계 토큰·틴트 글자 토큰·배경막 토큰 추가 | 부분 | `--input`(index.css:79)·`--primary-strong`(67) 추가. 배경막 토큰 없음, Dialog.vue:148 `bg-black/50` 직접 값 |
| 7 | DESIGN.md 수치를 index.css 결정과 일치 (P3) | 부분 | 본문 14px(DESIGN.md:27,129)·xs 13px(157,167,187)·`--input`(15,102,166) 반영. 표 글자 0.75rem(36,40,130)·`text-xs sm:text-sm`(172)이 index.css:42-44 "모바일 14px" 와 충돌. 184행 "표 안 라벨 11px·관리자 버튼 12px" 예외가 187행 "12px 이하는 쓰지 않는다" 와 충돌. 프런트매터 타입 램프에 13px 단계 없음 → 탐지기 권고 6건의 원인 |
| 8 | (19점용) 계정 창 로그아웃·회원 목록 재시도 44px | 해결 | LoginModal.vue:94 `size="sm"`(모바일 h-11), LoginForm.vue:145 `size="sm"` |
| 9 | (19점용) 로그인 뒤 관리 표 375px 렌더 실측 | 미해결 | 이번 회차도 세션 없어 실측 불가. 코드 추정치는 아래 P3 |
| - | (re1 P3) rememberHint aria-describedby 연결 | 미해결 | LoginForm.vue:37 id 생성, 183행 문단에 부여, 178행 Checkbox 에 연결 없음 |
| - | (re1 P3) 정적 Badge hover·focus 제거 | 해결 | Badge.vue:6-8 |
| - | (re1 P3) Select 도메인 문구 분리 | 부분 | Select.vue:24-25 `disabledReason` 추가, 91행 기본값이 여전히 '예정' |
| - | (re1 P3) 로고 이모지 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 |

## 요약

- 점수 17/20 (Good), re1 대비 +1(접근성 3→4)
- 건수: P0 0 · P1 0 · P2 1 · P3 7
- 상위 문제
  1. 더보기 메뉴로 화면 이동 시 본문 포커스가 더보기 버튼으로 되돌려짐(추정)
  2. 배경막 색이 토큰 밖 직접 값, DESIGN.md 표 글자·예외 수치 불일치
  3. 회원 관리 상세 버튼 낭독 이름 "○○ 상세 상세 보기" 중복(새 문제)
  4. 넓은 화면 관리 버튼의 막힘 사유가 title 뿐 → 태블릿 터치 관리자에게 안 보임

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|-----------|------|-----------|-----------|
| P2 | src/components/ui/Dialog.vue:100-112, src/components/Layout.vue:67,72-77 | 더보기 창에서 메뉴 선택 → Layout 감시가 창을 닫고 main 에 포커스 → 이어서 Dialog 닫힘 감시가 `lastFocused`(더보기 버튼, 여전히 연결됨)로 포커스 복귀. 라우트 전환 시 낭독 위치 초기화 의도가 무력화됨(감시 순서 기준 추정, 렌더 미확인). 계정 창 로그아웃(LoginModal.vue:76-80)도 헤더 버튼에 복귀 직후 버튼이 사라져 포커스가 body 로 빠짐 | /impeccable harden | 예 (Dialog 공용) |
| P3 | src/components/ui/Dialog.vue:148 | 배경막 `bg-black/50` 직접 값. 대상 범위에서 토큰 밖 유일한 색 | /impeccable polish | 예 (모든 모달) |
| P3 | DESIGN.md:36,40,130,172,184 ↔ src/index.css:42-44, DESIGN.md:187 | 표·숫자 글자 0.75rem/`text-xs` 기재가 코드(모바일 14px)와 충돌. 11px·12px 예외 문구가 "12px 이하 금지" 와 자기모순. 타입 램프에 13px 없음 → 탐지기 권고 6건 발생 | /impeccable document | 예 (디자인 문서) |
| P3 | src/pages/AdminMembers.vue:729, src/components/ui/RowDetailButton.vue:26 | label 에 이미 "상세" 를 붙여 넘겨 낭독 이름이 "홍길동 상세 상세 보기". 다른 화면(MonthlyTable·YearlyRanking)은 이름만 넘김 | /impeccable clarify | 아니오 |
| P3 | src/pages/AdminMembers.vue:763-805 | sm(640px) 이상에서 막힌 버튼 사유(본인 잠금, 관리자 최소 인원 등)가 `title` 에만 있음. disabled 버튼은 포커스도 안 돼 키보드·태블릿 터치에서 사유 확인 불가. 좁은 화면 메뉴는 hint 로 해결돼 있어 폭에 따라 정보가 다름 | /impeccable clarify | 아니오 |
| P3 | src/components/LoginForm.vue:37,178,183 | `ids.rememberHint` 생성 후 Checkbox 에 aria-describedby 미연결 → "켜도 3시간 사용이 없으면 자동 로그아웃" 이 체크박스와 함께 읽히지 않음 | /impeccable clarify | 아니오 |
| P3 | src/components/ui/Toaster.vue:57 | 오류 토스트 닫기 `×` opacity-70 → 흰 글자/빨강 약 3.1:1. 아이콘으로 보면 1.4.11 경계 통과, 18px 일반 글자로 보면 4.5 미달 | /impeccable polish | 예 (전역 토스트) |
| P3 | src/components/ui/Select.vue:91, src/components/Layout.vue:117, src/pages/Login.vue:39, src/pages/NotFound.vue:17, src/pages/AdminMembers.vue:739-742 | (묶음) 범용 Select 의 disabled 기본 문구 '예정' 잔존. 로고가 이모지 🏌️ 라 OS마다 그림·색 상이. 좁은 화면 회원 표 휴면 줄("휴면 2026년 3월~", nowrap) 폭 추정 약 325px / 가용 약 327px 로 여유 없음(렌더 실측 필요) | /impeccable polish | 일부 (Select·셸 3곳) |

## 패턴·구조적 문제

- re1 의 대비 문제("흐린 변형" 패턴)는 토큰 분리로 정리됨. 남은 흐린 변형은 토스트 `×` 한 곳
- 남은 결함이 "문서·직접 값·이름 문자열" 같은 마무리 영역에 몰림. 공용 Dialog 포커스 복귀 순서만 동작 결함
- 좁은 화면과 넓은 화면이 같은 동작을 다른 부품(DropdownMenu hint vs Button title)으로 그려 정보 수준이 갈림

## 잘 된 점

- 토큰 주석에 대비 근거를 함께 적음(index.css:66,77-78,108-109). 수치 변경 시 기준이 같이 보임
- Alert role 기본값을 변형에서 유도하고 명시 override(none 포함) 허용
- Dialog 복귀 시 `isConnected` 확인으로 body 포커스 유실 방지
- 창 안 주요 동작(로그아웃·재시도)을 툴바 규격과 분리해 44px 적용, 주석으로 이유 기록(LoginModal.vue:91)
- 오류 문구: 영문 원문 차단·연결/지연/권한 분류(errors.ts:27-42), 네트워크 실패 시 PIN 칸 비우지 않음(LoginForm.vue:110-112, PinChangeForm.vue:95-101)
- 임시 PIN 창: 닫기 불가 + 로그아웃 출구 유지(App.vue:203-227)
- 정적 테스트(modalConsistency.static.test.ts)로 xs 규격·글자 크기 회귀 방지

## 18점 도달에 필요한 것

- 현재 17점. 테마·토큰 3→4 로 18 도달
- 테마·토큰 +1
  - 배경막 토큰 추가(예: `--overlay`) 후 Dialog.vue:148 교체
  - DESIGN.md 표·숫자 글자를 모바일 14px(sm 이상 한 칸 축소 허용)로 정정, 172행 `text-xs` 기재 수정, 184행 11px·12px 예외를 실제 코드 확인 후 삭제 또는 187행과 일치, 타입 램프에 13px(보조) 단계 추가
- 19점(반응형 +1)
  - 넓은 화면 관리 버튼 막힘 사유를 글자로 노출(AdminMembers.vue:763-805)
  - 로그인 세션으로 회원 관리·접속 기록 375px 렌더 실측(휴면 줄, 긴 이름 포함)
- 접근성 4 유지용
  - Dialog 닫힘 복귀를 라우트 변경 시 생략(P2)
  - AdminMembers 상세 버튼 이름 중복 제거, rememberHint 연결

## 추천 순서

1. [P2] /impeccable harden: Dialog 복귀를 라우트 변경·대상 소멸 시 생략
2. [P3] /impeccable document: DESIGN.md 표 글자·예외·13px 단계 동기화
3. [P3] /impeccable clarify: 상세 버튼 이름 중복, 넓은 화면 막힘 사유 글자화, rememberHint 연결
4. /impeccable polish: 배경막 토큰, 토스트 `×` 대비, Select 기본 문구, 로고 이모지

수정 후 `/impeccable audit` 재실행으로 점수 확인.
