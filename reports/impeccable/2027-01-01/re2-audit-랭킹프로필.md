# re2 audit · 연간 랭킹·나의 기록 (2027-01-01)

- 대상: `src/pages/YearlyRanking.vue`, `src/pages/MyProfile.vue`, `src/components/MemberScoreTrend.vue`, `src/components/ui/RankBadge.vue`, `src/lib/ranking.ts`, `src/lib/rank.ts` (+ 참고 `RowDetailButton.vue`, `Table.vue`, `Button.vue`, `index.css`, `monthly/GroupBadge.vue`)
- 방식: 코드 근거 감사. 수정에 참여하지 않은 독립 감사. 렌더 실측 없음(개발 서버 미기동). 폭·터치 크기는 클래스 값으로 추정
- 대비: `index.css` oklch 토큰, Tailwind v4 `theme.css` 값(yellow-800 `oklch(47.6% 0.114 61.907)`, violet-600 `oklch(54.1% 0.281 293.009)`, slate-100 등)을 sRGB로 변환해 WCAG 상대휘도로 계산. 반투명 바탕은 oklab 합성 근사
- 감지기: `impeccable detect --no-advisory` 0건. 권고 15건은 모두 `text-[13px]` 지적으로 사용자 결정(최소 13px)이라 오탐 처리
- 시험: `src/lib/ranking.test.ts`, `src/lib/rank.test.ts` 12건 통과
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32/28px, 한도=빨강, 유휴 로그아웃 시간, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 대비 미달 전부 해소(최저 Net/상위 4명 틴트 4.64). 남은 것은 포커스 유실·알림 시점 같은 소소한 결함 |
| 2 | 성능 | 4 | 집계는 서버 RPC·캐시, 그래프 `useResizeObserver` 1곳. 병목 없음 |
| 3 | 테마·토큰 | 3 | 1등조 파랑(= Net 파랑 값)이 DESIGN.md "조는 무채색·색 재사용 금지" 규칙과 충돌, 4위 카드 바탕이 토큰 대신 원시 `bg-slate-100`, `podium-4-bg` 토큰은 죽은 값 |
| 4 | 반응형 | 3 | 640~767px 랭킹 표 이름 버튼 32px, 나의 기록 모바일 표는 자체 스크롤 상자라 열 제목 sticky 무력 |
| 5 | 구현 일관성 | 4 | 순위 규칙 `lib/ranking.ts` 단일화, 메달에 숫자 병기. 공용 `GroupBadge` 미사용은 국소 |
| **합계** | | **18/20** | **Excellent (소소한 마무리)** |

## 구현 일관성 판정

통과. 순위 규칙(`ranking.ts`)·시상 색(`rank.ts`)·시상 배지(`RankBadge`)·연도 색(`--year-*`)이 각각 한 곳에서 나오고 두 화면이 같은 함수를 씀. 정렬과 순위 기준을 분리한 설계(토글만 순위 변경, 열 정렬은 보기 순서)가 캡션·안내문·버튼 이름까지 일관되게 전달됨. 감점 요인은 공용 컴포넌트 우회 1건과 토큰 표류 1건으로 국소적.

## 요약

- P0 0건 · P1 0건 · P2 2건 · P3 7건
- 이전 "18점 도달에 필요한 것" 8항목 중 해결 7 · 부분 1
- 새로 생긴 문제: 1등조 파랑과 DESIGN.md 열 색 규칙 충돌, 4위 카드 토큰 우회, 공용 `GroupBadge` 미사용, 그래프 이동 버튼 끝에서 포커스 유실

