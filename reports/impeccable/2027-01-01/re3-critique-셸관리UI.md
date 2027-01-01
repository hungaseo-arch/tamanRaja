⚠️ DEGRADED: single-context (서브에이전트 안에서 실행, Agent 도구 없음. 평가 A(설계 검토) 완료 후 평가 B(감지기) 결과 대조)

# re3 critique · 앱 셸·로그인·관리 UI

- 일자: 2027-01-01
- 모드: Operate (회원 관리·접속 기록·계정 창), 로그인 화면 포함
- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts
- 근거 파일(읽기만): src/lib/session.ts, src/composables/useToast.ts, src/components/AttendancePanel.vue, DESIGN.md, PRODUCT.md
- 채점 기준: re2 보고서 "35점 도달에 필요한 것" 4항목 고정. 점수는 현재 코드 기준 독립 채점
- 렌더 실측: 안 함. 코드 근거 판단
- 제외한 사용자 결정: 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 회원 3시간·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기
- 소스 수정: 없음
- 참고: re2 작성(22:29) 뒤 바뀐 대상 파일은 Dialog.vue, Select.vue, Checkbox.vue, Button.vue, LoginForm.vue, index.css, DESIGN.md. useAuth.ts·PinChangeForm.vue·Layout.vue·AdminMembers.vue·Login.vue·NotFound.vue는 re2 이전 상태 그대로

## 휴리스틱 점수

| # | 휴리스틱 | re2 | re3 | 핵심 근거 |
|---|---|---|---|---|
| 1 | 시스템 상태 가시성 | 4 | 4 | PIN 변경 성공에 다른 기기 로그아웃 고지(PinChangeForm.vue:178, App.vue:126), 해제 사유 3종 구분(session.ts:107-115), "확인 중…"·"저장 중…" 문구 유지 |
| 2 | 현실 세계와의 일치 | 3 | 3 | "세션 만료"(useAuth.ts:125) 그대로. "시도 횟수 차감 없음" 단정(useAuth.ts:104) 그대로 |
| 3 | 사용자 통제와 자유 | 4 | 4 | 로고 직행(Layout.vue:112-115), 강제 PIN 창 로그아웃 출구(App.vue:222-224), 휴면 복귀 되돌리기(AdminMembers.vue:453-456). 계정 창 PIN 저장 중 닫힘 허용(아래 신규 P3)은 감점 수준 아님 |
| 4 | 일관성과 표준 | 3 | 3 | 관리 창 5종 바깥 누르기 닫힘 통일, 화면 문구 em dash 0건(주석만). 일반 모드 임시 PIN 안내·조사 띄어쓰기 혼재·통신 실패 문구 두 벌 모두 남음 |
| 5 | 오류 예방 | 4 | 4 | 통신 실패 시 PIN 유지·칸 오류 표시 없음(LoginForm.vue:110-112, PinChangeForm.vue:95-101), 관리 화면 사전 잠금·확인 창 |
| 6 | 기억보다 인식 | 4 | 4 | 계정 버튼 두 번째 줄 "참석 응답"(Layout.vue:165), 탭명 "참석 확인·PIN 변경"(LoginModal.vue:102-103) |
| 7 | 유연성과 효율 | 3 | 3 | `?redirect=` 복귀(router/index.ts:117-125), 임시 PIN 공유, 필터 초기화(AdminLogs.vue:339-348). 관리자 반복 작업 단축 없음 |
| 8 | 미적·최소 디자인 | 3 | 3 | 장식 없음, 감지기 0건. 로고는 여전히 OS 이모지(Layout.vue:117, Login.vue:39, NotFound.vue:17) |
| 9 | 오류 인식·진단·복구 | 4 | 4 | network/error 분리(useAuth.ts:53-66), 한글 아닌 원문 비노출(errors.ts:40-41), 다음 행동 제시 |
| 10 | 도움말·문서 | 3 | 3 | 임시 PIN·유지·잠금·삭제 불가 제자리 안내 양호. 휴면 회원 명단 제외 안내 없음(LoginForm.vue:54-59, :198-200) |
| **합계** | | **35/40** | **35/40** | **Excellent 경계 (87.5%)** |

- 점수 변동 없음. re2 이후 대상 영역 수정은 공용 부품(Dialog·Select·Checkbox·Button)과 DESIGN.md 정리 위주이고, re2가 지목한 문구·안내·로고 항목은 손대지 않음

## 이전 "35점 도달에 필요한 것" 판정

