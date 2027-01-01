⚠️ DEGRADED: single-context (서브에이전트 안에서 실행, Agent 도구 없음. 평가 A(설계 검토) 완료 후 평가 B(감지기) 결과 대조)

# re2 critique · 앱 셸·로그인·관리 UI

- 일자: 2027-01-01
- 모드: Operate (회원 관리·접속 기록·계정 창), 로그인 화면 포함
- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts
- 근거 파일(읽기만): src/lib/session.ts, src/lib/redirect.ts, src/components/ui/dialogStack.ts, src/composables/useToast.ts, src/components/ui/AsyncState.vue
- 채점 기준: re1 보고서의 "35점 도달에 필요한 것" 6항목 고정. 점수는 현재 코드 기준 독립 채점
- 렌더 실측: 안 함. 코드 근거 판단, 화면 크기 판단은 Tailwind 클래스 계산값
- 제외한 사용자 결정: 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 회원 3시간·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자
- 소스 수정: 없음

## 휴리스틱 점수

| # | 휴리스틱 | re1 | re2 | 핵심 근거 |
|---|---|---|---|---|
| 1 | 시스템 상태 가시성 | 3 | 4 | PIN 변경 성공 문구에 다른 기기 로그아웃 명시, 해제 사유에 "다른 기기에서 PIN 변경" 포함, 불러오는 중·저장 중 문구와 움직임 줄이기 대체 글자 유지 |
| 2 | 현실 세계와의 일치 | 3 | 3 | 영문 원문 노출 제거. "세션 만료"(useAuth.ts:125) 같은 기술 용어와 조사 띄어쓰기 혼재("PIN 은"/"PIN은") 남음 |
| 3 | 사용자 통제와 자유 | 3 | 4 | 로그인 상태 로고가 월간 기록 직행, 휴면 복귀 토스트에 되돌리기, 강제 PIN 창 로그아웃 출구, 저장 중 창 닫힘 방지 |
| 4 | 일관성과 표준 | 3 | 3 | 관리 창 5종 모두 바깥 누르기 닫힘 없음으로 통일, 화면 문구 em dash 0건, "PIN 변경" 탭명. 일반 PIN 변경에서 임시 PIN 안내가 그대로 나옴, 같은 통신 실패에 문구 두 벌 |
| 5 | 오류 예방 | 3 | 4 | 통신 실패 시 PIN 유지·칸 오류 표시 없음, 시도 횟수 차감 없음 안내로 재입력 반복 차단. 관리 화면 사전 잠금·확인 창 유지 |
| 6 | 기억보다 인식 | 3 | 4 | 헤더 계정 버튼 두 번째 줄 "참석 응답", 창 탭 "참석 확인·PIN 변경". 좁은 화면 메뉴 잠금 사유 글자 표시 유지 |
| 7 | 유연성과 효율 | 2 | 3 | `?redirect=` 복귀(단톡방 참석 링크 포함), 임시 PIN 공유 버튼, 필터 초기화 한 번에. 관리자 반복 작업 단축 수단은 없음(Operate 소규모 앱이라 감점 작음) |
| 8 | 미적·최소 디자인 | 3 | 3 | 장식 없음, 그림자 정리(shadow-card, 떠 있는 메뉴 그림자 제거). 로고 OS 이모지 그대로 |
| 9 | 오류 인식·진단·복구 | 2 | 4 | login·changePin 통신 오류를 `reason: 'network'`로 분리, 우리말 사유와 다음 행동 제시, 서버 원문 비노출. describeError 도 한글 아닌 원문 차단 |
| 10 | 도움말·문서 | 3 | 3 | 임시 PIN·잠금·휴면·삭제 불가 제자리 설명 양호. 휴면 회원이 로그인 명단에서 빠지는 이유 안내는 여전히 없음 |
| **합계** | | **28/40** | **35/40** | **Excellent 경계 (87.5%)** |

## 이전 "35점 도달에 필요한 것" 판정

