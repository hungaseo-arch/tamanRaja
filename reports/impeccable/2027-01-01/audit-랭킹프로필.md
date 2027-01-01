# Impeccable audit : 랭킹·프로필 (2027-01-01)

- 대상 : src/pages/YearlyRanking.vue, src/pages/MyProfile.vue, src/components/MemberScoreTrend.vue, src/components/PinChangeForm.vue, src/lib/rank.ts (참고 : ui/RankBadge.vue, ui/RowDetailButton.vue, ui/Alert.vue, ui/Input.vue, index.css)
- 기준 : main 66ef550 작업 트리(clean). 이전 보고서 audit3-랭킹프로필.md(16/20) 대비 신규·잔존만 기재
- 방식 : 소스 판독 + `impeccable detect`(정규식 5파일, 위반 0건·권고 2건. 요소 규칙 미실행이라 과소 집계). 375px 렌더·터치 실측 없음. 대비는 색 값 기반 계산
- 진행 : 서브에이전트라 사용자 질의 없이 지시문 기준으로 판단
- 제외(사용자 결정) : 툴바 Button/Select xs 32px·13px, 한도 빨강, 본문 14px, 모바일 Input·Select 16px, 시상 배지 그라데이션(DESIGN.md 명시 예외), 연도별 막대 색 구분 자체(303c4b0 요청)
- 해결 확인(재기재 안 함) : 공동 순위 카드색(순위 기준 매핑), 표 행 머리글(th scope=row), 기준 미달 줄 의미색 유지, 표 스코어 칸 불참·예정·일정 없음 구분, 통계 카드 3+2 배치, 포디움 색 podium 토큰 이름 부여

## 점수

| # | 차원 | 점수 | 핵심 |
|---|---|---|---|
| 1 | 접근성 | 2 | 새 스코어 그래프 막대 : 터치 폭 약 5~12px(2.5.8 미달), 막대 대비 1.3~2.1:1(1.4.11 미달), 포커스 표시 약함 |
| 2 | 성능 | 4 | 문제 없음. 계산은 computed, 그래프는 정적 SVG |
| 3 | 테마 | 3 | 그래프 연도색 hex 5개·인라인 style, 파랑·주황이 Net 의미색과 겹침 |
| 4 | 반응형 | 3 | 프로필 툴바가 h-11/sm:h-7 덮어쓰기, 그래프 눈금 7.5px |
| 5 | 구현 무결성 | 3 | 프로필 상세 창이 모임 없는 달·예정 달도 "불참"으로 표시 |
| **합계** | | **15/20** | **Good**. 직전 16에서 -1 : 신규 컴포넌트 MemberScoreTrend 의 접근성 결함 반영. 기존 두 화면은 개선됨 |

파일별 판단 : YearlyRanking.vue 양호(P3만), MyProfile.vue P2 2건, MemberScoreTrend.vue P1 2건·P2 3건, PinChangeForm.vue 양호(P3 1건), rank.ts P2 1건

## 건수

| P0 | P1 | P2 | P3 |
|---|---|---|---|
| **0** | **2** | **6** | **8** |

## 구현 무결성 판정

통과(조건부). 순위·결측·시상 색이 한 곳(rank.ts, 토큰)에서 정해지고 표·카드·CSV 가 같은 규칙을 씀. 이번 회차 결함은 새 그래프(MemberScoreTrend)에 몰려 있음 : 토큰 밖 hex 팔레트, 의미색과 겹치는 색상, 접근성 미달. detector 권고 2건(7.5px·8.5px 타입 램프 밖)은 사실 확인됨.

## 상세 항목

### P1

