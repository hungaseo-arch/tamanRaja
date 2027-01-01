⚠️ DEGRADED: single-context (서브에이전트 안에서 실행, Agent 도구 없음. 평가 A(설계 검토) 완료 후 평가 B(감지기) 결과 대조)

# re4 critique · 앱 셸·로그인·관리 UI

- 일자: 2027-01-01
- 모드: Operate (회원 관리·접속 기록·계정 창), 로그인 화면 포함
- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts
- 근거 파일(읽기만): src/lib/session.ts, src/composables/useToast.ts, src/components/AttendancePanel.vue, public/favicon.svg, PRODUCT.md, DESIGN.md
- 채점 기준: re3 보고서의 P3 9건 + "35점 도달에 필요한 것" 4항목·덤 1건 고정. 점수는 현재 작업 트리 기준 독립 채점(re3 에는 P2 없음)
- re3 이후 대상 영역 변경(커밋 안 된 작업 트리): App.vue, Layout.vue, LoginForm.vue, LoginModal.vue, PinChangeForm.vue, ui/RowDetailButton.vue, useAuth.ts, AdminLogs.vue, AdminMembers.vue. Login.vue·NotFound.vue·router·errors.ts 변경 없음
- 렌더 실측: 안 함. 코드 근거 판단
- 제외한 사용자 결정: 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 회원 3시간·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기
- 소스 수정: 없음

## 휴리스틱 점수

| # | 휴리스틱 | re3 | re4 | 핵심 근거 |
|---|---|---|---|---|
| 1 | 시스템 상태 가시성 | 4 | 4 | PIN 변경 성공 시 다른 기기 로그아웃 고지 유지, "확인 중…"·"저장 중…" 유지. 계정 창 aria-busy(Dialog.vue:170)가 PIN 저장에도 걸림(LoginModal.vue:86) |
| 2 | 현실 세계와의 일치 | 3 | 4 | "세션 만료" → "로그인 만료"(useAuth.ts:137, AdminLogs.vue:71). 화면 문구에 "세션" 0건. 시도 횟수 단정 삭제(useAuth.ts:105) |
| 3 | 사용자 통제와 자유 | 4 | 4 | 로고 직행, 강제 PIN 창 로그아웃 출구, 휴면 복귀 되돌리기 15초(AdminMembers.vue:457) |
| 4 | 일관성과 표준 | 3 | 4 | 화면 문구 조사 붙여쓰기 통일(대상 파일 grep 0건), 통신 실패 문구 한 벌(useAuth.ts:113 상수, PinChangeForm.vue:110 재사용), oldLabel 분기(useAuth.ts:125-127). 남은 것: "로그인 만료"↔"로그인 해제됨"(session.ts:114) 두 표현, 감점 수준 아님 |
| 5 | 오류 예방 | 4 | 4 | 강제 창 로그아웃 저장 중 비활성(App.vue:225), 계정 창 X·Esc 저장 중 차단(LoginModal.vue:86). 계정 창 로그아웃·참석 탭 취소 경로는 아직 열림(신규 P3) |
| 6 | 기억보다 인식 | 4 | 4 | 계정 버튼 두 번째 줄 "참석 응답", 탭명 "참석 확인·PIN 변경" |
| 7 | 유연성과 효율 | 3 | 3 | `?redirect=` 복귀, 임시 PIN 공유, 접속 기록 필터·초기화. 회원 관리 이름 찾기·단축 없음(AdminMembers.vue 에 검색 입력 없음) |
| 8 | 미적·최소 디자인 | 3 | 3 | 장식 없음, 감지기 0건. 로고 OS 이모지 그대로(Layout.vue:117, Login.vue:39, NotFound.vue:17), favicon 도 이모지 글자(public/favicon.svg:5) |
| 9 | 오류 인식·진단·복구 | 4 | 4 | network/error 분리, 통신 실패 시 입력 유지·칸 오류 없음(PinChangeForm.vue:99-111), 영문 원문 비노출 |
| 10 | 도움말·문서 | 3 | 4 | 로그인 폼 하단 "명단에 이름이 없으면 휴면 상태 · 관리자에게 복귀 요청"(LoginForm.vue:201). 임시 PIN·유지·잠금 제자리 안내 유지 |
| **합계** | | **35/40** | **38/40** | **Excellent (95%)** |