## 이전 목록 판정표 (re1 "18점 도달에 필요한 것" 고정 기준)

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| 1-1 | Winner 글자색을 상위 4명 틴트·호버 위 4.5:1 이상으로 | 해결 | `src/lib/rank.ts:27` `text-yellow-800`. 계산: 카드 6.51, primary/5 6.10, primary/10 5.70, row-self 6.35 |
| 1-2 | 상위 4명 행 호버 틴트를 Net 4.5:1 유지 범위로 | 해결 | `src/pages/YearlyRanking.vue:395-396,403` 상위 4명은 `bg-primary/5` 고정, 호버 변화 없음. Net 파랑 4.66 · 주황 4.64 |
| 1-3 | 4위 카드 바탕 위 Net 4.5:1 | 해결 | `src/lib/rank.ts:34-37` 바탕 `bg-slate-100`. Net 파랑 4.79 · 주황 4.77. 단 토큰 우회(새 P3) |
| 2-1 | Host 숫자색과 `--avg-score` 색상환 분리 | 해결 | `src/index.css:105` `--avg-score: oklch(0.32 0.02 145)` 짙은 무채색(카드 11.9:1). 보라는 Host만(`rank.ts:29`) |
| 2-2 | 1등조 배지 `bg-group-first` 통일, 연도 머리글 배지 중립 | 해결 | `src/pages/MyProfile.vue:600-603,676-679` group-first 토큰, `:539` 연도 배지 `outline + bg-muted text-foreground`. 단 공용 `GroupBadge` 미사용(새 P3), 색 규칙 충돌(새 P3) |
| 3-1 | 순위 규칙을 `src/lib` 순수 함수로 추출·공유 | 해결 | `src/lib/ranking.ts:31-103`(`compareByRankingRule`·`minRoundsFor`·`countPlayedMeetings`·`assignRanks`). 사용처 `YearlyRanking.vue:22-30,126-127,174`, `MyProfile.vue:39,292-296`. 시험 통과 |
| 3-2 | 그래프 막대 누름 영역 확대 또는 좌우 이동 버튼 | 해결 | `src/components/MemberScoreTrend.vue:133` `MIN_SLOT = 32`(24→32), `:88-96,227-264` 선택 후 44px(`size="icon"` h-11) 이전·다음 버튼 |
| 3-3 | `RowDetailButton` 최소 높이를 compact 기준과 연동 | 부분 | `src/components/ui/RowDetailButton.vue:27` `sm:min-h-8`로 28→32px 개선. 그러나 compact 기준(랭킹은 md)과 연동되지 않아 640~767px에서 여전히 44px 미만 |

re1 본문 목록의 나머지 항목