| ID | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P1-1 | src/components/MemberScoreTrend.vue:110-111, 191-204 | 막대 누름 영역 = 슬롯 폭 `(320-24-8×(연수-1))/라운드수`. 5년 50라운드면 약 5px, 3년 24라운드여도 약 12px(375px에서 viewBox 배율 약 1.0). 이웃 막대와 붙어 있어 2.5.8 간격 예외도 불성립. 같은 정보를 고를 대체 경로 없음(aria-label 은 낭독기 전용). 중장년 회원이 원하는 달을 손가락으로 고르기 어려움. WCAG 2.5.8 Target Size(AA) 위반 | /impeccable adapt (모바일은 막대 선택 대신 연도 탭·월 목록 또는 인접 막대 스냅, 누름 영역 24px 이상) | 아니오 |
| P1-2 | src/components/MemberScoreTrend.vue:70, 211-214, 219 | 연도색 5개의 흰 바탕 대비 : #257de0 4.1, #f47230 2.9, #00b894 2.5, #f2a600 2.1, #ee7fac 2.5. 막대는 평소 `opacity-50`(선택 중 다른 막대 `opacity-30`)이라 실제 대비 약 1.3~1.9:1. 막대 높이가 핵심 데이터인데 노랑·초록·분홍 해는 햇빛 아래 거의 안 보임. 평균선(2px)도 4색이 3:1 미만. 주석(:69)이 대비 미달을 인지하고 연도 글자·평균값으로 보완했다고 했으나 막대 자체는 보완 대상 밖. WCAG 1.4.11 Non-text Contrast(AA) 위반 | /impeccable colorize (연도 구분은 유지하되 각 색을 3:1 이상 진한 단계로, 비선택 막대 불투명도 하한 또는 막대 윤곽선) | 아니오 |

### P2