- 상승 +3: 2번·4번·10번 각 +1(문구 정리·휴면 안내). 감점 0. 7번·8번은 변경 없음
- 검산: 4점 8개(1·2·3·4·5·6·9·10) = 32, 3점 2개(7·8) = 6, 합계 38
- 5번 4점은 조건부 유지. 계정 창 저장 중 다른 출구(신규 P3)가 다음 회차에도 남으면 감점 후보

## re3 "35점 도달에 필요한 것" 판정

| # | 항목 | 판정 | 근거(파일:라인) |
|---|---|---|---|
| 1 | 4번 일관성: oldLabel 분기, 조사 띄어쓰기 통일, 통신 실패 문구 한 벌 | 해결 | useAuth.ts:118-127 `describeChangePinError(result, oldLabel)` → 일반 모드 "기존 PIN 불일치", 임시 모드만 "임시 PIN 불일치 · 관리자에게 받은 4자리 확인". PinChangeForm.vue:101, :106 에서 props.oldLabel 전달. 조사: 대상 파일 화면 문구에서 `PIN (은·이·을·으로·과) ` 패턴 0건(App.vue:216 "임시 PIN으로", PinChangeForm.vue:82 "새 PIN과 확인 PIN이", AdminMembers.vue:794 "임시 PIN을"). 통신 실패: useAuth.ts:113 상수 한 벌, PinChangeForm.vue:110·useAuth.ts:139 공용 |
| 2 | 10번 도움말: 휴면 회원 명단 제외 안내 | 해결 | LoginForm.vue:201 "명단에 이름이 없으면 휴면 상태 · 관리자에게 복귀 요청" |
| 3 | 2번 현실 일치: "세션 만료" 교체, 시도 횟수 단정 삭제 | 해결 | useAuth.ts:137 "로그인 만료 · 다시 로그인 필요", AdminLogs.vue:71 배지 "로그인 만료", useAuth.ts:105 "서버 연결 실패 · 인터넷 연결 확인 후 다시 시도"(:104 주석으로 사유 기록) |
| 4 | 8번 미적: 로고 이모지 교체 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 모두 `🏌️`. 덧붙여 re3 권고의 "favicon 과 같은 자산"도 public/favicon.svg:5 가 이모지 `<text>` 라 교체 대상이 못 됨(아래 신규 P3) |
| 덤 | PIN 저장 중 창 닫힘 방지 | 부분 | 해결분: PinChangeForm.vue:33-34 `busy` emit, LoginModal.vue:86 Dialog busy 연결(X·Esc 차단, Dialog.vue:78, :183), App.vue:225 강제 창 로그아웃 저장 중 비활성. 남은 것: LoginModal.vue:96 로그아웃 버튼, LoginModal.vue:117 참석 탭 취소(isOpen 직접 false)가 PIN 저장 중에도 작동 |

## re3 P3 9건 판정

| re3 항목 | 판정 | 근거 |
|---|---|---|
| 일반 PIN 변경에 임시 PIN 안내 | 해결 | useAuth.ts:125-127 |
| 휴면 회원 명단 제외 안내 없음 | 해결 | LoginForm.vue:201 |
| 조사 띄어쓰기 혼재·통신 실패 문구 두 벌 | 해결 | useAuth.ts:113, PinChangeForm.vue:110, App.vue:216 |
| "세션 만료" 기술 용어 | 해결 | useAuth.ts:137, AdminLogs.vue:71. 화면 노출 "세션" 0건(useAuth.ts:181 '세션 발급 실패'는 describeLoginError default 가 감춰 비노출) |
| "시도 횟수 차감 없음" 단정 | 해결 | useAuth.ts:105 |
| PIN 저장 중 계정 창 닫힘 | 부분 | 위 덤 항목. X·Esc·강제 창 로그아웃은 막힘, 계정 창 로그아웃·참석 탭 취소는 열림 |
| 계정 버튼 고정 문구·aria-label 어순 | 부분 | aria-label 이 보이는 글자로 시작하도록 수정(Layout.vue:159 "○○ 참석 응답 · 계정 창 열기(PIN 변경·로그아웃)"), WCAG 2.5.3 충족. "참석 응답" 고정 문구(Layout.vue:165)는 응답 여부와 무관한 그대로 |
| 로고 OS 이모지 | 미해결 | Layout.vue:117, Login.vue:39, NotFound.vue:17 |
| 되돌리기 토스트 8초·터치 중 멈춤 없음 | 부분 | AdminMembers.vue:457 15초로 연장. Toaster.vue:33-34 pointerType === 'mouse' 일 때만 멈춤 그대로 |