| re1 등급 | 항목 | 판정 | 근거 |
|----------|------|------|------|
| P2 | 순위 1~4 이모지만 표기 | 해결 | `YearlyRanking.vue:369-376,477-478,691` 메달 옆 숫자 병기, `aria-label` 유지 |
| P3 | 열 정렬 시 순위 기준 변경 알림 없음 | 해결(설계 변경) | `YearlyRanking.vue:192-206` 정렬은 보기 순서만, 순위는 토글(`:520-549`)로만. 정렬 버튼 이름 "(순위는 그대로)" `:654` |
| P3 | 나의 기록 모바일 표 자체 스크롤 상자 → 열 제목 sticky 무력 | 미해결 | `MyProfile.vue:531` `:scroll="compact"` 그대로. 아래 P3 참조 |
| P3 | 1·2위 카드 테두리 대비 약함 | 미해결(장식) | `index.css:156-158` yellow-400·gray-400 그대로. 순위는 숫자·메달이 전달해 감점 없음 |

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|
| P2 | `src/components/MemberScoreTrend.vue:227-264` | 이전·다음 버튼으로 끝 라운드에 닿으면 버튼이 `disabled`가 되면서 포커스가 body로 빠짐. 키보드·화면 낭독기 사용자가 그래프 위치를 잃음(WCAG 2.4.3 취지). 끝에서도 `aria-disabled`로 두고 눌림만 막거나, 비활성화 시 반대쪽 버튼으로 포커스 이동 | `/impeccable harden` | 아니오 |
| P2 | `src/components/ui/RowDetailButton.vue:27`, `src/pages/YearlyRanking.vue:332,702` | 랭킹 표는 768px 미만에서 상세 버튼을 켜지만 버튼 높이는 640px부터 32px(`sm:min-h-8`). 가로로 든 휴대폰(640~767px)에서 제품 원칙 44px 미달. WCAG 2.5.8(24px)은 충족 | `/impeccable adapt` (버튼이 compact 분기점을 받아 그 미만은 `min-h-11`) | 예 (`RowDetailButton` 공용) |
| P3 | `src/pages/MyProfile.vue:600-603,676-679`, `src/index.css:90-91,104`, `DESIGN.md:116` | 1등조 배지 바탕 `--group-first`가 `--net-plus`와 같은 값(파랑). 같은 줄에서 Net 열 `+` 파랑 글자(나쁜 쪽)와 결과 열 1등조 파랑 배지(좋은 쪽)가 나란히 나옴. DESIGN.md "조 같은 나머지 열은 무채색, 열 색을 다른 뜻으로 재사용하지 않음"과 충돌. 월간 표(`GroupBadge`)도 같은 값이라 앱 전역 결정 필요 | `/impeccable colorize` (1등조를 무채색 진한 배지로, 또는 DESIGN.md 규칙에 예외 명시) | 예 (`index.css` 토큰, `GroupBadge`) |
| P3 | `src/pages/MyProfile.vue:600-604,676-680`, `src/components/monthly/GroupBadge.vue:7,18-20` | 공용 `GroupBadge`("색을 바꿀 때는 여기 한 곳만 고친다")가 있는데 나의 기록은 같은 마크업을 두 번 복제. 다음 색 변경 때 re1의 "1등조 색 화면 간 불일치"가 재발할 구조 | `/impeccable polish` (`GroupBadge` 재사용, 필요하면 `ui/`로 이동) | 예 (`GroupBadge` 공용화) |
| P3 | `src/lib/rank.ts:34-37`, `src/index.css:162-163` | 4위 카드 바탕을 원시 `bg-slate-100`으로 적고 `--color-podium-4-bg`(slate-200 70%)는 어디서도 안 쓰는 죽은 토큰. 1~3위는 토큰, 4위만 원시 값 | `/impeccable polish` (토큰 값을 slate-100으로 바꾸고 `bg-podium-4-bg` 사용) | 예 (`index.css`, `rank.ts`) |
| P3 | `src/pages/MyProfile.vue:512-516,531`, `src/components/ui/Table.vue:53-61` | 모바일(compact)에서 표가 `overflow-auto` 자체 스크롤 상자라 열 제목 sticky가 페이지 기준으로 안 붙음. 게다가 모바일은 골프장 열이 숨어(`:541`) 4열만 남아 가로로 밀 것이 없는데 `tabindex=0` region 탭 정지가 하나 더 생김. 주석(`:514-515` "골프장 이름 때문에 넓어진다")도 현재 열 구성과 어긋남 | `/impeccable adapt` (compact에서도 `:scroll="false"` 검토) | 아니오 |
| P3 | `src/pages/YearlyRanking.vue:614-618` | "○○ 순 보기 · 순위는 그대로" 안내가 `v-if`로 생길 때 `role="status"`도 함께 생김. 처음부터 있는 영역이 아니라 낭독기가 읽지 않을 수 있음. 정렬 버튼 이름·`aria-sort`가 정보를 주므로 영향 작음 | `/impeccable harden` (상자는 항상 두고 내용만 바꾸기) | 아니오 |
| P3 | `src/pages/YearlyRanking.vue:318`, `src/components/MemberScoreTrend.vue:95` | `scrollIntoView({ behavior: 'smooth' })`는 CSS `scroll-behavior: auto !important`(`index.css:214`)보다 우선해 움직임 줄이기 설정을 무시함(WCAG 2.3.3, AAA) | `/impeccable animate` (`matchMedia('(prefers-reduced-motion: reduce)')`면 `'auto'`) | 아니오 |
| P3 | `src/components/MemberScoreTrend.vue:325` | 막대 슬롯 `group-hover:fill-muted`가 터치 기기에서 탭 뒤에도 회색으로 남음(끈끈한 호버). 선택 표시(윤곽·삼각형)와 겹쳐 어느 막대가 선택됐는지 헷갈릴 소지 | `/impeccable polish` (`@media (hover:hover)` 한정) | 아니오 |