| ID | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P2-1 | src/components/MemberScoreTrend.vue:194, 213-214 | 막대 `g` 에 `outline-none` 이 전역 `:focus-visible` 2px 아웃라인(index.css:171)을 지움. 포커스 표시는 불투명도 50→70 변화뿐이고, 이미 선택된 막대는 100→70 으로 오히려 흐려짐. 키보드 사용자는 어느 막대에 있는지 알기 어려움(2.4.7). 막대 수만큼(최대 약 60개) Tab 정지가 생겨 그래프 뒤 표까지 가는 길도 김 | /impeccable harden (포커스 시 막대 윤곽선, 그래프 하나를 Tab 1정지 + 좌우 화살표 roving) | 아니오 (ui/roving.ts 재사용 가능) |
| P2-2 | src/components/MemberScoreTrend.vue:185, 220-221 | SVG 글자 : 세로축 눈금 7.5px, 연간 평균값·연도 8.5px. 375px에서 배율 약 1.0 이라 실제 7~8px. 주석상 연도 글자·평균값은 색 대비 부족을 보완하는 핵심 라벨인데 가장 작음. DESIGN.md 예외 하한(표 라벨 11px)보다도 작음. 8.5px 는 구 핸디 추이 그래프의 30% 축소 결정(f28af8b)을 승계한 것으로 보임. 새 그래프에도 그 결정을 적용할지 확인 필요, 7.5px 눈금은 그보다 더 작아 결정 범위 밖 | /impeccable typeset | 아니오 |
| P2-3 | src/components/MemberScoreTrend.vue:70, 164, 167 | 연도색이 hex 상수 + 인라인 `style`(배경 `${hex}26`). DESIGN.md "토큰 단일 출처 Rule" 위반. 파랑 #257de0·주황 #f47230 이 바로 위 통계 카드의 평균 Net 파랑(`--net-plus`)·주황(`--net-minus`)과 같은 계열이라 "파랑=플러스, 주황=마이너스" 약속과 한 화면에서 충돌 | /impeccable colorize (`--year-1..5` 토큰을 index.css 에 정의, Net 색상과 색상환 분리) | 예 (index.css 토큰) |
| P2-4 | src/pages/MyProfile.vue:502-505 (판정 :207-209) | 상세 창 "참석" 칸이 `attended` 만 보고 참석/불참 둘 중 하나로 표시. 상세 창은 핸디만 있는 달(모임 없음)과 미래 달에도 열리므로(`hasDetail`) 그런 달이 "불참"으로 나옴. 표 스코어 칸은 `scoreEmptyLabel` 로 일정 없음·예정·불참을 구분하는데 창만 단정함. 같은 달이 표와 창에서 다르게 읽힘 | /impeccable clarify (`scoreEmptyLabel` 규칙 재사용 : 일정 없음·예정·기록 없음·불참) | 아니오 |
| P2-5 | src/pages/MyProfile.vue:303, 310 vs YearlyRanking.vue:386, 396 | 프로필 툴바가 xs 규격을 `[&>select]:h-11 sm:[&>select]:h-7`, `h-11 sm:h-7` 로 덮어씀. DESIGN.md "화면마다 h-7/h-8을 덮어쓰지 않음" 위반이고 랭킹(xs 32px 확정)과 화면 이동 시 툴바 높이가 44↔32(모바일), 28↔32(데스크톱)로 바뀜. 32px 결정 자체는 지적 대상 아님, 두 화면 불일치만 지적 | /impeccable adapt (프로필 오버라이드 제거해 xs 로 통일) | 예 (Button/Select xs 규격) |
| P2-6 | src/lib/rank.ts:22 (사용 : YearlyRanking.vue:451, MyProfile.vue:453·522, 월간) | Host 배지 흰 글자가 그라데이션 시작 violet-500(#8b5cf6) 위에 놓임. 계산 대비 약 4.2:1, 12px 글자라 4.5 기준 미달. 글자 시작부(아이콘+"Host")가 가장 밝은 쪽. 렌더 실측으로 확정되면 P1 승격 | /impeccable colorize (시작색을 violet-600 이상으로) | 예 (rank.ts, RankBadge, 월간 표) |

### P3

| ID | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3-1 | src/components/MemberScoreTrend.vue:142, 159-163 | 범례의 "월 스코어" 견본이 회색인데 실제 막대는 연도색. 상세 줄 `min-h-10` 은 골프장 이름이 길어 375px에서 두 줄로 접히면 넘쳐 그래프가 밀림(자리 확보 의도와 어긋남) | /impeccable polish | 아니오 |
| P3-2 | src/pages/YearlyRanking.vue:512, 532, 552, 572 | 비활성 정렬 아이콘 `opacity-30` 12px. 비텍스트 대비 낮음. 정렬 상태는 `aria-sort` 로 전달되므로 시각 단서만의 문제 | /impeccable polish | 아니오 |
| P3-3 | src/pages/YearlyRanking.vue:412 vs 594 | 포디움은 `slice(0,4)`(최대 4명), 표 강조는 `rank <= 4`. 공동 4위가 둘 이상이면 표에서만 강조되는 회원이 생김 | /impeccable harden | 아니오 |
| P3-4 | src/pages/YearlyRanking.vue:418, 431, 438, 607, 644 / MyProfile.vue:486 | 모바일 포디움 지표 라벨·"공동"·핸디 안내문이 12px(`text-xs`). 본문 14px 원칙과 거리. 보조 라벨이라 낮은 등급 | /impeccable typeset | 아니오 |
| P3-5 | src/lib/rank.ts:21-22, ui/RankBadge.vue:22, YearlyRanking.vue:624·637, MyProfile.vue:351 | RankBadge `shadow-md`(Flat-By-Default Rule 어긋남). md 이상 랭킹 표 한 줄에 Host 보라 숫자와 평균 스코어 보라가 공존. Medalist 숫자색이 muted 라 프로필 통계 카드에서 0회·3회가 같은 색 | /impeccable colorize | 예 (rank.ts, RankBadge) |
| P3-6 | src/pages/MyProfile.vue:216-239, 465 | 평균 Net·스코어를 클라이언트가 재계산(스코어 0 포함 가능), 랭킹은 서버 집계(스코어 0 초과). 드물게 두 화면 평균이 다를 수 있음. 평균 행 첫 칸은 `td` 라 행 머리글 규칙과 불일치 | /impeccable harden | 예 (집계 기준은 data 계층) |
| P3-7 | YearlyRanking.vue:49·91, MyProfile.vue:58·91·369, rank.ts:44 / YearlyRanking.vue:495-576 | "(4-5)", "(P1-3)", "(P1-1)", "(4-1)", "(3-3)", "(5-6)" 내부 작업 번호 주석 잔존. 정렬 열 머리글 버튼 마크업 4회 복붙 | /impeccable distill | 아니오 |
| P3-8 | src/components/PinChangeForm.vue:96, 106 | 안내문(쉬운 PIN 불가)이 새 PIN 칸에 `aria-describedby` 로 연결되지 않아 낭독기 사용자는 제출 후 오류로 규칙을 알게 됨. 예외 시 "저장 실패"만 표시되어 원인·다음 행동(다시 시도) 없음 | /impeccable clarify | 아니오 |

## 패턴·구조 이슈

- 새 컴포넌트가 기존 규칙(토큰 단일 출처, 포커스 링, 44px·14px 원칙)을 거치지 않고 들어옴. 그래프류는 Table·Button 같은 공용 규격이 없어 매번 새로 정함
- 시상 색(rank.ts)은 한 곳에 모였으나 Host 대비·그림자·보라 중복이 잔존
- 빈 값·참석 상태 표기 규칙이 표(scoreEmptyLabel)에는 있고 상세 창에는 없음

## 잘 된 점

- 공동 순위가 표·카드·상세·낭독기(`rankAria`) 모두에 같은 규칙으로 반영되고 카드색도 순위 기준
- 표 행 머리글(`row-header`), 정렬 버튼 `aria-sort`·모바일 `min-h-11`, 상세 진입 `RowDetailButton`(aria-haspopup, 44px)
- 프로필 표 빈 칸이 일정 없음·예정·불참으로 구분되고 sr-only 보조 문구 병행
- 그래프에 `aria-label` 요약(연도별 평균·라운드 수), 막대 `aria-pressed`, 상세 줄 `aria-live`, 선택 시 레이아웃 자리 확보
- PinChangeForm : 필드별 `aria-invalid`·`aria-describedby`, 오류 칸으로 포커스 이동, `role="alert"`, 숫자 4자리 필터, 중복 제출 차단, autocomplete 지정
- 성능 부담 없음 : 집계는 서버 RPC·computed, 연도 캐시, 그래프는 정적 SVG

## 18점 도달 조건

현재 15 = 접근성 2 + 성능 4 + 테마 3 + 반응형 3 + 구현 무결성 3. +3 필요.

1. 접근성 2→4 (+2) : P1-1(막대 누름 영역 24px 이상 또는 대체 선택 경로), P1-2(막대·평균선 3:1 이상), P2-1(막대 포커스 윤곽선 + 그래프 Tab 1정지), P2-6(Host 배지 4.5:1) 모두 해소. P1 만 풀면 3, 나머지 둘까지 풀어야 4
2. 테마 3→4 (+1) : P2-3 연도색을 index.css 토큰으로 옮기고 Net 파랑·주황과 색상 분리. P3-5 RankBadge 그림자 제거 병행 권장
3. 위 두 가지로 18 도달. 여유분(19 이상) : P2-4 상세 창 참석 표기(구현 무결성 4), P2-5 프로필 툴바 xs 통일 + P2-2 그래프 글자(반응형 4)

최소 작업 묶음 : MemberScoreTrend.vue + index.css(연도 토큰) + rank.ts(Host 시작색). 세 파일 중 index.css·rank.ts 는 공유 자원이라 메인에서 순차 처리.

## 권장 순서

1. [P1] /impeccable adapt : 그래프 막대 모바일 선택 경로·누름 영역 (P1-1)
2. [P1] /impeccable colorize : 연도색 대비 3:1 + 토큰화 + Net 색상 분리 (P1-2, P2-3), Host 배지 시작색 (P2-6)
3. [P2] /impeccable harden : 그래프 포커스 표시·roving (P2-1)
4. [P2] /impeccable clarify : 프로필 상세 창 참석 표기 (P2-4)
5. [P2] /impeccable adapt : 프로필 툴바 xs 통일 (P2-5)
6. [P2] /impeccable typeset : 그래프 글자 크기, 결정 승계 여부 확인 후 (P2-2)
7. 375px 렌더 실측 : 막대 폭, Host 배지 대비, 상세 줄 줄바꿈
8. 마무리 : /impeccable polish