- 판정 합계(P3 9건): 해결 5 · 부분 3 · 미해결 1
- 도달 목록 5건: 해결 3 · 부분 1 · 미해결 1

## 디자인 고유성 판정

- 설계 검토: shadcn 계열 부품 위 초록 토큰. 고유성은 규칙·문구(임시 PIN 1회 표시·공유, 역할별 유휴 안내, 휴면 안내·복귀 되돌리기, 서버 해제 사유 3종)에서 나옴. Operate 모드에 맞는 절제
- 놓친 기회: 브랜드 표식이 앱 안·favicon 모두 기기 이모지 🏌️. 초록 바탕 rect 는 토큰과 맞췄으나 실루엣은 OS 글꼴이 그림
- 감지기(`impeccable detect --json`, 대상 .vue 9개 + src/components/ui): `[]`, exit 0. 설계 검토와 충돌 없음. 이모지 로고는 감지기 규칙 밖
- 시각 오버레이: 브라우저 미사용, 없음

## 전체 인상

- re3 가 "useAuth.ts 한 파일로 2번·4번 동시 상승"이라 짚은 문구 묶음이 전부 반영됨. 휴면 안내까지 들어가 회원 관문 흐름의 막힘이 사라짐
- PIN 저장 중 보호는 절반: 창 부품 경로(X·Esc)는 막았으나 창 안 다른 버튼 두 개가 같은 결과(창 닫힘·로그아웃)를 냄
- 남은 가장 큰 기회: 로고 자산 한 벌(SVG 실루엣)로 8번 상승, 회원 관리 이름 찾기로 7번 상승

## 잘된 점