| # | 항목 | 판정 | 근거(파일:라인) |
|---|---|---|---|
| 1 | 9번 오류 복구: login·changePin 통신 오류 분리, PIN 유지, 폼 아래 우리말 안내 | 해결 | useAuth.ts:35, :41, :45-66(callRpc 가 던진 예외·error 응답 모두 network 판정), :103-107(로그인 문구), :126-129(PIN 변경 문구) · LoginForm.vue:109-112(network·error 때 PIN 칸 오류 표시·삭제 없음) · PinChangeForm.vue:95-101 · errors.ts:38-41(한글 아닌 원문 비노출) |
| 2 | 7번 유연성: 가드가 `?redirect=` 부착, 로그인 성공 시 복귀, 유휴 로그아웃도 전달 | 해결 | router/index.ts:105-111, :117-125 · redirect.ts:8-12(바깥 주소·없는 경로 차단) · Login.vue:21, :28-30 · App.vue:147, :165. `#/attendance?month=` 는 AUTH_REQUIRED(router/index.ts:99)라 로그인 뒤 참석 창이 App.vue:41 에서 열림 |
| 3 | 6번 인식: 계정 버튼에 참석 단서, "계정" 탭명 정정 | 해결 | Layout.vue:151-166(두 번째 줄 "참석 응답", 44px 안 14px·13px) · LoginModal.vue:102-103("참석 확인"·"PIN 변경"). 단, 미응답 여부와 무관한 고정 문구(아래 P3) |
| 4 | 3번 통제: 로그인 상태 로고를 월간 기록 직행 | 해결 | Layout.vue:110-115 · NotFound.vue:10-12 도 같은 규칙 |
| 5 | 1번 상태 가시성: PIN 변경 성공에 다른 기기 해제, 해제 사유에 PIN 변경 포함 | 해결 | PinChangeForm.vue:178 · App.vue:126 · session.ts:114 |
| 6 | 4번 일관성: 삭제 창 바깥 누르기 통일, em dash 정리, 일반 모드 임시 PIN 언급 제거 | 부분 | 삭제 창 해결 AdminMembers.vue:1009 · em dash 해결(AdminMembers.vue:684, AdminLogs.vue:283 "· 관리자 전용", 대상 파일 화면 문구 em dash 0건, 주석만 남음) · 임시 PIN 문구 미해결 useAuth.ts:114-115, PinChangeForm.vue:102-103(oldLabel 과 무관하게 같은 문구) |

### re1 P1~P3 목록 후속

| re1 등급 | 항목 | 판정 | 근거 |
|---|---|---|---|
| P1 | 로그인·PIN 변경 통신 오류 영문 노출·PIN 칸 오표시 | 해결 | 위 1번 |
| P1 | 로그인 뒤 목적지 유실 | 해결 | 위 2번 |
| P2 | 참석 진입점 단서 없음·탭명 불일치 | 해결 | 위 3번 |
| P2 | 로고가 로그인 화면 경유 | 해결 | 위 4번 |
| P2 | 다른 기기 로그아웃 미고지 | 해결 | 위 5번 |
| P3 | 일반 PIN 변경에 임시 PIN 안내 | 미해결 | useAuth.ts:115 |
| P3 | 휴면 회원 로그인 명단 제외 안내 없음 | 미해결 | LoginForm.vue:54-59(필터), :198-200(PIN 분실만 안내) |
| P3 | 삭제 창만 바깥 누르기 닫힘 | 해결 | AdminMembers.vue:826, :917, :945, :984, :1009 모두 `close-on-outside=false` |
| P3 | 접속 기록 빈 결과에 필터 초기화 없음 | 해결 | AdminLogs.vue:129-137, :341-349 · AsyncState.vue:79(empty-action 슬롯) |
| P3 | 임시 PIN 공유 수단 없음 | 해결 | AdminMembers.vue:175-191, :1046(지원 기기만 노출, 취소는 실패로 안 봄) |
| P3 | 휴면 복귀 오탭 되돌리기 없음 | 해결 | AdminMembers.vue:430-476 · Toaster.vue:46-53(44px 버튼) |
| P3 | 로고 OS 이모지 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 |
| P3 | 제목·오류 문구 em dash | 해결 | 위 6번 |
| P3 | 404 화면 원문 경로 노출 | 해결 | NotFound.vue:18-21(경로 표시 삭제) |