| # | 항목 | 판정 | 근거(파일:라인) |
|---|---|---|---|
| 1 | 4번 일관성: 일반 모드 PIN 불일치 문구의 임시 PIN 언급 제거(oldLabel 분기), 조사 띄어쓰기 통일, 통신 실패 문구 한 벌 | 미해결 | useAuth.ts:115 "기존 PIN 불일치 · 임시 PIN은 관리자에게 받은 4자리" 그대로, PinChangeForm.vue:102-103 에서 oldLabel 분기 없이 호출. 조사 혼재 useAuth.ts:127, :129 "PIN 은" · PinChangeForm.vue:79 "PIN 과 확인 PIN 이" · :107 · AdminMembers.vue:793 "임시 PIN 을" ↔ useAuth.ts:115·:117·:121, App.vue:215 "PIN은". 통신 실패 두 벌 useAuth.ts:127 "서버 연결 실패 · …인터넷 연결 확인" ↔ PinChangeForm.vue:107 "네트워크 오류로 저장 실패 · …연결 확인" |
| 2 | 10번 도움말: 로그인 폼 하단 "이름이 없으면 휴면 상태 · 관리자에게 복귀 요청" | 미해결 | LoginForm.vue:54-59(휴면 제외 필터), :198-200(PIN 분실 안내만). LoginForm.vue 는 re2 뒤 수정됐으나 이 안내는 추가 안 됨 |
| 3 | 2번 현실 일치: "세션 만료" → "로그인 해제" 계열, "시도 횟수 차감 없음" 단정 완화 | 미해결 | useAuth.ts:125 "세션 만료 · 다시 로그인 필요", useAuth.ts:104 "PIN 확인 전이라 시도 횟수 차감 없음" 그대로 |
| 4 | 8번 미적: 로고 이모지를 favicon 과 같은 자산으로 교체 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 모두 `🏌️` |

### re2 P3 목록 후속

| re2 항목 | 판정 | 근거 |
|---|---|---|
| 일반 PIN 변경에 임시 PIN 안내 | 미해결 | 위 1번 |
| 휴면 회원 로그인 명단 제외 안내 없음 | 미해결 | 위 2번 |
| 조사 띄어쓰기 혼재·통신 실패 문구 두 벌 | 미해결 | 위 1번 |
| "세션 만료" 기술 용어 | 미해결 | 위 3번 |
| "시도 횟수 차감 없음" 단정 | 미해결 | 위 3번 |
| 계정 버튼 "참석 응답" 고정 문구·aria-label 어순 차이 | 미해결 | Layout.vue:159 aria-label "○○ 님 · 참석 응답·PIN 변경·로그아웃" ↔ 보이는 글자 "○○ / 참석 응답"(:164-165) |
| 로고 OS 이모지 | 미해결 | 위 4번 |
| DESIGN.md 앞머리에 13px 단계 없음 | 해결 | DESIGN.md 앞머리 typography.caption 13px 추가, 본문 Hierarchy "Caption (400, 13px)". 감지기 advisory 6건 → 0건 |
| 되돌리기 토스트 8초·터치 중 멈춤 없음 | 미해결 | AdminMembers.vue:456(8000ms) · Toaster.vue:33-34(pointerType === 'mouse' 일 때만 pause) |

- 판정 합계: 해결 1 · 부분 0 · 미해결 8

## 디자인 고유성 판정

- 설계 검토: shadcn 계열 부품 위 초록 토큰. 고유성은 규칙·문구(임시 PIN 1회 표시·공유, 역할별 유휴 안내, 휴면 시작월 되돌리기, 서버 해제 사유 3종)에서 나옴. Operate 모드에 맞는 절제
- 놓친 기회: 브랜드 표식이 기기 이모지 🏌️. favicon·theme-color 는 `--primary`로 맞췄는데 앱 안 로고만 어긋남
- 감지기(`impeccable detect --json`, 대상 .vue 9개 + src/components/ui): 0건, exit 0. re2의 13px advisory 6건은 DESIGN.md 정리로 사라짐(문서 불일치였지 코드 위반 아니었음을 확인)
- 시각 오버레이: 브라우저 미사용, 없음

## 전체 인상

- 관문 흐름(로그인·통신 실패·복귀 주소·자동 로그아웃 안내)은 re2 수준 그대로 견고
- re2가 "바로 딸 수 있는 점수"로 남긴 문구 4묶음은 한 건도 반영 안 됨. 공용 부품 정리(Dialog·Select·Checkbox)만 진행
- 가장 큰 기회: useAuth.ts 문구 한 파일 정리로 2번·4번을 동시에 올릴 수 있음

## 잘된 점