- 문구 단일 출처: 통신 실패 문구를 상수(useAuth.ts:113)로 올려 폼의 catch(PinChangeForm.vue:110)와 결과 분기(useAuth.ts:139)가 같은 글자를 씀. 다음 수정 때 두 벌로 갈라질 여지 제거
- 맥락 분기 문구: describeChangePinError 가 칸 이름(oldLabel)을 받아 임시 PIN 회원에게만 "관리자에게 받은 4자리 확인"을 붙임(useAuth.ts:125-127). 같은 폼이 두 창에서 쓰여도 안내가 상황에 맞음
- 저장 중 상태 전파: PinChangeForm 이 loading 을 busy 로 올리고 언마운트 때 false 로 되돌림(PinChangeForm.vue:33-34). 창이 닫혀 폼이 사라져도 부모의 busy 가 true 로 남는 고착 없음
- 낭독 문구 정리: 회원 표 상세 버튼 label 을 `row.name` 으로 바꿔 "○○ 상세 상세 보기" 중복 제거(AdminMembers.vue:730, RowDetailButton.vue:33)

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | src/components/LoginModal.vue:96, :117 · src/components/AttendancePanel.vue:188 | 신규(덤 항목 잔여). PIN 저장 중 Dialog busy 는 X·Esc 만 막음. 이름 줄 "로그아웃"(:96)은 pinSaving 과 무관하게 눌려 저장 도중 로그아웃, 참석 탭 "취소"(:117 → isOpen=false 직접, 취소 버튼은 참석 saving 만 봄)는 창을 닫고 resetState 로 PinChangeForm 을 새로 그려 결과가 사라짐. 서버에서는 PIN 이 바뀌고 다른 기기는 로그아웃 | /impeccable harden | 예 (계정 창, 참석 패널 공용) |
| P3 | src/components/Layout.vue:117 · src/pages/Login.vue:39 · src/pages/NotFound.vue:17 · public/favicon.svg:5 | 로고가 OS 이모지 🏌️. 기기마다 모양·피부색·성별 표현 다름. favicon.svg 도 `<text>🏌️</text>` 라 탭 아이콘조차 OS 글꼴 의존(이모지 글꼴 없는 환경은 초록 사각형만). re3 권고 "favicon 과 같은 자산"은 그대로 따르면 문제 유지 | /impeccable polish | 예 (셸 로고·favicon·PWA 아이콘) |
| P3 | src/components/ui/Toaster.vue:33-34 · src/pages/AdminMembers.vue:457 | 되돌리기 토스트 15초로 연장됐으나 터치로는 여전히 멈출 수 없음. 확인 창 없는 휴면 해제의 유일한 복구 수단. 15초면 실사용 위험은 낮아짐 | /impeccable harden | 예 (Toaster 공용) |
| P3 | src/components/Layout.vue:165 | 계정 버튼 "참석 응답"이 응답 여부와 무관한 고정 문구. 이번 달 미응답인지 헤더에서 알 수 없음. aria 불일치는 해결 | /impeccable clarify | 예 (Layout 헤더 전 화면) |
| P3 | src/pages/AdminMembers.vue (검색 입력 없음) | 관리자 반복 작업 단축 부재. 회원 수가 늘면 PIN 초기화·휴면 처리 대상 찾기를 스크롤에 의존. 접속 기록은 회원 필터가 있는데(AdminLogs.vue:119-126) 회원 관리에는 없음 | /impeccable layout | 아니오 |
| P3 | src/composables/useAuth.ts:137 · src/lib/session.ts:114 | 신규(경미). 같은 "서버가 로그인을 끊음" 상태를 PIN 변경 실패는 "로그인 만료", 자동 해제 안내는 "서버에서 로그인 해제됨"으로 부름. 뜻은 통하나 단어 두 벌 | /impeccable clarify | 예 (useAuth·session 공용) |

- 건수: P0 0건, P1 0건, P2 0건, P3 6건 (신규 2건: 계정 창 저장 중 다른 출구, 용어 두 벌. favicon 이모지는 기존 로고 항목 확장)

## 흐름별 점검

- 첫 접속: 로그인 단일 카드, 회원 선택·PIN·유지·안내 2줄(PIN 분실, 휴면) 순서 명확
- 로그인 실패: 빈 칸 포커스, 남은 횟수·잠금 분 수, 통신 실패 시 단정 없이 연결 확인 안내. 양호
- 휴면 복귀 회원: 명단에 이름 없음 → 하단 안내로 관리자 연락. 막힘 해소
- 단톡방 참석 링크(비로그인): `#/attendance?month=` → 로그인 → 참석 창 자동 열림. 양호
- PIN 변경(강제): 저장 중 로그아웃 비활성, 임시 PIN 전용 오류 문구. 양호
- PIN 변경(계정 창): 일반 오류 문구 정상화, X·Esc 차단. 로그아웃·참석 취소 경로 잔여(P3)
- 관리자 회원 관리·접속 기록: 창 5종 통일, 되돌리기 15초, 배지 "로그인 만료". 회원 찾기 없음(P3)

## 인지 부하

- 점검표 8항목 실패 0건
- 4개 초과 선택지 지점: 넓은 화면 회원 줄 버튼 최대 4개, 좁은 화면은 "⋯" 메뉴로 접힘. 허용 범위
- 로그인 폼 하단 안내 2줄로 늘었으나 둘 다 "막혔을 때" 문구라 주 흐름 방해 없음

## 페르소나 경고