## 디자인 고유성 판정

- 설계 검토: shadcn 계열 부품 위 초록 토큰 구성은 그대로. 고유성은 문구·규칙에서 나옴(임시 PIN 1회 표시와 공유 문구, 역할별 유휴 안내, 휴면 시작월 되돌리기, "시도 횟수 차감 없음"). Operate 모드에 맞는 절제
- 놓친 기회: 브랜드 표식이 여전히 이모지 🏌️. favicon·theme-color는 `--primary`로 맞췄는데 앱 안 로고만 기기 이모지
- 감지기(`impeccable detect --json`, 대상 .vue 9개 + ui 폴더): 6건 모두 advisory `design-system-font-size` 13px (Layout.vue:165, AdminLogs.vue:429, ui/Badge.vue:8, ui/Button.vue:23, ui/Input.vue:37 외 1건). 13px 최소 글자는 고정된 사용자 결정이라 위반 아님. DESIGN.md 본문(Do's)에는 13px가 있으나 앞머리 typography 단계에 없어서 생기는 문서 불일치. 그 외 감지 0건
- 시각 오버레이: 브라우저 미사용, 없음

## 전체 인상

- re1의 관문 문제 둘(통신 오류 오표시, 로그인 뒤 목적지 유실)이 모두 닫힘. 골프장 약한 신호에서 "PIN이 틀렸나" 오해 경로가 사라짐
- 관리 화면은 원래 강점(확인 창·사전 잠금·창 안 오류)에 공유·되돌리기·필터 초기화가 붙어 마감 수준
- 남은 것은 문구 일관성과 작은 안내 공백. 35점은 도달했으나 4번·10번에 바로 딸 수 있는 점수가 남아 있음

## 잘된 점

- 통신 실패 분리(useAuth.ts:45-66, LoginForm.vue:109-112): 예외와 error 응답 양쪽에서 브라우저별 연결 실패 문구를 잡아 `network`로 묶음. PIN 칸을 건드리지 않아 같은 입력으로 다시 누르기만 하면 됨
- 안전한 복귀 주소(redirect.ts:8-12, router/index.ts:117-125): 로그인 필요 화면만 허용, `//` 바깥 주소 차단, 기본 도착지면 주소에 안 붙임. 유휴·서버 해제 두 경로 모두 같은 함수 사용(App.vue:147, :165)
- 휴면 복귀 되돌리기(AdminMembers.vue:450-476): 확인 창을 늘리지 않고 8초 토스트의 되돌리기로 오탭 대응. 이전 휴면 시작월을 그대로 복원

## P0~P3 목록

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | src/composables/useAuth.ts:114-115 · src/components/PinChangeForm.vue:102-103 | 계정 창 일반 PIN 변경에서 기존 PIN 불일치 시 "임시 PIN은 관리자에게 받은 4자리"가 나옴. 임시 PIN을 쓴 적 없는 회원에게 엉뚱한 안내. PinChangeForm 은 oldLabel(임시 PIN/기존 PIN)을 알고 있어 분기 가능 | /impeccable clarify | 예 (useAuth.ts: 계정 창·강제 변경 창 공용) |
| P3 | src/components/LoginForm.vue:54-59, :198-200 | 휴면 회원은 로그인 명단에서 빠지는데 "이름이 없으면 관리자에게 복귀 요청" 안내 없음. 쉬다 돌아온 회원이 본인 이름을 못 찾고 막힘 | /impeccable clarify | 예 (로그인 화면·계정 창 공용 폼) |
| P3 | src/composables/useAuth.ts:127, :129 · src/components/PinChangeForm.vue:79, :107 | 조사 띄어쓰기 혼재("PIN 은", "PIN 과 확인 PIN 이" ↔ 다른 곳 "PIN은"). 같은 통신 실패도 describeChangePinError(:127) "서버 연결 실패 · PIN 은 바뀌지 않음…"과 catch 경로(:107) "네트워크 오류로 저장 실패…"로 두 벌 | /impeccable clarify | 예 (useAuth.ts) |
| P3 | src/composables/useAuth.ts:125 | PIN 변경 실패 "세션 만료 · 다시 로그인 필요". 나머지 화면은 "로그인 해제·로그아웃"이라 부르는데 여기만 기술 용어 | /impeccable clarify | 예 (useAuth.ts) |
| P3 | src/composables/useAuth.ts:104 | 통신 실패 문구 "PIN 확인 전이라 시도 횟수 차감 없음"은 요청이 서버에 닿은 뒤 응답만 끊긴 경우(verify_pin 처리 완료)에는 사실이 아닐 수 있음. 단정 대신 "다시 시도" 안내만 두거나 "대개 차감 없음" 수준으로 | /impeccable clarify | 예 (로그인 공용) |
| P3 | src/components/Layout.vue:159, :165 | 계정 버튼 두 번째 줄 "참석 응답"이 응답 여부와 무관한 고정 문구. 이미 응답한 회원에게도 같은 표시라 상태 단서로는 못 씀. aria-label("○○ 님 · 참석 응답·PIN 변경·로그아웃")이 보이는 글자("○○ 참석 응답")와 어순이 달라 음성 명령 사용자 혼동 여지(WCAG 2.5.3) | /impeccable clarify | 예 (Layout 헤더 전 화면 공용) |
| P3 | src/components/Layout.vue:117 · src/pages/Login.vue:39 · src/pages/NotFound.vue:17 | 로고가 OS 이모지 🏌️. 기기마다 모양·피부색·성별 표현이 다름. favicon 자산으로 통일 여지 | /impeccable polish | 예 (셸 로고) |
| P3 | DESIGN.md:24-40 (typography 앞머리) | 13px 최소 글자가 본문 Do's 에만 있고 앞머리 단계에 없음. 감지기 advisory 6건의 원인. 사용자 결정(최소 13px)을 단계로 올리면 소음 제거 | /impeccable document | 예 (디자인 시스템 문서) |
| P3 | src/pages/AdminMembers.vue:456 · src/components/ui/Toaster.vue:33-36 | 되돌리기 토스트 8초. 마우스·포커스일 때만 멈추고 손가락 터치 중에는 멈추지 않음. 확인 창 없이 처리하는 대신 유일한 복구 수단이라 시간이 빠듯할 수 있음 | /impeccable harden | 예 (Toaster 공용) |

- 건수: P0 0건, P1 0건, P2 0건, P3 9건

## 흐름별 점검

- 첫 접속: 로그인 단일 카드, 회원 선택·PIN·유지·안내 순서 명확. 회원 목록 실패 시 같은 자리에 사유·다시 시도. Select 도 aria-invalid 일 때 빨간 테두리(ui/Select.vue:61-66, :84)로 Input 과 통일
- 로그인: 빈 칸 검증 → 해당 칸 포커스, 불일치 남은 횟수·잠금 분 수, 통신 실패 PIN 유지. 양호
- 단톡방 참석 링크(비로그인): `#/attendance?month=` → `/?redirect=…` → 로그인 → 참석 창 자동 열림. re1 P1 해소
- 자동 로그아웃 후 재로그인: 역할별 사유 안내 → 보던 화면 복귀. 관리자 30분 한도 불편 대부분 상쇄
- PIN 변경: 다른 기기 로그아웃 고지 양호. 일반 모드 임시 PIN 문구(P3)
- 메뉴 이동: 로고 직행, 더보기 활성 표시. 헤더 계정 버튼 2줄 44px, 375px 폭 계산 안(로고 약 176px + 버튼 최대 160px < 351px)
- 관리자 회원 관리: 창 5종 동작 통일, 공유·복사, 복귀 되돌리기. 양호
- 접속 기록: 필터 주소 보존, 필터 초기화, 300건 한도 안내, "시각" 열 의미를 caption 에 명시. 양호

## 인지 부하

- 점검표 8항목 실패 0건. re1의 기억 부담(참석 위치)은 버튼 문구로 해소
- 4개 초과 선택지 지점: 넓은 화면 회원 줄 버튼 최대 4개(등급·휴면/복귀·PIN 초기화·삭제). 좁은 화면은 메뉴로 접힘. 허용 범위

## 페르소나 경고

- 중장년 회원 "김 회장"(375px, 클럽하우스 약한 신호): 로그인 통신 실패 → 우리말 안내, PIN 그대로 → 다시 누르기. 경고 없음. 단, 1년 쉬다 복귀하면 명단에 이름이 없고 이유 안내도 없음(P3)
- 관리자 "총무"(30분 한도): 회원 관리 중 유휴 로그아웃 → 재로그인 → 회원 관리로 복귀. 복귀 오탭도 토스트 되돌리기. 경고 없음
- Casey(한 손 모바일): 하단 탭 56px, 창 버튼 44px, 토스트 되돌리기 44px. 계정 버튼은 화면 위 오른쪽이라 엄지 영역 밖(구조상 감수 범위)
- Sam(보조기술): Alert 가 오류는 alert, 안내는 status 로 갈림(ui/Alert.vue:23-30). 토스트 라이브 영역 중복 낭독 회피. 계정 버튼 aria-label 어순 차이(P3)

## 35점 도달에 필요한 것

- 현재 35/40으로 도달. 아래는 유지·추가 상승용
1. 4번 일관성 3 → 4: 일반 모드 PIN 불일치 문구에서 임시 PIN 언급 제거(oldLabel 분기), 조사 띄어쓰기 통일, 통신 실패 문구 한 벌로 통합
2. 10번 도움말 3 → 4: 로그인 폼 하단에 "이름이 없으면 휴면 상태 · 관리자에게 복귀 요청" 한 줄
3. 2번 현실 일치 3 → 4: "세션 만료" → "로그인 해제" 계열로, "시도 횟수 차감 없음" 단정 완화
4. 8번 미적 3 → 4: 로고 이모지를 favicon 과 같은 자산으로 교체

## 작게 볼 것

- useAuth.ts:147-149 주석은 "로그인 유지 기본 끔"인데 LoginForm.vue:47-50 은 기본 켜짐. 동작은 의도(LoginForm 주석)대로이나 주석이 낡음
- PinChangeForm.vue:12 주석의 "[계정] 탭"도 낡은 이름
- 로그아웃은 확인 없이 즉시(LoginModal.vue:76-80). 되돌리기 쉬운 조작이라 문제 아님. 로그인 화면에 "로그아웃 완료" 한 줄 여지
- 넓은 화면 관리 버튼의 잠금 사유는 여전히 title 속성만(AdminMembers.vue:768, :778, :786, :793). 데스크톱 관리자 소수라 영향 작음

## 생각해 볼 질문

- "참석 응답" 문구를 미응답 달이 있을 때만 강조하면 같은 자리에서 상태까지 전달되지 않는가
- 휴면 회원을 명단에서 감추는 대신 "휴면" 표시와 함께 선택 불가로 두면 안내 문구 없이도 이유가 보이지 않는가

## 실행 기록

- `impeccable context --target src/components/Layout.vue`: 성공, PRODUCT.md·DESIGN.md 로드, 표면 브리프 없음
- `impeccable detect --json` (.vue 9개 + src/components/ui): 6건 전부 advisory 13px, exit 0
- 브라우저 검사·오버레이: 미실행(서브에이전트, 소스 수정·서버 기동 없이 코드 근거 판단)
- .impeccable/critique 스냅샷 저장: 생략(호출자 지시로 이 보고서 경로에만 저장)
- Questions skipped: 서브에이전트 실행이라 사용자 질문 불가, 호출자에게 보고서로 전달
