# re5 audit · 앱 셸·로그인·관리 UI (2027-01-02)

- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts, src/lib/session.ts, src/assets/logo.svg, public/favicon.svg (+ 토큰 확인용 src/index.css, DESIGN.md, src/composables/useToast.ts)
- 감사자: 이번 수정에 참여하지 않은 독립 감사. 읽기 전용
- 방식: HEAD(4e00ba5, re4 보고서 커밋) 대비 작업 트리 diff 정독 + impeccable detect 정적 스캔 + 관련 테스트·타입 검사
  - 정적 스캔(53개 파일, regex): 안티패턴 0건, 권고 0건. regex 한정이라 대비·작은 글자 규칙은 미실행
  - 테스트: Login·session·mobileShell·myProfileYear·ui(modalConsistency·roving) 6개 파일 79건 통과
  - 타입 검사: `vue-tsc --noEmit -p tsconfig.app.json` 오류 0
  - 대비: oklch → sRGB 환산 직접 계산
  - 렌더 실측: 미실행. 관리 화면은 관리자 세션 없이 렌더 불가 → 셀 패딩·글자 폭 계산으로 추정
- 채점 기준: re4 P3 6건 + "20점 도달에 필요한 것" 목록 고정(re4 P2 0건). 점수는 현재 코드로 독립 채점
- 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 회원 3h·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기, 인쇄 전용 11px

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | re4 항목(토스트 `×` 흐림) 해결. 새로 생긴 문제 2건: 회원 검색 결과 건수가 낭독되지 않음(4.1.3), 계정 버튼 '미응답' 호박색이 호버 바탕 위에서 3.47:1 |
| 2 | 성능 | 4 | 로고 SVG 1개(약 1.3KB)를 셋이 같이 씀. 검색 필터는 computed 한 번. 회귀 없음 |
| 3 | 테마·토큰 | 4 | `--overlay` DESIGN.md 기재 완료. 화면 코드 직접 색값 0건. 로고 SVG 직접 hex는 그림 자산이라 감점 없음 |
| 4 | 반응형 | 3 | 막힘 사유 글자화·휴면 줄 접힘 해결. 새 회원 검색 칸이 툴바 밖인데 xs(모바일 32px). 375px 렌더 실측은 여전히 없음 |
| 5 | 구현 일관성 | 4 | re4 감점 요인 5건(로그아웃 잠금, 라벨 문자열 분기, 로고 이모지, `--overlay`, Select 주석) 전부 해결. 남은 것은 문서·마크업 잔손질 수준 |
| **합계** | | **18/20** | **Excellent (마무리만 남음)** |

- re4 와 총점은 같음. 구성이 바뀜: 구현 일관성 3→4, 접근성 4→3(새 기능에서 생긴 결함)

## 구현 일관성 판정