- 중장년 회원 "김 회장"(375px, 약한 신호): 통신 실패 → 우리말 안내, 입력 유지. 1년 쉬다 복귀 → 하단 안내로 해결. 계정 창에서 PIN 저장 누른 뒤 응답이 늦어 "로그아웃"을 누르면 PIN 은 바뀌었는데 본인은 모름(P3)
- 관리자 "총무"(30분 한도): 복귀 오탭 → 15초 토스트 되돌리기. 회원 30명 이상이면 대상 찾기 스크롤(P3)
- Sam(보조기술): 계정 버튼 aria-label 이 보이는 글자로 시작, 상세 버튼 중복 낭독 제거. Alert 오류=alert·안내=status 분리 유지. 양호

## 38점 도달에 필요한 것 (다음 회차 기준)

- 현재 38/40 으로 도달. 아래는 유지 조건과 39·40점용
1. 유지(5번 오류 예방 4점 방어): LoginModal.vue:96 로그아웃 버튼 `:disabled="pinSaving"`, AttendancePanel 취소(또는 LoginModal.vue:117 핸들러)도 pinSaving 중 무시. 또는 LoginModal 의 isOpen setter 에서 busy 일 때 false 전환 거부로 한 곳에서 막기
2. 8번 미적 3 → 4: 🏌️ 를 SVG path 실루엣(또는 모임 약자 글자표) 한 벌로 만들어 Layout.vue:117, Login.vue:39, NotFound.vue:17, public/favicon.svg:5, PWA 아이콘에 같은 자산 사용. `<text>` 이모지 금지
3. 7번 효율 3 → 4: AdminMembers 표 위 이름 찾기 입력(초성·부분 일치), 결과 0건 안내. 접속 기록의 회원 필터와 같은 말 사용
4. 감점 방지(4번): "로그인 만료"(useAuth.ts:137)와 "로그인 해제됨"(session.ts:114) 중 한 단어로 통일
5. 선택: Toaster.vue:33-34 터치 시 pointerdown 에서도 멈춤(되돌리기 버튼 누르기 전 손가락 접촉), Layout.vue:165 "참석 응답"을 미응답 달이 있을 때만 강조

## 작게 볼 것

- useAuth.ts:160-161 주석 "기본은 끔 — … 명시적으로 켜게 한다" ↔ LoginForm.vue:50 기본 켜짐. 함수 기본값(false)만 맞고 실제 화면 정책 설명은 낡음(re2부터)
- PinChangeForm.vue:9 주석 "계정 창의 [계정] 탭" → 현재 탭명 "PIN 변경"(re2부터)
- 넓은 화면 관리 버튼 잠금 사유는 title 속성만(AdminMembers.vue:794 등). 데스크톱 관리자 소수라 영향 작음
- Dialog 가 열릴 때 첫 INPUT 으로 초점. 강제 PIN 창은 모바일에서 키보드가 안내 상자(App.vue:215-221)를 가릴 수 있음(re3부터)
- RowDetailButton.vue:25 heightClass 를 computed 문자열로 둬 Tailwind 가 `md:min-h-8`·`sm:min-h-8` 둘 다 생성. 의도대로 동작

## 생각해 볼 질문

- 휴면 회원을 명단에서 감추는 대신 "휴면" 표시 + 선택 불가(Select.vue disabledReason)로 두면 하단 안내 없이도 이유가 보이지 않는가
- 계정 창 busy 를 Dialog 가 아니라 LoginModal 의 isOpen setter 에서 거르면 창 안 모든 닫기 경로가 한 번에 막히지 않는가
- 모임 로고를 골퍼 실루엣 대신 "따만라자" 약자 글자표로 하면 기기 차이·표현 문제가 함께 사라지지 않는가

## 실행 기록

- `impeccable context`: 성공, PRODUCT.md·DESIGN.md 로드
- `impeccable detect --json` (.vue 9개 + src/components/ui): `[]`, exit 0
- `.impeccable/critique/ignore.md`: 없음
- 브라우저 검사·오버레이: 미실행(서브에이전트, 소스 수정·서버 기동 없이 코드 근거 판단)
- .impeccable/critique 스냅샷 저장: 생략(호출자 지시로 이 보고서 경로에만 저장)
- Questions skipped: 서브에이전트 실행이라 사용자 질문 불가, 호출자에게 보고서로 전달
