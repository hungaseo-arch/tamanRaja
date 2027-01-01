⚠️ DEGRADED: single-context (서브에이전트 안에서 실행, Agent 도구 없음. 평가 A(설계 검토) 완료 후 평가 B(감지기) 결과 대조)

# re1 critique · 앱 셸·로그인·관리 UI

- 일자: 2027-01-01
- 모드: Operate (회원 관리·접속 기록·계정 창), 로그인 화면 포함
- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminMembers.vue, src/pages/AdminLogs.vue, src/pages/NotFound.vue, src/lib/session.ts
- 근거 파일(읽기만): src/composables/useAuth.ts, src/composables/useIdleLogout.ts, src/router/index.ts, src/lib/errors.ts, src/components/ui/{Button,Dialog,DropdownMenu,Select,TabsTrigger,RowDetailButton}.vue, supabase/migrations/20261021000100_p8_pin_hardening.sql
- 렌더 실측: 안 함. 브라우저 없이 코드 근거로 판단. 화면 크기 관련 판단은 Tailwind 클래스 기준 계산값
- 이전 보고서: 읽지 않음(독립 판단)
- 제외한 사용자 결정: 툴바 xs 규격, 한도=빨강, 본문 14px·보조 13px, 유휴 자동 로그아웃(회원 3시간·관리자 30분), 개조식 명사형 문구, 아이콘 전용 버튼, PIN 분실 시 관리자 실명 안내, 메뉴 고정 명칭
- 소스 수정: 없음

## 휴리스틱 점수

| # | 휴리스틱 | 점수 | 핵심 근거 |
|---|---|---|---|
| 1 | 시스템 상태 가시성 | 3 | 저장 중·불러오는 중 문구, 활성 탭 막대, 자동 로그아웃 사유 안내 양호. 다른 기기 로그인 해제 사실은 알리지 않음 |
| 2 | 현실 세계와의 일치 | 3 | 우리말 개조식, 기기명 "아이폰 · Safari" 변환 양호. 통신 오류 때 영문 원문 노출 |
| 3 | 사용자 통제와 자유 | 3 | 모든 창에 취소·Esc·닫기(44px), 강제 PIN 변경 창에도 로그아웃 출구. 로고가 로그인 화면을 거쳐 감 |
| 4 | 일관성과 표준 | 3 | 버튼·창·오류 표기 체계 일관. 삭제 창만 바깥 누르기 닫힘, "계정" 탭 이름과 내용 불일치 |
| 5 | 오류 예방 | 3 | 서버 규칙 사전 검증, 본인·마지막 관리자 조작 미리 잠금, 삭제 불가 회원에게 삭제 버튼 미노출, 임시 PIN 1회 표시 경고 |
| 6 | 기억보다 인식 | 3 | 입력 칸마다 규칙 힌트, 좁은 화면 메뉴의 잠금 사유 hint. 참석 확인이 이름 버튼 안에 숨어 있음 |
| 7 | 유연성과 효율 | 2 | 필터를 주소에 보존, 로그인 유지 기본 켜짐. 로그인·재로그인 뒤 원래 화면 유실(단톡방 참석 링크 포함) |
| 8 | 미적·최소 디자인 | 3 | 375px에서 관리 표 4열로 축소, 장식 없음. 이모지 로고가 기기마다 다르게 그려짐 |
| 9 | 오류 인식·진단·복구 | 2 | 관리 RPC 오류는 사유별 문구로 창 안에 유지(우수). 로그인·PIN 변경 통신 오류만 영문 원문 + PIN 칸 오류로 잘못 표시 |
| 10 | 도움말·문서 | 3 | 임시 PIN·잠금·휴면·삭제 불가 사유를 제자리에서 설명. 휴면 회원이 로그인 명단에서 빠지는 이유 안내 없음 |
| **합계** | | **28/40** | **Good (70%)** |

## 디자인 고유성 판정