- 판정: 통과
- 근거
  - "같은 규칙을 두 곳에 적용할 때 한 곳만 따라옴" 패턴 세 쌍이 이번 회차에 모두 맞춰짐
    - 막힘 사유: 좁은 화면 hint ↔ 넓은 화면 버튼 아래 글자(AdminMembers.vue:516-519, 844-846)
    - 저장 중 잠금: 강제 변경 창(App.vue:230) ↔ 계정 창 로그아웃(LoginModal.vue:85, 99, 120)
    - 문서: `--overlay` 토큰 ↔ DESIGN.md(30, 118), Select 주석 ↔ 실제 기본값(Select.vue:24, 95)
  - 임시 PIN 분기를 의미 인자 `PinChangeMode` 하나로 통일(useAuth.ts:119-133, PinChangeForm.vue:18-22, App.vue:228). 칸 이름·오류 문구가 같은 값에서 나옴
  - 로고 단일 출처화: src/assets/logo.svg 하나를 Layout.vue:120, Login.vue:40, NotFound.vue:18 가 씀. favicon 도 같은 그림에 `--primary`(#1b7e2a) 바탕. DESIGN.md:203 에 규칙 기재
  - 정적 탐지기 안티패턴·권고 0건
- 남은 감점 요인 없음(잔손질은 P3 로 분리)

## 이전 목록 판정표 (re4 P3 6건 + "20점 도달에 필요한 것")

| # | re4 항목 | 판정 | 근거(파일:라인) |
|---|----------|------|-----------------|
| 1 | (P3·반응형) 넓은 화면 관리 버튼 막힘 사유가 title 뿐 | 해결 | AdminMembers.vue:516-519 `blockNote()`, 844-846 `!compact` 일 때 버튼 아래 13px 글자로 노출. 본인 줄·마지막 관리자 줄 모두 포함. `aria-describedby` 연결은 없으나 같은 칸 글자라 표 낭독 시 함께 읽힘 |
| 2 | (P3 신규·구현) 계정 창 PIN 저장 중 로그아웃 버튼 활성 | 해결 | LoginModal.vue:85 `dialogBusy = savingAttendance ‖ pinSaving`, 99 로그아웃 `:disabled="dialogBusy"`, 120 참석 취소도 같은 조건 |
| 3 | (P3·반응형) 좁은 화면 휴면 줄 nowrap 넘침 위험 | 해결 | AdminMembers.vue:773-780 "휴면"과 "연월~" 각각만 nowrap, 사이에서 접힘. 셀 폭 계산: 375px 카드 안쪽 약 325px, 5자 이름 기준 네 열 합 약 319px |
| 3 | (P3·반응형) 375px 관리 표 렌더 실측 | 미해결 | 이번 회차도 관리자 세션 없이 렌더 불가. 위 수치는 계산 추정 |
| 4 | (P3·접근성) 토스트 닫기 `×` opacity-70 | 해결 | Toaster.vue:62 opacity 제거, 호버는 `bg-foreground/10` 바탕으로 표시. 흰 글자/빨강 바탕 원래 대비 유지 |
| 5 | (P3 신규·구현) 임시 PIN 분기를 라벨 문자열로 비교 | 해결 | useAuth.ts:119 `PinChangeMode`, 122-123 `oldPinLabel()`, 133 `mode === 'temporary'`. App.vue:228 `mode="temporary"` |
| 6 | (P3·묶음) 로고 이모지 🏌️ | 해결 | Layout.vue:120, Login.vue:40, NotFound.vue:18 `<img :src="logoUrl" alt="">`. src·public 에 🏌️ 검색 0건 |
| 6 | (P3·묶음) DESIGN.md `--overlay` 미기재 | 해결 | DESIGN.md:30 frontmatter, 118 Colors 절 설명 |
| 6 | (P3·묶음) Select.vue:24 주석 드리프트 | 해결 | Select.vue:24 "없으면 '선택 불가'", 95 실제 기본값과 일치 |

- 해결 8 / 미해결 1 (렌더 실측만 남음)
- "20점 도달에 필요한 것" 목록 중 코드로 할 수 있는 항목은 전부 반영. 렌더 실측만 미이행

## 요약

- 점수 18/20 (Excellent), re4 와 동일
- 건수: P0 0 · P1 0 · P2 0 · P3 5
- 이번 회차 변경: 로고 SVG 교체, 계정 버튼 참석 응답 상태 표시, 회원 이름 검색, 막힘 사유 글자화, PIN 모드 인자화, 토스트 터치 일시정지, Button `bar`·Input/Select `cell` 크기 추가, Textarea 신설
- 상위 문제
  1. 회원 검색 결과 건수가 화면 낭독기에 안 알려짐(새 기능)
  2. 계정 버튼 '미응답' 호박색이 호버 바탕 위에서 3.47:1(새 기능)
  3. 회원 검색 칸이 툴바 밖인데 모바일 32px
  4. 375px 관리 표 렌더 실측 부재

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|-----------|------|-----------|-----------|
| P3 (신규) | src/pages/AdminMembers.vue:735-737, 852-853 | 검색 결과 안내가 낭독되지 않음. "회원 없음" 문단은 `v-if` 로 새로 생기는 `role="status"` 라 브라우저·낭독기 조합에 따라 무시됨(Toaster.vue:10-13 주석이 같은 이유로 컨테이너를 상주시킴). 결과가 있을 때의 "검색 N명 / M명" 줄은 라이브 영역이 아님. 입력 중 몇 명이 걸렸는지 낭독 사용자가 알 수 없음(WCAG 4.1.3) | /impeccable harden | 아니오 |
| P3 (신규) | src/components/Layout.vue:169, src/components/ui/Button.vue:13 | 계정 버튼 '미응답' 글자 `text-warning` 이 outline 버튼 호버 바탕(`--accent`) 위에서 3.47:1. 평상시 흰 바탕은 4.79:1 로 통과. 마우스 호버 한정이지만 iOS 는 탭 뒤 호버가 남음. 같은 줄 "참석 응답" muted 글자는 4.57:1 로 통과 | /impeccable polish | 예 (Button outline 호버) |
| P3 (신규) | src/pages/AdminMembers.vue:725-733 | 회원 검색 칸이 `size="xs"`(모바일 32px). 사용자 결정의 xs 32px 는 툴바용인데, 이 칸은 표 위 단독 입력이라 PRODUCT.md 원칙 1(44px) 대상. AA(24px)는 통과 | /impeccable adapt | 아니오 |
| P3 | src/pages/AdminMembers.vue:756-847 | 375px 회원 관리·접속 기록 렌더 실측 없음. 계산상 5자 이름까지 약 6px 여유라 6자 이상 이름·"관리자" 배지 조합은 넘칠 수 있음 | /impeccable adapt | 아니오 |
| P3 (신규) | src/assets/logo.svg:1, DESIGN.md:203 | (묶음) 로고 SVG 루트에 `role="img"` 와 `aria-hidden="true"` 가 함께 있어 뜻이 모순(지금은 `<img alt="">` 로만 쓰여 영향 없음, 인라인으로 옮기면 문제). 로고 전용 색(금색 #f2b632, 먹색 #173d22)이 DESIGN.md Colors 에 "로고 한정 예외"로 적혀 있지 않아 다른 화면에서 금색을 가져다 쓸 여지 | /impeccable polish | 예 (셸 3곳·favicon·문서) |

- 새로 생긴 문제: 4건(검색 낭독, 호버 대비, 검색 칸 높이, 로고 마크업·문서). 전부 새 기능 또는 새 자산에서 나옴. 동작 결함 없음

## 패턴·구조적 문제

- 지난 회차 패턴("두 곳 중 한 곳만 따라옴")은 해소됨
- 이번 회차 패턴: 새 기능을 붙일 때 기존 부품의 주변 상태를 같이 확인하지 않음
  - 검색 추가 시 결과 안내의 라이브 영역 규칙(Toaster 에 이미 있는 지식)을 안 따름
  - 상태 글자에 의미색을 넣을 때 outline 버튼 호버 바탕과의 대비를 안 봄
  - 입력 칸 크기를 툴바 규격에서 그대로 가져옴

## 잘 된 점

- re4 의 코드 항목 8건을 모두 근거 있게 고침. 특히 PIN 모드를 의미 인자로 바꾸면서 칸 이름 함수(`oldPinLabel`)까지 한 곳에 모음
- 로고를 한 파일로 만들고 favicon·헤더·로그인·404 가 같은 그림을 씀. 규칙을 DESIGN.md:203 에 남김
- 계정 버튼에 참석 응답 상태를 붙여 창을 열지 않고 확인 가능. aria-label 이 보이는 글자 순서(이름 → 참석 응답 → 상태)로 시작해 2.5.3 충족(Layout.vue:163)
- 토스트가 터치로 누르고 있는 동안 멈춤(Toaster.vue:37-39). `pointercancel` 도 처리해 멈춤이 남지 않음
- 휴면 줄 접힘 지점을 "휴면"/"연월~" 사이 하나로 제한해 읽는 단위를 지킴
- 테스트 79건 통과, 타입 오류 0, 탐지기 권고 0건 유지

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

- 접근성 3→4
  - AdminMembers.vue 검색 결과를 상주하는 라이브 영역 하나로 알림. 예: 표 위에 늘 있는 `<p role="status" aria-live="polite">` 에 "검색 N명" 또는 "회원 없음" 글자만 바꿔 넣기
  - Layout.vue:169 '미응답' 글자가 호버 바탕에서도 4.5:1 이상. 예: 호버 시 `text-foreground` 로 바꾸거나, 계정 버튼 호버 바탕을 `--muted` 수준으로 옅게
- 반응형 3→4
  - AdminMembers.vue:729 검색 칸을 기본 크기(모바일 44px)로
  - 관리자 세션으로 회원 관리·접속 기록 375px 렌더 실측(6자 이름 + "관리자" 배지 + 휴면 줄 조합 포함). 넘치면 이름 열 말줄임 또는 배지 축약
- 유지 조건(점수 4 차원)
  - logo.svg 루트의 `role="img"` 또는 `aria-hidden` 중 하나 정리, DESIGN.md 에 로고 전용 색 예외 한 줄
  - 새 부품(Textarea, Button `bar`, Input/Select `cell`)을 쓰는 화면이 늘어도 DESIGN.md 크기 규칙과 같은 값 유지

## 추천 순서

1. [P3] /impeccable harden: 회원 검색 결과 상주 라이브 영역
2. [P3] /impeccable polish: 계정 버튼 '미응답' 호버 대비, 로고 마크업·문서 정리
3. [P3] /impeccable adapt: 검색 칸 44px, 375px 관리 표 렌더 실측

수정 후 `/impeccable audit` 재실행으로 점수 확인.