## 차원별 메모

### 접근성 (4)
- 대비 계산(주요): Winner yellow-800 카드 6.51 · primary/5 6.10 · row-self 6.35 / Host violet-600 카드 5.57 · primary/5 5.22 / Net 파랑 primary/5 4.66 · slate-100 4.79 · yellow-50 5.08 / Net 주황 primary/5 4.64 · slate-100 4.77 / avg-score 카드 11.91 / muted-fg row-self 6.00 / 나 배지 primary row-self 4.78 / 내 줄 보기 primary-strong row-self 6.48
- 그래프 연도색 5종 카드 위 4.58~6.16 (1.4.11 충족)
- 잘된 점: 순위 기준 `radiogroup` + roving tabindex + 화살표 키, 정렬 `button` + `aria-sort` + "(순위는 그대로)" 이름, 표 `caption`, 행 머리글 `th scope=row`, 메달 `role=img` + `aria-label`(공동 포함), 순위 없음 `sr-only` 사유, 그래프 `aria-pressed`·`aria-live`, 내 줄 이동 시 포커스 이동(`YearlyRanking.vue:319`)
- 감점 없음. P2 포커스 유실은 AA 명시 위반은 아니나 다음 회차 전 고칠 것

### 성능 (4)
- `yearly_ranking` RPC + 연도별 캐시, 화면 계산 20여 명 규모. `assignRanks` 1회/기준 변경
- `MyProfile.vue:179-218` 월마다 `find` 선형 탐색, 규모상 무해

### 테마·토큰 (3)
- 의미색 전부 토큰, 그래프 `--year-*` + `color-mix`. 보라 충돌 해소
- 감점: 1등조 파랑 규칙 충돌, 4위 바탕 원시 값·죽은 토큰
- 다크 모드 없음은 DESIGN.md 결정이라 감점 없음

### 반응형 (3)
- 375px 랭킹 표: 참석 횟수를 이름 아래 줄로 옮겨(`YearlyRanking.vue:709-711`) 순위 제외 사유가 모바일에서도 보임
- 순위 기준 토글·정렬 버튼·내 줄 보기 모바일 44px, 그래프 이동 버튼 44px
- 감점: 640~767px 상세 버튼 32px, 나의 기록 모바일 표 sticky 무력

### 구현 일관성 (4)
- 감지기 0건(13px 권고는 사용자 결정). `ranking.ts`에 시험 동반
- 국소 감점 요인: `GroupBadge` 복제(P3). 체계 붕괴 아님

## 18점 도달에 필요한 것

현재 18점으로 도달. 19~20점 여유분:

1. 테마 3→4
   - 1등조 색을 DESIGN.md 규칙에 맞춰 무채색으로 바꾸거나, 규칙에 "조 배지는 group-first 예외"를 적고 Net 파랑과 값을 분리
   - 4위 카드 바탕을 `podium-4-bg` 토큰으로 되돌리고 토큰 값을 slate-100으로 갱신
2. 반응형 3→4
   - `RowDetailButton`에 compact 분기점을 넘겨 상세 버튼이 켜지는 폭 전체에서 44px
   - 나의 기록 모바일 표를 `:scroll="false"`로 두어 열 제목이 페이지 위에 붙게
3. 유지 조건
   - 그래프 이동 버튼 포커스 유실(P2) 수정. 방치 시 다음 회차 접근성 3점 사유

## 권장 순서

1. [P2] `/impeccable harden` : 그래프 이동 버튼 끝에서 포커스 유지, 정렬 안내 live 영역 상시화
2. [P2] `/impeccable adapt` : `RowDetailButton` compact 연동, 나의 기록 모바일 표 스크롤 상자 제거
3. [P3] `/impeccable colorize` : 1등조 파랑과 DESIGN.md 열 색 규칙 정리
4. [P3] `/impeccable animate` : 움직임 줄이기 설정 시 `scrollIntoView` 즉시 이동
5. `/impeccable polish` : `GroupBadge` 재사용, podium-4 토큰 복구, 그래프 끈끈한 호버
