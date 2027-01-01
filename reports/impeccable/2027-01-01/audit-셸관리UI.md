# Impeccable audit: 셸·관리·공용 UI (2027-01-01)

- 대상 : App.vue, Layout.vue, Login.vue, LoginModal.vue, AdminLogs.vue, AdminMembers.vue, NotFound.vue, ui/*, index.css (토스트 타이머 확인용 useToast.ts 참조)
- 방식 : 소스 판독 + detector(정규식 모드, 44파일). 렌더 실측 없음(관리자 로그인 필요 화면). 코드 수정 없음
- 기준 : 이전 audit3-셸관리UI.md(16/20, P2 9·P3 10), 00_통합표.md
- 제외(사용자 확정 결정) : 툴바 Button/Select xs 32px·13px, 본문 14px, 한도 빨강, 모바일 Input·Select 16px, 삭제한 안내문구. detector advisory 2건(Button.vue:23, Select.vue:48의 13px)은 이 결정에 해당해 건수 제외

## 점수

| # | 차원 | 점수 | 핵심 근거 |
|---|---|---|---|
| 1 | 접근성 | 3 | 막힌 메뉴 항목의 이유 문구가 opacity-50 으로 약 2:1. 나머지(포커스 가둠·복원, 탭 roving, 표 caption, 오류 연결)는 양호 |
| 2 | 성능 | 4 | 요청 순번 가드, 레이아웃 읽기 최소, 과한 효과 없음 |
| 3 | 테마 | 3 | 토큰 일원화 양호. 오버레이 bg-black/50, 죽은 분기의 text-white, shadow-md 3곳이 DESIGN.md "그림자는 카드에 아주 약하게만" 과 어긋남 |
| 4 | 반응형 | 3 | body min-h-screen 과 셸 h-dvh 충돌 잔존, 회원 관리 compact 표가 main 안에 두 번째 세로 스크롤 상자 생성 |
| 5 | 구현 무결성 | 3 | 로그인 폼 이중 구현, index.css 규격 주석이 실제와 다름, 연도·관리자 실명 하드코딩 |
| **합계** | | **16/20** | **Good** |

- 건수 : **P0 0 / P1 0 / P2 4 / P3 11**
- 이전 대비 : 점수 동일(16). 이전 P2 9건 중 5건 해소, 1건 부분 해소, 1건은 형태가 바뀌어 새 P2로 재등록, 2건 잔존

## 구현 무결성 판정

- 통과. 토큰·컴포넌트 규약(Dialog, DialogFooter, AsyncState, RowDetail*, DropdownMenu)이 관리 화면 두 곳과 셸에 일관 적용됨
- detector : 안티패턴 0건. advisory 2건은 확정 결정(13px)이라 제외. 정규식 모드라 대비·작은 글자 규칙은 미실행
- 감점 사유는 중복 구현과 문서 주석 불일치 수준. 제품 고유성 훼손 없음

## 이전 항목 처리 현황

| 이전 # | 내용 | 상태 | 근거 |
|---|---|---|---|
| P2-1 | 폼 모달 바깥 터치로 닫힘 | 해소 | Dialog.vue:29,124 closeOnOutside, AdminMembers.vue:691,739,759,785, LoginModal.vue:152 |
| P2-2 | 회원 선택 오류가 Select 에 미연결 | 해소 | Login.vue:126-127, LoginModal.vue:213-214 aria-invalid·describedby |
| P2-3 | DropdownMenu hint 12px·대비 | 부분 | 크기는 14px(139행). 대비는 남아 아래 P2-1 로 재등록 |
| P2-4 | 토스트 hover·focus 중 타이머 진행 | 해소 | useToast.ts:103-111 pause/resume, Toaster.vue:32-35 |
| P2-5 | body min-h-screen vs h-dvh | 잔존 | 아래 P2-2 |
| P2-6 | 유휴 로그아웃 안내 6초 | 해소 | App.vue:135 duration 0 |
| P2-7 | compact 표 sticky 무력화 | 형태 변경 | 70dvh 내부 스크롤로 sticky 는 살렸으나 이중 스크롤 발생. 아래 P2-4 |
| P2-8 | 휴면·시작월 자유 텍스트 | 해소 | AdminMembers.vue:711,768 type="month" (데스크톱 폴백은 P3-10) |
| P2-9 | 로그인 폼 이중 구현 | 잔존 | 아래 P2-3 |

## P2 (4건)

| # | 파일:라인 | 문제 | 영향 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|---|
| 1 | src/components/ui/DropdownMenu.vue:133,139 | 막힌 항목에 disabled:opacity-50 이 버튼 전체에 걸려 이유 문구(text-muted-foreground)까지 약 2:1 로 흐려짐 | "본인 계정 변경 불가"·"마지막 관리자" 같은 막힘 이유를 중장년 관리자가 읽기 어려움. 이유 문구는 비활성 컨트롤 라벨이 아니라 안내문이라 WCAG 1.4.3 면제 대상 아님 | colorize | 예(DropdownMenu) |
| 2 | src/index.css:191, src/components/Layout.vue:93 | body 최소 높이 100vh(min-h-screen)와 셸 100dvh 가 공존. iOS Safari 도구 막대가 보이는 상태에서 문서가 그 차이만큼 넘쳐 창 스크롤 발생 가능 | Layout.vue:172-173 주석이 막으려는 "창 전체 스크롤·끌려 올라감" 재발 경로. 실기기 확인 필요 | adapt | 예(index.css) |
| 3 | src/pages/Login.vue:107-168, src/components/LoginModal.vue:193-255 | 로그인 폼 두 벌(검증·오류·회원 목록 실패 상태까지 복붙). id 도 member-select·pin-input 으로 동일. 목록 실패 시 Label for 가 div(role=status)를 가리킴(Login.vue:109-116, LoginModal.vue:196-203) | 한쪽만 고치는 회귀 위험. 두 곳이 동시에 그려지면 id 충돌 | extract | 아니오(두 파일 동시 수정, 새 공용 컴포넌트 생성) |
| 4 | src/pages/AdminMembers.vue:572-576 | compact(<640px)에서 표를 70dvh 상자 안에서 스크롤시킴. main 안에 두 번째 세로 스크롤 상자가 생김 | index.css:30-32 "세로 스크롤 상자는 main 하나" 규약 위반. 375px 에서 표 안 스크롤이 끝나야 페이지가 움직여 손가락이 갇히는 느낌 | adapt | 아니오 |

### 의심(렌더 확인 필요, 건수 제외)

- AdminMembers.vue:559,631-675 : 640~약 900px 에서 버튼 4개 + 7열 nowrap 으로 카드(w-min min-w-full)가 컨테이너를 넘어 main 가로 스크롤 가능. 관리자 계정으로 768px 실측 필요 (adapt)

## P3 (11건)

| # | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| 1 | src/index.css:38-40 | 툴바 규격 주석이 "모바일 44px·14px, sm 이상 32px·12px". 실제와 확정 결정은 모바일 32px, sm 28px, 13px | document | 예 |
| 2 | src/index.css:177-188 | reduced-motion 에서 전역 0.01ms 차단. 새로고침 spin(AdminLogs.vue:260, AdminMembers.vue:552)과 골격 pulse 가 멈춰 "진행 중" 단서 소실 | animate | 예 |
| 3 | Toaster.vue:37, DropdownMenu.vue:120, RankBadge.vue:22, Dialog.vue:142 | shadow-md·shadow-lg. DESIGN.md 는 카드의 약한 그림자만 허용 | quieter | 예 |
| 4 | src/components/Layout.vue:27-28,126,195,203,235 | accent(주의색) 분기를 쓰는 메뉴가 없음. 죽은 분기에 text-white 하드코딩 | distill | 아니오 |
| 5 | src/components/Layout.vue:41-43, src/pages/Login.vue:166 | "27년 핸디" 메뉴명, 관리자 실명(서종환·조학영) 하드코딩. 해가 바뀌거나 관리자가 바뀌면 코드 수정 필요 | harden | 아니오 |
| 6 | src/components/ui/Toaster.vue:31,48 | 오류 토스트 role=alert 가 role=status 라이브 영역 안에 중첩(중복 낭독 가능). 동작 버튼 min-h-9(36px) | harden | 예 |
| 7 | src/pages/AdminMembers.vue:186-195,282 | 같은 모달에서 사유 오류는 창 안 Alert, 통신 오류는 토스트. 등급 변경은 실패해도 창을 닫고 토스트만 띄움 | harden | 아니오 |
| 8 | src/pages/AdminLogs.vue:312,186-189 | PIN 실패·잠금·PIN 초기화 줄은 "로그인" 열에 발생 시각이 들어감. 열 제목과 값의 뜻 불일치 | clarify | 아니오 |
| 9 | src/pages/AdminMembers.vue:594, src/pages/AdminLogs.vue:329 | 이름 칸이 TableCell rowHeader 를 쓰지 않음(공용 Table 에는 이미 지원됨). 화면 낭독기가 값의 주인을 못 읽음 | harden | 아니오 |
| 10 | src/pages/AdminMembers.vue:227-241,711,768 | type="month" 미지원 브라우저(데스크톱 Firefox·Safari)는 텍스트 칸으로 폴백. 회원 추가는 이름 공백·기준핸디 범위를 보내기 전에 검증하지 않음(서버 reason 으로만 안내) | harden | 아니오 |
| 11 | src/components/ui/Badge.vue:7, src/pages/NotFound.vue:23 | 배지·경로 표시 12px(text-xs). 본문 14px 기준 미만 | typeset | 예(Badge) |

## 잘 된 점

- Dialog : 열 때 첫 입력으로 포커스, Tab 가둠, 닫을 때 복원, 닫기 버튼 44px, 입력 모달은 바깥 터치 닫힘 차단
- 토스트 : 오류 8초, hover·focus 중 정지, 유휴 로그아웃 안내는 직접 닫을 때까지 유지
- 셸 : 화면 전환 시 main 스크롤·포커스 초기화, 본문 바로가기, 하단 탭 활성에 막대+굵기 병행(색만 의존 없음), 관리자 6개 메뉴는 더보기로 접음
- 관리 화면 : 요청 순번으로 늦은 응답 무시, 줄 단위 busy 잠금, 서버가 거절할 조작은 미리 잠그고 이유 표시, 임시 PIN 1회 표시 후 폐기
- 표 : caption, scope=col, 가로 넘침 그라데이션 힌트, 좁은 폭 열 숨김 + 줄 상세 창

## 18점 도달 조건 (현재 16 → +2)

아래 두 묶음 중 두 차원을 각 1점 올리면 18점.

- 반응형 3→4
  - P2-2 해소 : body 의 min-h-screen 제거 또는 셸과 같은 dvh 기준으로 통일. iOS Safari 실기기에서 창 스크롤 없음 확인
  - P2-4 해소 : compact 회원 표의 70dvh 내부 스크롤 제거. 열 수가 적어 가로 스크롤이 필요 없다면 scroll=false 로 main sticky 사용
  - 의심 항목 실측 : 640·768·900px 에서 회원 관리 표 가로 넘침 없음 확인
- 구현 무결성 3→4
  - P2-3 해소 : LoginForm 공용 컴포넌트 추출, id 중복·Label 대상 정리
  - P3-1 주석 정정, P3-4 죽은 accent 분기 제거
  - P3-5 "27년"을 데이터(기준핸디 확정 연도)에서 파생, 관리자 이름을 데이터에서 조회
- 대안 : 접근성 3→4
  - P2-1 해소(막힌 항목 이유 문구를 opacity 밖으로 빼 4.5:1 확보)
  - P3-6 라이브 영역 중첩 정리, P3-9 rowHeader 적용, P3-2 reduced-motion 에서 spin 대신 정적 "불러오는 중" 문구 유지

## 권장 순서

1. [P2] `/impeccable adapt` : index.css body 높이(P2-2, 공유 자원, 메인 순차), AdminMembers compact 스크롤(P2-4), 640~900px 실측
2. [P2] `/impeccable colorize` : DropdownMenu 막힘 이유 대비(P2-1, 공유 자원)
3. [P2] `/impeccable extract` : LoginForm(P2-3)
4. [P3] `/impeccable harden` : P3-5·6·7·9·10
5. [P3] `/impeccable document` : index.css 규격 주석(P3-1)
6. [P3] `/impeccable quieter`·`distill`·`clarify`·`typeset`·`animate` : P3-3·4·8·11·2
7. `/impeccable polish` 후 재감사
