⚠️ DEGRADED: single-context (서브에이전트 안에서 실행, Agent 도구 없음. 평가 A(설계 검토) 완료 후 평가 B(감지기) 결과 대조)

# re5 critique · 앱 셸·로그인·관리 UI

- 일자: 2027-01-02
- 모드: Operate (회원 관리·접속 기록·계정 창), 로그인 화면 포함
- 대상: src/App.vue, src/components/Layout.vue, src/pages/Login.vue, src/components/LoginForm.vue, src/components/LoginModal.vue, src/components/PinChangeForm.vue, src/pages/AdminLogs.vue, src/pages/AdminMembers.vue, src/pages/NotFound.vue, src/components/ui/*, src/composables/useAuth.ts, src/lib/errors.ts, src/router/index.ts, src/lib/session.ts, src/assets/logo.svg, public/favicon.svg
- 근거 파일(읽기만): PRODUCT.md, DESIGN.md, src/index.css, src/composables/useToast.ts, src/components/AttendancePanel.vue, src/components/MonthlyTable.vue, src/data/index.ts, public/icon-192.png
- 채점 기준: re4 보고서의 P3 6건 + "38점 도달에 필요한 것" 5항목 고정(re4 에는 P2 없음). 점수는 현재 작업 트리 기준 독립 채점
- re4 이후 대상 영역 변경(커밋 안 된 작업 트리): App.vue, Layout.vue, Login.vue, NotFound.vue, LoginModal.vue, PinChangeForm.vue, ui/Alert·Button·Input·Select·Toaster, useAuth.ts, session.ts, AdminMembers.vue, public/favicon.svg·PNG 아이콘, src/assets/logo.svg(신규), DESIGN.md:203(로고 규칙). LoginForm.vue·AdminLogs.vue·router·errors.ts 변경 없음
- 렌더 실측: 안 함. 코드 근거 판단, icon-192.png 만 이미지로 확인
- 제외한 사용자 결정: 본문 14px·최소 13px, 툴바 xs 32px 모바일/28px sm, 한도=빨강, 회원 3시간·관리자 30분 유휴 로그아웃, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 고정 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기, 인쇄 전용 11px
- 소스 수정: 없음

## 휴리스틱 점수

| # | 휴리스틱 | re4 | re5 | 핵심 근거 |
|---|---|---|---|---|
| 1 | 시스템 상태 가시성 | 4 | 3 | 헤더 계정 버튼에 참석 응답 상태 추가(Layout.vue:169). 단 데이터 로드 전·로드 실패 때도 "미응답"(주의색)으로 표시(App.vue:79-81, dataInitialized 확인 없음). 응답한 회원도 앱을 열 때마다 잘못된 상태가 먼저 보임(신규 P2) |
| 2 | 현실 세계와의 일치 | 4 | 4 | "서버에서 로그인 해제됨" → "로그인 만료 (…)"(session.ts:114). 화면 문구 "세션" 0건 유지 |
| 3 | 사용자 통제와 자유 | 4 | 4 | 로고 직행, 강제 PIN 창 로그아웃 출구, 되돌리기 15초 + 터치 누름 중 멈춤(Toaster.vue:37-39) |
| 4 | 일관성과 표준 | 4 | 4 | 로그인 끊김 용어 "로그인 만료" 한 벌(useAuth.ts:145, session.ts:114, AdminLogs.vue:71). PIN 폼 모드를 문자열 비교 대신 `PinChangeMode`로(useAuth.ts:119-126). 남은 것: 헤더 "미정" 색이 월간 표와 다름(신규 P3, 감점 수준 아님) |
| 5 | 오류 예방 | 4 | 4 | 계정 창 로그아웃·참석 취소까지 저장 중 차단(LoginModal.vue:85, :99, :120). 탭은 v-show(TabsContent.vue:21)라 탭 전환으로 폼이 사라지며 busy 가 풀리는 구멍 없음 |
| 6 | 기억보다 인식 | 4 | 4 | 창을 열지 않고 응답 상태 확인. 넓은 화면 관리 버튼 막힘 사유를 버튼 아래 글자로 노출(AdminMembers.vue:516-519, :844-846) |
| 7 | 유연성과 효율 | 3 | 4 | 회원 관리 이름 검색(AdminMembers.vue:115-120, :723-737): 공백·대소문자 무시 부분 일치, 0건 안내, 하단 "검색 N명 / 전체" 표시(:853) |
| 8 | 미적·최소 디자인 | 3 | 4 | 이모지 로고 전부 제거(grep 0건). 왕관 쓴 골프공 SVG 한 벌을 헤더·로그인·404·favicon·PWA 아이콘에 공용(Layout.vue:120, Login.vue:40, NotFound.vue:18, public/favicon.svg, icon-192.png). "라자(왕)" 모임명과 맞물린 고유 표식. DESIGN.md:203 에 규칙 기록. 감지기 0건 |
| 9 | 오류 인식·진단·복구 | 4 | 4 | network/error 분리, 통신 실패 시 입력 유지 그대로. 검색 0건 "검색어 확인" 안내 |
| 10 | 도움말·문서 | 4 | 4 | 로그인 폼 휴면 안내·PIN 분실 안내 유지, 관리 버튼 막힘 사유 상시 노출 |
| **합계** | | **38/40** | **39/40** | **Excellent (97.5%)** |

- 변동: 7번·8번 +1, 1번 −1(새 기능의 잘못된 초기 상태)
- 검산: 4점 9개(2·3·4·5·6·7·8·9·10) = 36, 3점 1개(1) = 3, 합계 39

## re4 "38점 도달에 필요한 것" 판정

| # | 항목 | 판정 | 근거(파일:라인) |
|---|---|---|---|
| 1 | 유지(5번): 계정 창 로그아웃·참석 취소를 PIN 저장 중 막기 | 해결 | LoginModal.vue:85 `dialogBusy = savingAttendance \|\| pinSaving`, :89 Dialog busy, :99 로그아웃 `:disabled="dialogBusy"`, :120 `@cancel="!dialogBusy && (isOpen = false)"`. 탭은 v-show(TabsContent.vue:21)라 PIN 탭을 떠나도 폼 유지·busy 유지 |
| 2 | 8번: 🏌️ → SVG 한 벌, `<text>` 이모지 금지 | 해결 | src/assets/logo.svg(path·circle 만, `<text>` 없음). Layout.vue:120, Login.vue:40, NotFound.vue:18 `<img :src="logoUrl" alt="">`. public/favicon.svg 같은 도형 + 초록 바탕. icon-192.png 동일 그림 확인. 대상 영역 🏌 grep 0건 |
| 3 | 7번: 회원 관리 이름 찾기, 0건 안내 | 해결(초성 제외) | AdminMembers.vue:115-120 부분 일치, :724-733 sr-only 라벨 + 입력, :735-737 0건 문구(role=status), :853 검색 결과 수. 권고의 초성 일치는 없음. 한글 이름 2~3자라 부분 일치로 충분 |
| 4 | 4번 감점 방지: "로그인 만료"↔"로그인 해제됨" 통일 | 해결 | session.ts:114 "로그인 만료 (다른 기기에서 PIN 변경·관리자 PIN 초기화·장기 미사용) · 다시 로그인 필요", useAuth.ts:145 "로그인 만료 · 다시 로그인 필요" |
| 5 | 선택: 터치 누름 중 토스트 멈춤, 헤더 "참석 응답" 미응답 강조 | 해결(신규 결함 동반) | Toaster.vue:37-39 pointerdown 멈춤·pointerup/cancel 재개. Layout.vue:169 상태 표시 + 미응답 text-warning. 단 상태 값이 로드 전 "미응답"(신규 P2), 미정 색 불일치(신규 P3) |

## re4 P3 6건 판정

| re4 항목 | 판정 | 근거 |
|---|---|---|
| 계정 창 저장 중 다른 출구(로그아웃·참석 취소) | 해결 | LoginModal.vue:85, :99, :120 |
| 로고 OS 이모지·favicon `<text>` | 해결 | Layout.vue:120, Login.vue:40, NotFound.vue:18, public/favicon.svg, src/assets/logo.svg, DESIGN.md:203 |
| 되돌리기 토스트 터치 중 멈춤 없음 | 해결 | Toaster.vue:37-39, AdminMembers.vue:465 15초 |
| 계정 버튼 "참석 응답" 고정 문구 | 부분 | 상태 표시 추가(Layout.vue:169, aria-label :163 도 상태 포함). 로드 전 값 오표시, 대상 달 미표기, 미정 색 불일치가 새로 생김(아래 P2·P3) |
| 회원 관리 검색 부재 | 해결 | AdminMembers.vue:115-120, :723-737, :853 |
| "로그인 만료"·"로그인 해제됨" 용어 두 벌 | 해결 | session.ts:114, useAuth.ts:145 |

- 판정 합계(P3 6건): 해결 5 · 부분 1 · 미해결 0
- 도달 목록 5건: 해결 5(1건 신규 결함 동반) · 부분 0 · 미해결 0

## 디자인 고유성 판정

- 설계 검토: 부품은 shadcn 계열 그대로, 고유성은 규칙·문구와 이번에 생긴 표식에서 나옴. 왕관 쓴 웃는 골프공은 "따만라자(라자=왕)"와 골프를 한 그림에 묶어 다른 모임 앱이 그대로 못 가져감. 색은 초록 바탕·짙은 초록 선·금색 왕관으로 토큰 hue 145 와 충돌 없음
- 절제 판단: Operate 화면에서 표식은 헤더 32/40px, 로그인 80px, 404 64px 에만 있음. 마스코트가 화면 안 장식으로 번지지 않음. 적정
- 감지기(`impeccable detect --json`, 대상 .vue 9개 + src/components/ui): `[]`, exit 0. 설계 검토와 충돌 없음
- 시각 오버레이: 브라우저 미사용, 없음

## 전체 인상

- re4 가 남긴 도달 목록 5건이 전부 반영됨. 표식·검색·저장 중 출구 차단·용어 통일로 셸 영역은 거의 마감 상태
- 새 기능(헤더 참석 상태)이 가장 자주 보이는 자리에 들어갔는데, 값이 준비되기 전 상태를 "미응답"으로 단정함. 응답을 마친 회원이 앱을 열 때마다 주의색 "미응답"을 먼저 봄
- 남은 가장 큰 기회: attendanceStatus 를 dataInitialized 로 감싸는 한 줄 수정으로 1번 4점 회복

## 잘된 점

- 표식 단일 출처: logo.svg 한 파일을 import 해 세 화면이 같은 그림을 쓰고, favicon·PWA PNG 도 같은 도형. DESIGN.md:203 에 "이모지 로고 금지"를 규칙으로 남겨 재발 방지
- 닫기 경로 한 곳 관리: `dialogBusy` 하나로 X·Esc·로그아웃·참석 취소를 함께 막음(LoginModal.vue:85). re4 질문("isOpen 한 곳에서 거르기")과 같은 효과를 변수 하나로 달성
- 막힘 사유 상시 노출: title 툴팁만 있던 넓은 화면 관리 버튼 사유를 버튼 아래 13px 글자로 꺼냄(AdminMembers.vue:844-846). 흐린 버튼의 이유를 마우스 없이 읽음
- 모드 타입화: PIN 폼 분기를 칸 이름 문자열 비교에서 `PinChangeMode` 로 바꿈(useAuth.ts:119-126, PinChangeForm.vue:21-22). 문구를 고쳐도 분기가 깨지지 않음

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P2 | src/App.vue:79-81 · src/components/Layout.vue:169 | 신규. `attendanceStatus` 가 데이터 로드 여부를 보지 않음. 로드 전에는 getAttendance·getMonthlyData 가 비어 `attendanceAttended` 가 undefined → "미응답"(text-warning). 이미 참석 응답한 회원도 앱을 열 때마다 주의색 "미응답"이 먼저 보이고, 로드 실패(AsyncState 오류) 때는 계속 "미응답". MEETINGS 가 비어 getAttendanceMonth 의 대상 달도 로드 전후로 바뀔 수 있음. 약한 신호 375px 회원에게는 수 초간 오표시. 수정: `dataInitialized.value ? … : undefined` 로 감싸 로드 전에는 "참석 응답"만 표시 | /impeccable harden | 예 (헤더, 전 화면) |
| P3 | src/components/Layout.vue:169 · src/components/MonthlyTable.vue:734 · src/index.css:87 | 신규. 헤더는 "미정"을 text-foreground, "미응답"을 text-warning 으로 칠함. 월간 표와 토큰 설명(index.css:87 "warning: 참석 미정")은 미정=주의색. 같은 말이 화면마다 다른 색 | /impeccable colorize | 예 (warning 토큰 의미) |
| P3 | src/components/Layout.vue:163, :169 | 신규. 상태에 대상 달이 없음. 대상 달은 "이번 달 모임이 끝났으면 다음 달"로 바뀌는데(App.vue:57-61) 헤더는 "참석 응답 · 참석"만 표시. 모임 직후 "미응답"으로 바뀌어도 어느 달인지 알 수 없음. aria-label 도 동일. 좁은 폭 제약이 있으니 aria-label 에만이라도 "N월" 추가 | /impeccable clarify | 예 (헤더) |

- 건수: P0 0건, P1 0건, P2 1건, P3 2건 (전부 신규, 헤더 참석 상태 기능에서 파생)

## 흐름별 점검

- 첫 접속: 로그인 카드 위 80px 표식, 회원 선택·PIN·유지·안내 2줄. 양호
- 앱 재실행(로그인 유지): 헤더 "참석 응답 · 미응답"(주의색) → 로드 후 실제 값으로 바뀜(P2)
- 단톡방 참석 링크: 로그인 → 참석 창 자동 열림 → 저장 중 닫기·로그아웃 모두 막힘. 양호
- PIN 변경(계정 창·강제): 저장 중 모든 출구 차단, 모드별 문구. 양호
- 관리자 회원 관리: 이름 검색 → 대상 줄 → 작업. 넓은 화면은 막힘 사유 글자 노출. 휴면 복귀 오탭은 15초 토스트, 터치 누름 중 멈춤. 양호

## 인지 부하

- 점검표 8항목 실패 0건
- 4개 초과 선택지 지점: 넓은 화면 회원 줄 버튼 최대 4개 + 사유 한 줄. 좁은 화면 "⋯" 메뉴. 허용 범위
- 헤더 버튼 두 번째 줄이 "참석 응답 · 미응답"으로 길어짐. 13px 약 106px, max-w-28(112px) 안. 375px 에서 로고 블록(약 172px) + 버튼(약 152px) + 간격 ≈ 336px ≤ 351px. 320px 폭에서는 모임명이 말줄임으로 잘림(truncate 의도 범위)

## 페르소나 경고

- 중장년 회원 "김 회장"(375px, 약한 신호): 어제 참석 응답을 했는데 오늘 앱을 열자 헤더에 주황 "미응답". 다시 창을 열어 확인하거나 중복 응답 시도(P2)
- 관리자 "총무"(30분 한도): 이름 두 글자로 바로 찾음, 0건이면 안내. 흐린 버튼 이유가 글자로 보임. 막힘 없음
- Sam(보조기술): 계정 버튼 aria-label 이 보이는 글자로 시작, 상태 포함. 검색 칸 sr-only 라벨, 0건 문구 role=status. 대상 달 정보 없음(P3)

## 38점 도달에 필요한 것 (다음 회차 기준)

- 현재 39/40 으로 도달. 아래는 유지 조건과 40점용
1. 1번 3 → 4 (필수): App.vue:79-81 `attendanceStatus` 를 `dataInitialized` 가 true 일 때만 계산, 그 전·로드 실패 때는 undefined(헤더는 "참석 응답"만). Layout.vue:169 의 템플릿은 그대로 동작
2. 4번 유지: 헤더 "미정" 색을 MonthlyTable.vue:734 와 같은 text-warning 으로 맞추거나, 헤더에서 주의색을 "미응답" 전용으로 쓸 거면 index.css:87 토큰 설명과 DESIGN.md 에 "미응답=주의, 미정=본문색" 을 적고 월간 표도 맞춤. 한쪽으로 통일
3. 6번·1번 보강: Layout.vue:163 aria-label 에 대상 달("1월 참석 응답 미응답") 추가. 폭이 허락하면 두 번째 줄도 "1월 · 미응답"
4. 유지(7번): 검색 상태에서 행 작업(휴면·삭제) 후 목록이 갱신돼도 query 유지되는지 확인(현재 ref 유지라 정상), 관리자 수가 늘면 초성 일치 검토
5. 유지(8번): 새 화면·OG·인쇄물에 표식 추가 시 src/assets/logo.svg 만 사용(DESIGN.md:203)

## 작게 볼 것

- AdminMembers.vue:726-733 검색 칸이 Input size="xs"라 모바일 32px. 툴바 규격 결정(32px) 범위로 보아 감점 없음. 관리자도 휴대폰을 쓰면 default(44px) 가 손가락에 편함
- Toaster.vue:38, :40 되돌리기 버튼을 손가락으로 누르면 focusin 멈춤 뒤 pointerup 재개가 와서, 초점이 토스트 안에 있어도 시간이 다시 흐름. 곧바로 click 으로 닫히므로 실사용 영향 없음
- Layout.vue:169 outline 버튼 hover 바탕(--accent, oklch 0.88) 위 text-warning 13px 는 4.5:1 아래로 떨어질 수 있음. hover 순간만, 데스크톱 한정
- AdminMembers.vue:1029 PIN 초기화 창 "기존 로그인 모두 해제" — 동작 설명이라 허용. 회원이 보는 결과 문구는 "로그인 만료"로 통일됨
- useAuth.ts:168-169 주석 "기본은 끔 — … 명시적으로 켜게" ↔ LoginForm.vue:50 기본 켜짐(re2부터 낡은 주석)
- PinChangeForm.vue:12 주석 "계정 창의 [계정] 탭" → 현재 탭명 "PIN 변경"(re2부터)
- Dialog.vue:109 열릴 때 첫 INPUT 초점. 강제 PIN 창은 모바일 키보드가 안내 상자(App.vue:220-226)를 가릴 수 있음(re3부터)
- LoginModal.vue:120 PIN 저장 중 참석 탭 "취소"는 눌려도 반응 없음(버튼은 활성 모양). 탭이 달라 실제로 동시에 볼 일은 드묾

## 생각해 볼 질문

- 헤더에 상태를 늘 보일 필요가 있는가, 아니면 "미응답"일 때만 보이고 응답을 마치면 "참석 응답"으로 조용히 두는 편이 주의색의 힘을 지키지 않는가
- 대상 달이 모임 직후 다음 달로 넘어가는 순간을 회원이 알아채게 하려면, 헤더 상태와 월간 표 본인 줄 중 어디가 먼저 말해야 하는가
- 표식이 생겼으니 빈 화면(검색 0건·404·오류)의 톤도 이 표식과 같은 온도로 맞출 여지가 있는가

## 실행 기록

- `impeccable context`: 성공, PRODUCT.md·DESIGN.md 로드
- `impeccable detect --json` (.vue 9개 + src/components/ui): `[]`, exit 0
- `.impeccable/critique/ignore.md`: 확인 안 함(호출자 지시 범위 밖, 이전 회차도 없음)
- 브라우저 검사·오버레이: 미실행(서브에이전트, 소스 수정·서버 기동 없이 코드 근거 판단). public/icon-192.png 이미지 직접 확인
- .impeccable/critique 스냅샷 저장: 생략(호출자 지시로 이 보고서 경로에만 저장)
- Questions skipped: 서브에이전트 실행이라 사용자 질문 불가, 호출자에게 보고서로 전달