- 설계 검토: Operate 화면으로서 shadcn 계열 부품 위에 초록 토큰을 입힌 표준 구성. 셸 자체는 다른 소규모 관리 앱과 바꿔 끼워도 구분이 어려움. 고유성은 시각보다 문구와 규칙에서 나옴(임시 PIN 1회 표시, 휴면 시작월, 마지막 관리자 잠금, 역할별 유휴 안내). Operate 모드 기준으로는 적절한 절제
- 놓친 기회: 브랜드 표식이 이모지 🏌️ 하나. favicon·theme-color는 `--primary`로 맞췄는데 앱 안 로고만 OS 이모지에 맡김
- 감지기(`impeccable detect --json`, 대상 9개 .vue): 0건(exit 0). 설계 검토에서 잡은 문제는 모두 흐름·문구·오류 처리 계열이라 정적 감지 범위 밖. 감지기와 충돌하는 판단 없음
- 시각 오버레이: 브라우저 미사용, 없음

## 전체 인상

- 관리 화면은 실수 방지 설계가 촘촘함. 회원 추가·등급·휴면·PIN 초기화·삭제 모두 확인 창, 창 안 오류 유지, 본인·마지막 관리자 사전 잠금까지 갖춤
- 약점은 관문인 로그인 쪽에 몰림. 골프장처럼 신호가 약한 곳에서 흔한 통신 실패를 "PIN이 틀린 것"처럼 보이게 하고, 로그인 뒤 가려던 화면을 잃음
- 가장 큰 기회: 로그인 관문의 실패·복귀 경로 정리. 점수 상승 폭이 가장 큼

## 잘된 점

- 임시 PIN 발급 흐름(AdminMembers.vue:990-1009): 닫기 버튼 없는 창, 5xl 고정폭 숫자, 복사 버튼, "닫으면 다시 볼 수 없음" 경고. 값은 ref에만 두고 닫을 때 폐기
- 자동 로그아웃 후 안내(session.ts:106-116, Login.vue:15-17, LoginForm.vue:124-129): 사유·역할별 시간까지 로그인 화면 한 곳에 한 번만 표시. 로그인 폼에도 "켜도 3시간 사용이 없으면 자동 로그아웃" 사전 안내
- 좁은 화면 관리 메뉴(AdminMembers.vue:571-597, DropdownMenu.vue:141): 막힌 항목에 사유 hint를 글자로 표시. 손가락에서는 title이 안 뜬다는 점까지 반영