- 공용 Dialog 의 3단 닫힘 통제(Dialog.vue:21-38, :77-80): dismissible·closeOnOutside·busy 로 강제 창·입력 창·저장 중 창을 한 부품에서 구분. 겹친 창은 Esc 가 맨 위만 닫음(dialogStack, :73-75)
- Select 오류 표시 통일(Select.vue:61-66, :84): aria-invalid 만 붙이면 Input 과 같은 빨간 테두리. 로그인 폼 회원 미선택 오류가 눈·낭독기 양쪽에 전달
- Checkbox 터치 영역 확장(Checkbox.vue:38): 20px 상자에 before:-inset-3 으로 모바일 44px 확보, 보이는 크기는 그대로. 중장년 기준(PRODUCT.md) 충족

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | src/composables/useAuth.ts:115 · src/components/PinChangeForm.vue:102-103 | 일반 PIN 변경에서 기존 PIN 불일치 시 "임시 PIN은 관리자에게 받은 4자리" 안내. 임시 PIN 을 쓴 적 없는 회원에게 엉뚱한 안내. PinChangeForm 은 oldLabel 을 알고 있어 분기 가능 | /impeccable clarify | 예 (useAuth.ts: 계정 창·강제 변경 창 공용) |
| P3 | src/components/LoginForm.vue:54-59, :198-200 | 휴면 회원은 명단에서 빠지는데 "이름이 없으면 관리자에게 복귀 요청" 안내 없음. 쉬다 돌아온 회원이 본인 이름을 못 찾고 막힘 | /impeccable clarify | 예 (로그인 화면·계정 창 공용 폼) |
| P3 | src/composables/useAuth.ts:127, :129 · src/components/PinChangeForm.vue:79, :107 · src/pages/AdminMembers.vue:793 · src/App.vue:213 | 조사 띄어쓰기 혼재("PIN 은·PIN 이·PIN 을·PIN 으로" ↔ "PIN은"). App.vue 는 같은 안내 상자 안에서 :213 "임시 PIN 으로" · :215 "임시 PIN은" 혼재. 같은 통신 실패 문구 두 벌(useAuth.ts:127 ↔ PinChangeForm.vue:107) | /impeccable clarify | 예 (useAuth.ts, App.vue 강제 창) |
| P3 | src/composables/useAuth.ts:125 · src/pages/AdminLogs.vue:71 | "세션 만료" 기술 용어. 회원 화면은 "로그인 해제·로그아웃"으로 부르는데 PIN 변경 실패만 예외. 접속 기록 배지도 "세션 만료"(관리자 전용이라 영향 작음) | /impeccable clarify | 예 (useAuth.ts) |
| P3 | src/composables/useAuth.ts:104 | "PIN 확인 전이라 시도 횟수 차감 없음" 단정. 요청이 서버에 닿은 뒤 응답만 끊긴 경우 verify_pin 이 이미 차감했을 수 있어 사실과 다를 수 있음 | /impeccable clarify | 예 (로그인 공용) |
| P3 | src/components/LoginModal.vue:84 · src/components/PinChangeForm.vue:83-111 · src/components/ui/Dialog.vue:152, :164 | 신규 확인. 계정 창 busy 는 참석 저장만 봄. PIN 변경 저장 중에도 닫기·Esc 로 창이 닫히고, Dialog 본문이 v-if 라 PinChangeForm 이 사라짐. 서버에서는 PIN 이 바뀌고 다른 기기가 로그아웃되는데 본인은 성공 여부를 못 봄. 강제 PIN 창의 "나중에 바꾸기 (로그아웃)"(App.vue:222)도 저장 중 눌림 | /impeccable harden | 예 (LoginModal·App 강제 창 공용 폼) |
| P3 | src/components/Layout.vue:159, :164-165 | 계정 버튼 "참석 응답"이 응답 여부와 무관한 고정 문구. aria-label 어순("○○ 님 · 참석 응답·PIN 변경·로그아웃")과 보이는 글자("○○ 참석 응답") 불일치(WCAG 2.5.3) | /impeccable clarify | 예 (Layout 헤더 전 화면) |
| P3 | src/components/Layout.vue:117 · src/pages/Login.vue:39 · src/pages/NotFound.vue:17 | 로고가 OS 이모지 🏌️. 기기마다 모양·피부색·성별 표현 다름. favicon 자산으로 통일 여지 | /impeccable polish | 예 (셸 로고) |
| P3 | src/pages/AdminMembers.vue:456 · src/components/ui/Toaster.vue:33-34 | 되돌리기 토스트 8초, 마우스·포커스일 때만 멈춤. 확인 창 없는 휴면 해제의 유일한 복구 수단이라 손가락 사용자에게 빠듯 | /impeccable harden | 예 (Toaster 공용) |

- 건수: P0 0건, P1 0건, P2 0건, P3 9건 (신규 1건: PIN 저장 중 창 닫힘)

## 흐름별 점검

