# re1 audit · 앱 셸·로그인·관리 UI (2027-01-01)

- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminMembers.vue, src/pages/AdminLogs.vue, src/pages/NotFound.vue, src/components/ui/*, src/lib/session.ts, src/index.css
- 방식: 코드 정독 + 토큰 대비 계산(oklch→sRGB, WCAG 식) + impeccable detect
  - 소스 정적 스캔(47개 파일): 안티패턴 0건, 권고 2건(13px, 사용자 결정이라 제외)
  - 렌더 스캔: 임시 dev 서버에서 로그인 화면만 375×740 실측, 발견 0건. 로그인 뒤 화면(관리 표·계정 창·더보기)은 세션이 없어 렌더 실측 불가 → 코드 근거로 판단
- 이전 보고서 미참조. 독립 판단
- 제외(사용자 결정): 툴바 xs 규격(32/28px·13px, 모바일 입력 16px), 한도=빨강, 본문 14px·보조 13px, 유휴 자동 로그아웃(회원 3시간·관리자 30분), 개조식 명사형 문구, 메뉴 "27년 핸디" 고정 명칭

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | 입력·선택 칸 테두리 대비 1.39:1(WCAG 1.4.11 미달). 초록 틴트 위 초록 글자 4.40:1 |
| 2 | 성능 | 4 | 라우트 전부 지연 로딩, 글꼴 preconnect·swap, 레이아웃 스래시 없음 |
| 3 | 테마·토큰 | 3 | 토큰 체계 견고. `--input`=`--border`라 컨트롤 경계 전용 토큰 없음, `primary/10` 틴트 조합이 AA 미달 |
| 4 | 반응형 | 3 | 44px 기준·safe-area·하단 탭·compact 표 양호. 계정 창 로그아웃 32px |
| 5 | 구현 일관성 | 3 | 탐지기 0건, 공용 컴포넌트 일관. Alert role 고정, 정적 Badge에 hover, 문서 드리프트 |
| **합계** | | **16/20** | **Good (약한 차원 보강)** |

## 구현 일관성 판정

- 판정: 통과
- 근거
  - 모든 모달이 Dialog 하나(포커스 가둠·복귀, Esc 스택, busy·dismissible·closeOnOutside 분리)를 거침
  - 표·상세 창·드롭다운이 RowDetailButton·RowDetailDialog·DropdownMenu 공용 부품으로 통일
  - 의미색·그림자·반경이 `:root` 토큰 한 곳에서 나옴. 화면에 직접 색값 없음(Dialog 배경막 제외)
  - 탐지기 정적·렌더 스캔 모두 안티패턴 0건
- 감점 요인: Alert가 모든 변형에 role="alert" 고정, 정적 Badge의 hover 상태, 범용 Select에 도메인 문구, DESIGN.md와 index.css 수치 불일치

## 요약

- 점수 16/20 (Good)
- 건수: P0 0 · P1 1 · P2 5 · P3 6
- 상위 문제
  1. 입력·선택 칸 테두리 1.39:1 → 중장년 사용자가 로그인 PIN 칸 경계를 못 찾을 위험
  2. 초록 틴트 위 초록 글자(PIN 변경 완료 안내, 더보기 활성 항목) 4.40:1
  3. 오류 토스트 설명 글자 4.32:1
  4. Alert의 role="alert" 고정으로 role="status" 안에 라이브 영역 중첩 → 이중 낭독
  5. 계정 창 로그아웃 버튼 모바일 32px(툴바 아님)

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|-----------|------|-----------|-----------|
| P1 | src/index.css:75, src/components/ui/Input.vue:70, src/components/ui/Select.vue:80 | 입력·선택 칸 테두리(`--input` oklch 0.88)와 배경 대비 1.39:1. 칸 바탕(background 0.99)과 카드(0.98)도 거의 같아 경계 단서가 테두리뿐. WCAG 1.4.11(3:1) 미달. 로그인 PIN 칸·회원 추가 칸 전부 해당 | /impeccable colorize | 예 (토큰·Input·Select, 앱 전체 입력 칸) |
| P2 | src/components/PinChangeForm.vue:170-172, src/components/Layout.vue:238 | `text-primary` on `bg-primary/10` 4.40:1. 14px 안내문·16px 굵은 메뉴 모두 큰 글자 기준 미달이라 4.5 필요. 성공 안내와 더보기 활성 항목이 해당 | /impeccable colorize | 예 (primary 틴트 조합 패턴) |
| P2 | src/components/ui/Toaster.vue:45 | 오류 토스트 설명 `opacity-90` → 흰 글자/빨강 4.32:1. 같은 창 닫기 `×`(57행, opacity-70)는 3.00:1로 경계값 | /impeccable colorize | 예 (전역 토스트) |
| P2 | src/components/ui/Alert.vue:32, src/components/LoginForm.vue:124, src/components/PinChangeForm.vue:169 | Alert가 정보·성공 안내에도 role="alert". 바깥 role="status"와 중첩돼 낭독기에 따라 두 번 읽힘(Toaster.vue:14 주석이 같은 문제를 이미 경계함). 자동 로그아웃 안내가 마운트 시 alert로 끼어듦 | /impeccable harden | 예 (Alert 공용) |
| P2 | src/components/LoginModal.vue:93 | 계정 창 로그아웃 `size="xs"` → 모바일 높이 32px. 툴바가 아닌 창 안 주요 동작이라 44px 원칙 적용 대상. WCAG 2.5.8(24px)은 통과 | /impeccable adapt | 아니오 |
| P2 | src/components/ui/Dialog.vue:107-109, src/components/Layout.vue:67,72-77 | 닫을 때 `lastFocused` 복귀만 하고 연결 여부 미확인. 더보기에서 메뉴 선택 시 Layout이 main에 준 포커스를 Dialog 복귀 감시가 늦게 실행돼 더보기 버튼으로 되돌릴 가능성(감시 실행 순서 기준 추정, 렌더 미확인). 로그아웃·로그인 성공 뒤에는 v-if로 사라진 헤더 버튼에 복귀 → 포커스가 body로 빠짐 | /impeccable harden | 예 (Dialog 공용) |
| P3 | src/components/LoginForm.vue:177-184 | `ids.rememberHint`를 만들고 Checkbox에 aria-describedby로 연결 안 함 → "켜도 3시간…자동 로그아웃" 안내가 체크박스와 함께 읽히지 않음 | /impeccable clarify | 아니오 |
| P3 | src/components/LoginForm.vue:144 | 회원 목록 실패 시 "다시 시도" `size="xs"`(32px). 로그인 전 유일한 복구 동작 | /impeccable adapt | 아니오 |
| P3 | src/components/ui/Badge.vue:7,11-13 | 정적 span 배지에 hover 색 변화·focus ring 클래스. 관리 표의 등급·구분 배지가 눌리는 것처럼 반응 | /impeccable polish | 예 (Badge 공용) |
| P3 | src/components/ui/Select.vue:89, src/components/ui/Dialog.vue:146 | 범용 Select가 disabled 옵션에 " (예정)" 도메인 문구를 강제로 붙임. Dialog 배경막 `bg-black/50` 직접 값(토큰 밖 유일한 색) | /impeccable polish | 예 |
| P3 | src/components/Layout.vue:116, src/pages/Login.vue:36, src/pages/NotFound.vue:18 | 로고가 이모지 🏌️. OS마다 그림·색이 달라 favicon.svg·theme-color 초록과 따로 놂 | /impeccable polish | 예 (셸 3곳) |
| P3 | DESIGN.md:120,176 ↔ src/index.css:42-45 | 표 글자(0.75rem vs 모바일 14px)·"본문은 16px"(vs 본문 14px 결정)·xs 13px 미기재 등 문서와 코드 수치 불일치. 탐지기 13px 권고의 원인 | /impeccable document | 예 (디자인 문서) |

## 패턴·구조적 문제

- 대비 부족이 모두 "흐린 변형" 한 가지 방식에서 나옴: `--input` 테두리, `primary/10` 위 primary 글자, `opacity-90/70` 글자. 토큰 값 자체(muted 글자 6.3:1, primary 5.0:1, destructive 5.3:1)는 전부 AA 통과
- 공용 Dialog·Alert의 작은 결함이 모든 관리 창·계정 창으로 번지는 구조. 고치면 한 곳으로 전부 해결됨

## 잘 된 점

- 모달: 포커스 가둠, 창 스택 단위 Esc, 저장 중 닫기 차단(busy), 입력 창 바깥 터치 닫기 차단, 임시 PIN 창 닫기 불가
- 셸: 본문 바로가기(해시 라우터 대응), 라우트 전환 시 main 스크롤·포커스 초기화, 라우트별 document.title, h1 중복 방지
- 모바일: 하단 탭 5칸 제한과 더보기, safe-area 좌우·하단, 입력 16px(iOS 확대 방지), 체크박스 가상 44px 터치 영역
- 관리 표: 좁은 폭에서 열 숨김 + 줄 상세 창 + "⋯" 메뉴, 막힌 동작의 이유를 title 대신 글자(hint)로 표시
- 오류 문구: 서버 사유를 사람 말로 번역, 창 안 오류는 창 안에, 칸별 오류는 aria-describedby 연결 후 첫 오류 칸으로 포커스
- 움직임 줄이기: 회전 아이콘이 멈출 때 "불러오는 중" 글자로 대체(AdminMembers.vue:637, AdminLogs.vue:285)
- 성능: 모든 페이지 지연 로딩, 요청 순번으로 늦은 응답 무시, 토큰 조회 캐시

## 18점 도달에 필요한 것

- 현재 16점. 접근성 3→4, 테마·토큰 3→4로 +2 가능. 둘 다 같은 토큰 작업으로 해결됨
- 접근성 +1
  - `--input`을 배경 대비 3:1 이상으로 분리(P1)
  - primary 틴트 위 글자를 4.5:1 이상 확보(P2): 더 어두운 초록 글자 토큰 또는 틴트 제거
  - 오류 토스트 설명 opacity 제거(P2)
  - Alert role을 변형별로 분리(정보·성공은 status, 오류만 alert)(P2)
  - Dialog 복귀 대상이 DOM에 없거나 라우트가 바뀐 경우 복귀 생략(P2)
- 테마·토큰 +1
  - 컨트롤 경계 전용 토큰(`--input`을 `--border`와 분리), 틴트 위 강조 글자 토큰, 배경막 토큰 추가
  - DESIGN.md 수치를 index.css 결정(본문 14px·표 14px·xs 13px)과 일치(P3)
- 반응형까지 4로 올리려면(19점): 계정 창 로그아웃·회원 목록 재시도를 44px로, 로그인 뒤 관리 표 375px 렌더 실측(휴면 라벨 긴 줄 포함)

## 추천 순서

1. [P1] /impeccable colorize: `--input` 경계 대비, primary 틴트 글자, 토스트 설명 대비
2. [P2] /impeccable harden: Alert role 분리, Dialog 포커스 복귀 가드
3. [P2] /impeccable adapt: 계정 창 로그아웃·재시도 버튼 44px
4. [P3] /impeccable document: DESIGN.md 수치 동기화
5. /impeccable polish: Badge hover 제거, Select 도메인 문구 분리, 로고 이모지 정리

수정 후 `/impeccable audit` 재실행으로 점수 확인.