## P0~P3 목록

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P1 | src/composables/useAuth.ts:125, :78, :170, :98 · src/components/LoginForm.vue:109-113 · src/components/PinChangeForm.vue:95-96 | 로그인·PIN 변경 통신 오류가 `error.message` 원문 그대로 노출. iOS Safari 기준 "로그인 중 오류 발생 — Load failed" 같은 영문. 게다가 LoginForm은 통신 오류에도 PIN 칸을 오류(aria-invalid)로 표시하고 입력한 PIN을 지움, PinChangeForm은 기존 PIN 칸을 오류로 표시. 중장년 회원은 PIN이 틀렸다고 오해하고 재입력 반복 → 잠금 위험 인식 혼동. 같은 앱의 관리 화면은 이미 `describeError`(errors.ts:28-34)로 "서버 연결 실패 · 네트워크 상태 확인 후 다시 시도"를 씀 | /impeccable harden, /impeccable clarify | 예 (useAuth.ts, errors.ts: 로그인 화면·계정 창·강제 변경 창 공용) |
| P1 | src/router/index.ts:107-108 · src/pages/Login.vue:25-27 · src/App.vue:35-37, :141 | 로그인 전 보호 화면 접근 시 목적지를 버리고 HOME으로 보냄. 로그인 성공은 항상 월간 기록으로 이동. App.vue 주석이 밝힌 "단톡방 링크"(#/attendance?month=)로 들어온 비로그인 회원은 로그인 뒤 참석 창을 못 봄. 관리자가 회원 관리 중 30분 유휴로 로그아웃되면 재로그인 후 월간 기록 → 더보기 → 회원 관리로 다시 찾아가야 함 | /impeccable harden | 예 (router 전역 가드, App 셸) |
| P2 | src/components/Layout.vue:38-39, :150-160 · src/components/LoginModal.vue:57-59, :101-102 | 월 1회 반복 핵심 과제인 참석 응답이 메뉴에서 빠지고 헤더의 이름 버튼 안 첫 탭으로 이동. 버튼에는 이름과 사람 아이콘뿐이라 "참석"을 찾는 회원에게 단서 없음. 같은 창의 "계정" 탭 내용은 PIN 변경 하나뿐이라 탭 이름도 내용을 말하지 않음 | /impeccable clarify, /impeccable onboard | 예 (Layout 헤더는 전 화면 공용) |
| P2 | src/components/Layout.vue:111-118 · src/App.vue:173 · src/pages/Login.vue:19-20 | 로그인 상태에서 로고를 누르면 HOME(로그인 화면, Layout 없음)을 먼저 그린 뒤 onMounted에서 월간 기록으로 replace. 월간 화면 청크를 받는 동안 로그인 화면이 보여 "로그아웃됐나" 오해 소지 | /impeccable polish | 예 (Layout) |
| P2 | src/lib/session.ts:113-114 · src/composables/useAuth.ts:197-203 · supabase/migrations/20261021000100_p8_pin_hardening.sql:302-304 · src/components/PinChangeForm.vue:172 | "서버에서 로그인 해제됨 (PIN 초기화·장기 미사용 등)" 문구가 실제 주요 원인인 "다른 기기에서 본인이 PIN 변경"을 빠뜨림. change_pin은 다른 기기 세션을 모두 지우는데, PIN 변경 성공 문구는 "다음 로그인부터 새 PIN 사용"뿐이라 다른 기기 로그아웃 사실을 알리지 않음 | /impeccable clarify | 예 (session.ts 문구는 로그인 화면 공용) |
| P3 | src/composables/useAuth.ts:86 | 일반 PIN 변경(계정 탭)에서도 "기존 PIN 불일치 · 임시 PIN은 관리자에게 받은 4자리"가 나옴. 임시 PIN을 쓴 적 없는 회원에게 엉뚱한 안내 | /impeccable clarify | 예 (useAuth.ts) |
| P3 | src/components/LoginForm.vue:54-59, :197-199 | 휴면 회원은 로그인 명단에서 빠지는데 이름이 안 보일 때의 안내 없음. 하단 안내는 PIN 분실만 다룸 | /impeccable clarify | 예 (LoginForm: 로그인 화면·계정 창 공용) |
| P3 | src/pages/AdminMembers.vue:966 (대비 :779, :874, :898, :941) | 회원 추가·등급·휴면·PIN 초기화 창은 `close-on-outside=false`, 가장 파괴적인 삭제 창만 바깥 누르기로 닫힘. 결과는 취소라 피해는 없으나 창마다 동작이 다름 | /impeccable polish | 아니요 |
| P3 | src/pages/AdminLogs.vue:319-328 | 빈 결과 안내가 "기간 확대 또는 필터 해제" 글만 있고 한 번에 기본 조건으로 되돌리는 버튼 없음. 필터 3개를 각각 되돌려야 함 | /impeccable polish | 아니요 (AsyncState에 동작 슬롯이 없으면 공유 부품 수정 필요) |
| P3 | src/pages/AdminMembers.vue:997-1000 | 임시 PIN 전달 수단이 복사뿐. 실제 전달 경로(카카오톡)로 바로 보내는 공유(navigator.share) 없음 | /impeccable harden | 아니요 |
| P3 | src/pages/AdminMembers.vue:412-434 | 휴면 복귀는 확인 없이 즉시 처리(의도된 설계). 완료 토스트에 되돌리기 동작이 없어 오탭 시 휴면 창을 다시 열어 같은 달을 재입력해야 함 | /impeccable harden | 아니요 |
| P3 | src/components/Layout.vue:116 · src/pages/Login.vue:36 · src/pages/NotFound.vue:18 | 로고가 OS 이모지 🏌️. 안드로이드·iOS·윈도우마다 모양·피부색·성별 표현이 다름. favicon과 같은 자산으로 통일 여지 | /impeccable polish | 예 (셸 로고) |
| P3 | src/pages/AdminMembers.vue:619-620 · src/pages/AdminLogs.vue:272-273 · src/composables/useAuth.ts:78, :98 | 제목 접미 "— 관리자"와 오류 문구의 em dash. 나머지 문구는 "·" 구분 개조식이라 표기 혼재 | /impeccable clarify | 일부 (useAuth.ts) |
| P3 | src/pages/NotFound.vue:23 | 없는 주소 화면이 `#/...` 원문 경로를 고정폭으로 노출. 회원에게는 의미 없는 기술 정보 | /impeccable clarify | 아니요 |

- 건수: P0 0건, P1 2건, P2 3건, P3 9건

## 흐름별 점검

- 첫 접속: 로그인 화면 단일 카드, 회원 선택(네이티브 select, 가나다순)·PIN·유지 체크·안내 순서 명확. 임시 PIN 힌트가 PIN 칸 위에 상시 노출. 회원 목록 실패 시 같은 자리에 사유와 다시 시도(LoginForm.vue:133-145) 양호
- 로그인: 빈 칸 검증 → 해당 칸 포커스, PIN 불일치 남은 횟수·잠금 분 수 안내 양호. 통신 실패 처리만 P1
- 자동 로그아웃 후 재로그인: 사유 안내 양호. 재로그인 뒤 원래 화면 복귀 없음(P1)
- PIN 변경: 강제 변경 창은 닫기 불가 + 로그아웃 출구, 규칙 문구 상시 표시, 필드별 오류 포커스 양호. 다른 기기 해제 미고지(P2), 일반 모드 임시 PIN 문구(P3)
- 메뉴 이동: 회원 4탭, 관리자 4탭 + 더보기(활성 표시 포함), 375px 한 줄 수용 계산 근거 있음. 참석 진입점(P2), 로고 경유(P2)
- 관리자 회원 관리: 좁은 화면 4열 + "⋯" 메뉴, 확인 창·창 안 오류·사전 잠금 우수. 삭제 창 동작 차이(P3)
- 접속 기록 확인: 필터 주소 보존, 늦은 응답 무시(loadSeq), 300건 한도 안내, 좁은 화면 상세 창 양호. 필터 초기화 동작 없음(P3)

## 인지 부하

- 점검표 8항목 중 실패 1건(기억 부담: 참석 확인 위치를 기억해야 함) → 낮음
- 4개 초과 선택지 지점: 관리자 회원 줄의 넓은 화면 버튼 최대 4개(등급·휴면·PIN 초기화·삭제). 좁은 화면은 메뉴로 접힘. 허용 범위

## 페르소나 경고

- 중장년 회원 "김 회장"(PRODUCT.md Users 기반, 375px, 라운드 직후 클럽하우스): 신호 약한 곳에서 로그인 → "로그인 중 오류 발생 — Load failed" + PIN 칸 빨간 테두리 + PIN 지워짐 → PIN을 잘못 쳤다고 판단, 다시 입력 반복. 단톡방 참석 링크를 눌러 로그인했는데 월간 기록만 보이고 참석 창이 안 뜸
- 관리자 "총무"(30분 유휴 한도): 회원 관리 중 전화 받고 돌아옴 → 로그인 화면 사유 안내는 정확 → 재로그인 뒤 월간 기록 → 더보기 → 회원 관리로 재탐색
- Casey(한 손 모바일): 하단 탭 56px, 탭 칸 75px 이상, 창 버튼 44px로 엄지 조작 무난. 참석 응답은 화면 맨 위 오른쪽 이름 버튼에서 시작해야 해서 엄지 영역 밖
- Sam(보조기술): 본문 바로가기, 화면 전환 시 main 포커스, aria-current, 오류 aria-describedby 연결 양호. 통신 오류가 PIN 칸 오류로 읽히는 문제는 낭독기에서도 동일

## 35점 도달에 필요한 것

현재 28점. 7점 필요. 아래 순서로 처리하면 휴리스틱별 상승 폭 합계 7~8점.

1. 9번 오류 복구 2 → 4 (+2): useAuth의 login·changePin 오류 경로에 `describeError` 적용. 통신 오류는 `reason: 'network'`로 구분해 PIN 칸 오류 표시·PIN 삭제를 하지 않고, 폼 아래 Alert에 "서버 연결 실패 · PIN은 그대로 · 다시 시도" 표시. 잠금·불일치 경로는 현행 유지
2. 7번 유연성 2 → 3 이상 (+1~2): router 가드가 `?redirect=<원래 경로+쿼리>`를 붙여 HOME으로 보내고, Login.vue onSuccess가 허용된 내부 경로일 때 그곳으로 이동. 유휴 로그아웃(App.vue:141)도 같은 값 전달. 단톡방 참석 링크가 로그인 뒤 그대로 열리는지가 완료 조건
3. 6번 인식 3 → 4 (+1): 헤더 계정 버튼이 참석 창을 연다는 단서 추가(예: 미응답 달이 있으면 버튼에 "참석 응답" 표시), 계정 창 "계정" 탭 이름을 내용과 일치시킴("PIN 변경")
4. 3번 통제 3 → 4 (+1): 로그인 상태의 로고 링크를 월간 기록으로 직접 연결해 로그인 화면 경유 제거
5. 1번 상태 가시성 3 → 4 (+1): PIN 변경 성공 문구에 "다른 기기 로그인 해제" 명시, 해제 사유 문구에 "다른 기기에서 PIN 변경" 포함
6. 4번 일관성 3 → 4 (+1): 삭제 창 바깥 누르기 동작 통일, em dash 표기 정리, 일반 모드 PIN 오류 문구에서 임시 PIN 언급 제거

1·2번만으로 31~32점. 3·4번까지 처리하면 33~34점, 5·6번 포함 시 35점 도달.

## 작게 볼 것

- AdminLogs "시각" 열이 접속 줄은 로그인 시각, 그 외는 발생 시각으로 의미가 둘. caption에만 설명(AdminLogs.vue:334, :338)
- 로그아웃은 확인 없이 즉시 처리(LoginModal.vue:76-80). 되돌리기 쉬운 조작이라 문제 아님, 로그인 화면에 "로그아웃 완료" 한 줄 정도는 여지
- 넓은 화면 관리 버튼의 잠금 사유가 title 속성에만 있음(AdminMembers.vue:725, :735, :743, :750). 데스크톱 관리자 소수라 영향 작음

## 생각해 볼 질문

- 참석 응답이 월 1회 가장 흔한 행동이라면, 헤더 이름 버튼이 아니라 미응답일 때만 나타나는 눈에 띄는 진입점이 맞지 않는가
- 관리자 30분 한도를 유지한다면, 재로그인 후 직전 관리 화면 복귀가 한도의 불편을 대부분 상쇄하지 않는가
- 로고를 이모지 대신 favicon 자산으로 바꾸면 기기 간 모양 차이 없이 모임 표식이 생기지 않는가

## 실행 기록

- `impeccable context --target src/components/Layout.vue`: 성공, PRODUCT.md·DESIGN.md 로드, 표면 브리프 없음
- `impeccable detect --json` (대상 .vue 9개): `[]`, exit 0
- 브라우저 검사·오버레이: 미실행(서브에이전트 환경, 소스 수정·서버 기동 없이 코드 근거 판단)
- .impeccable/critique 스냅샷 저장: 생략(호출자 지시로 이 보고서 경로에만 저장)
- Questions skipped: 서브에이전트 실행이라 사용자 질문 불가, 호출자에게 보고서로 전달