- 첫 접속: 로그인 단일 카드, 회원 선택·PIN·유지·안내 순서 명확. 회원 목록 실패 시 같은 자리에 사유·다시 시도(LoginForm.vue:134-146)
- 로그인: 빈 칸 검증 → 해당 칸 포커스, 남은 횟수·잠금 분 수, 통신 실패 PIN 유지. 양호
- 단톡방 참석 링크(비로그인): `#/attendance?month=` → `/?redirect=…` → 로그인 → 참석 창 자동 열림. 양호
- 자동 로그아웃 후 재로그인: 역할별 사유 → 보던 화면 복귀(App.vue:147, :165). 양호
- PIN 변경: 성공 고지 양호. 일반 모드 임시 PIN 문구, 저장 중 닫힘(신규 P3)
- 관리자 회원 관리·접속 기록: 창 5종 동작 통일, 공유·복사, 복귀 되돌리기, 필터 주소 보존·초기화. 양호

## 인지 부하

- 점검표 8항목 실패 0건
- 4개 초과 선택지 지점: 넓은 화면 회원 줄 버튼 최대 4개. 좁은 화면은 "⋯" 메뉴로 접힘(AdminMembers.vue:756-761). 허용 범위

## 페르소나 경고

- 중장년 회원 "김 회장"(375px, 약한 신호): 통신 실패 → 우리말 안내, PIN 그대로 → 다시 누르기. 1년 쉬다 복귀하면 명단에 이름이 없고 이유 안내 없음(P3)
- 관리자 "총무"(30분 한도): 유휴 로그아웃 → 재로그인 → 회원 관리 복귀. 복귀 오탭은 8초 토스트 되돌리기, 손가락으로는 멈출 수 없음(P3)
- Sam(보조기술): Alert 오류=alert·안내=status 분리(Alert.vue:30), 토스트 라이브 영역 중복 낭독 회피. 계정 버튼 aria-label 어순 차이(P3)

## 35점 도달에 필요한 것

- 현재 35/40으로 도달. 아래는 유지·추가 상승용(re2 목록이 그대로 유효)
1. 4번 일관성 3 → 4: useAuth.ts:115 를 oldLabel 분기(기존 PIN 모드는 "기존 PIN 불일치"만), 화면 문구 조사 붙여쓰기 통일("PIN은·PIN이·PIN을·PIN으로"), PinChangeForm.vue:107 catch 문구를 describeChangePinError({ reason: 'network' }) 재사용으로 한 벌화
2. 10번 도움말 3 → 4: LoginForm.vue:198-200 아래에 "명단에 이름이 없으면 휴면 상태 · 관리자에게 복귀 요청" 한 줄
3. 2번 현실 일치 3 → 4: useAuth.ts:125 "로그인 해제됨 · 다시 로그인 필요", useAuth.ts:104 는 "서버 연결 실패 · 인터넷 연결 확인 후 다시 시도"로 단정 삭제
4. 8번 미적 3 → 4: 로고 이모지 3곳을 favicon 과 같은 SVG 자산으로 교체
- 덤(감점 방지): LoginModal 에 PIN 저장 중 busy 연결(PinChangeForm 에서 loading 을 emit), 강제 창 로그아웃 버튼도 저장 중 비활성

## 작게 볼 것

- useAuth.ts:147-149 주석 "로그인 유지 기본 끔" ↔ LoginForm.vue:47-50 기본 켜짐. 주석 낡음(re2부터)
- PinChangeForm.vue:12 주석 "[계정] 탭" 낡은 이름(re2부터)
- 넓은 화면 관리 버튼 잠금 사유는 title 속성만(AdminMembers.vue:768, :778, :786, :793). 데스크톱 관리자 소수라 영향 작음
- Dialog 가 열릴 때 첫 INPUT 으로 초점(Dialog.vue:109). 강제 PIN 창은 모바일에서 키보드가 바로 올라와 위 안내 상자(App.vue:212-219)를 가릴 수 있음

## 생각해 볼 질문

- "참석 응답"을 미응답 달이 있을 때만 강조하면 같은 자리에서 상태까지 전달되지 않는가
- 휴면 회원을 명단에서 감추는 대신 "휴면" 표시 + 선택 불가로 두면(Select.vue:91 disabledReason 이미 있음) 안내 문구 없이도 이유가 보이지 않는가

## 실행 기록

- `impeccable context --target src/components/Layout.vue`: 성공, PRODUCT.md·DESIGN.md 로드, 표면 브리프 없음
- `impeccable detect --json` (.vue 9개 + src/components/ui): `[]`, exit 0
- 브라우저 검사·오버레이: 미실행(서브에이전트, 소스 수정·서버 기동 없이 코드 근거 판단)
- .impeccable/critique 스냅샷 저장: 생략(호출자 지시로 이 보고서 경로에만 저장)
- Questions skipped: 서브에이전트 실행이라 사용자 질문 불가, 호출자에게 보고서로 전달
