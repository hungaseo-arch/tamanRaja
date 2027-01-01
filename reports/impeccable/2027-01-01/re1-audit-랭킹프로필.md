# re1 audit · 연간 랭킹·나의 기록 (2027-01-01)

- 대상: `src/pages/YearlyRanking.vue`, `src/pages/MyProfile.vue`, `src/components/MemberScoreTrend.vue` (+ `src/lib/rank.ts`, `src/components/ui/RankBadge.vue`, 공용 ui 참고)
- 방식: 코드 근거 감사. 개발 서버 미기동(localhost:5173 응답 없음)이라 렌더 실측 없음. 폭·터치 크기는 클래스 값으로 추정
- 대비: `index.css` oklch 토큰과 Tailwind v4 팔레트 값을 sRGB로 변환해 WCAG 상대휘도로 계산. 반투명 바탕(`bg-primary/5` 등)은 카드색 위 합성 근사(oklab 혼합과 오차 ±0.05 내)
- 감점 제외(사용자 결정): 툴바 xs 규격, 연도별 다른 색, 본문 14px·보조 13px, 개조식 문구, 최근 2년 밖 연도 순위 미산정
- 감지기: `impeccable detect` 정규식 모드 0건. 권고 10건은 모두 13px(`text-[13px]`) 지적으로 사용자 결정에 해당해 오탐 처리
- 이전 보고서는 읽지 않고 독립 판단. 하위 에이전트라 사용자 질문 없이 브리프만으로 판단

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | 상위 4명 행 바탕 위 Winner 횟수 글자 4.36:1 (평상시 AA 미달) |
| 2 | 성능 | 4 | 집계는 서버 RPC·캐시, 화면 계산량 작음. 눈에 띄는 병목 없음 |
| 3 | 테마·토큰 | 3 | Host 보라와 평균 스코어 보라 충돌, 나의 기록 1등조 배지가 토큰(group-first) 미사용 |
| 4 | 반응형 | 3 | 그래프 막대 누름 폭 24px, sm~md 구간 회원 이름 버튼 약 28px |
| 5 | 구현 일관성 | 3 | 순위 산정 로직 두 화면 중복, 순위 1~4 이모지 표기 |
| **합계** | | **16/20** | **Good** |

## 구현 일관성 판정

통과. 토큰 단일 출처, 시상 색 `rank.ts` 한 곳 관리, 정렬 버튼·`aria-sort`·캡션·행 머리글(`th scope=row`)·sticky 열 틴트 보정 등 제품 고유 체계가 일관됨. 감점 요인은 순위 규칙 중복 구현과 의미색 두 곳 충돌로, 체계 붕괴가 아닌 국소 표류.

## 요약

- P0 0건 · P1 1건 · P2 7건 · P3 3건
- 핵심: Winner 글자 대비(P1), 표 호버·4위 카드 바탕 위 Net 대비, 보라 의미색 충돌, 1등조 배지 색 화면 간 불일치, 순위 로직 중복

## P0~P3 목록

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|
| P1 | `src/lib/rank.ts:20`, `src/pages/YearlyRanking.vue:407,653` | Winner 횟수 글자 `text-yellow-700`이 상위 4명 행 바탕(`bg-primary/5`) 위에서 4.36:1, 호버(`/10`) 4.08:1. md 이상 14px bold라 큰 글자 예외 아님. WCAG 1.4.3 미달. Winner는 대개 상위 4명 행에 있어 가장 자주 보이는 조합 | `/impeccable colorize` (Winner text를 한 단계 진한 값, 예 yellow-800 계열로) | 예 (`rank.ts` : 월간·랭킹·나의 기록 공용) |
| P2 | `src/pages/YearlyRanking.vue:400,407,641` | 상위 4명 행 호버 바탕(`bg-primary/10`) 위 Net 파랑 4.36:1, 주황 4.34:1. 호버 한정이라 P2 | `/impeccable colorize` (틴트를 /5로 고정하거나 호버를 테두리로) | 아니오 |
| P2 | `src/index.css:157-158`, `src/pages/YearlyRanking.vue:502-506` | 4위 카드 바탕(`podium-4-bg` slate-200 70%) 위 sm 이상 보조 지표 Net 파랑 4.47:1, 주황 4.45:1 | `/impeccable colorize` | 예 (`index.css` podium 토큰) |
| P2 | `src/lib/rank.ts:22`, `src/index.css:101`, `src/pages/YearlyRanking.vue:648,661`, `src/pages/MyProfile.vue:444,477` | Host 숫자 `violet-600`(hue 293)과 평균 스코어 `--avg-score`(hue 302)가 같은 보라. md 이상 한 줄, 나의 기록 성적 카드 한 묶음에 나란히 나와 "색 하나 = 뜻 하나" 원칙 위반. index.css 주석은 두 보라를 별개로 규정 | `/impeccable colorize` | 예 (`rank.ts`, `index.css`) |
| P2 | `src/pages/MyProfile.vue:575-579,649-652,514` | 1등조 배지가 `Badge variant="default"`(잔디 초록). 월간 기록(`MonthlyTable.vue:1046`)은 `bg-group-first`(파랑) 토큰. 같은 뜻이 화면마다 다른 색. 같은 표 첫 열 머리글 연도 배지도 같은 초록이라 1등조와 구분 안 됨 | `/impeccable polish` | 아니오 (토큰은 이미 있음) |
| P2 | `src/pages/MyProfile.vue:268-306` vs `src/pages/YearlyRanking.vue:115-220` | 치른 경기 판정·50% 기준·`byRankingRule`·`finiteOrNull`을 두 화면이 각자 구현. 한쪽만 고치면 나의 기록 순위와 랭킹 표 순위가 어긋남 | `/impeccable harden` (공용 함수로 추출) | 아니오 (추출 시 공용화 필요) |
| P2 | `src/pages/YearlyRanking.vue:375-388,481,620-625` | 1~4위를 🥇🥈🥉🏅 이모지로만 표기(숫자 없음), 4위는 CSS 필터로 회색 처리. 이모지 모양이 기기(iOS·삼성·Windows)마다 다르고 4위 의미가 그림만으로 안 읽힘. "숫자와 순위가 장식보다 우선" 원칙과 충돌. 스크린 리더용 `aria-label`은 정상 | `/impeccable distill` (숫자 병기) | 아니오 |
| P2 | `src/components/MemberScoreTrend.vue:119,280-287` | 막대 누름 폭 하한 24px(WCAG 2.5.8 최소치는 충족). 제품 원칙 44px 미달이고 이웃 막대와 빈틈 없이 붙어 중장년 사용자 오터치 소지 | `/impeccable adapt` | 아니오 |
| P2 | `src/components/ui/RowDetailButton.vue:27`, `src/pages/YearlyRanking.vue:338` | 랭킹 표는 md(768px) 미만에서 상세 버튼을 켜지만 버튼은 `sm:min-h-0`이라 640~767px(가로로 든 휴대폰)에서 높이 약 28px(py-1 + 줄높이, 코드 추정) | `/impeccable adapt` | 예 (`RowDetailButton` 공용) |
| P3 | `src/lib/rank.ts:26-31`, `src/index.css:151-153` | 1·2위 카드 테두리 yellow-400 1.48:1, gray-400 2.46:1. 순위는 이모지·라벨이 전달하므로 장식 판정, 실패 아님. 카드 구분이 흐림 | `/impeccable polish` | 예 (`rank.ts`) |
| P3 | `src/pages/MyProfile.vue:491,506` | 모바일(compact)에서 표가 자체 스크롤 상자가 되어 열 제목 sticky가 페이지 위에 붙지 않음. 12개월+평균 행을 내리면 열 제목 사라짐 | `/impeccable adapt` | 아니오 |
| P3 | `src/pages/YearlyRanking.vue:237-246` | 평균 Net·평균 스코어 열 정렬 시 순위 기준까지 바뀌지만 알림 없음(캡션만 갱신, sr-only). 화면 낭독기 사용자는 순위가 바뀐 줄 모름 | `/impeccable clarify` | 아니오 |

## 차원별 메모

### 접근성 (3)
- 대비 계산 결과(주요): muted-foreground/card 6.14, /thead(muted) 5.63, /row-self 6.00 · avg-score/card 5.24, /row-self 5.11 · Net 파랑/card 4.97, 주황 4.95 · Net/row-self 4.83 · 나 배지(primary)/row-self 4.78 · Winner 배지 yellow-950/yellow-600 4.97 · Host 배지 white/violet-600 5.88 · 1등조 badge primary-fg/primary 4.89
- 미달: 위 P1·P2 세 건(4.08~4.47)
- 그래프: 연도색 5종 모두 카드 바탕 대비 4.58~6.16으로 1.4.11(3:1) 충족. 연도 구분은 색 외에 점선 경계·연도 글자·견본으로도 전달. 평균선은 카드색 6px 후광 위 foreground 2.5px라 막대 위에서도 보임
- 잘된 점: 정렬 `button` + `aria-sort`, 표 `caption`, 행 머리글 `th scope=row`, 순위 이모지 `role=img` + `aria-label`(공동 포함), 빈 칸 `sr-only` 사유, 그래프 roving tabindex·`aria-pressed`·`aria-live` 상세, 포커스 윤곽 별도 사각형
- `prefers-reduced-motion` 전역 0.01ms 처리. 이 영역의 움직임은 색 전환뿐이라 손실 없음

### 성능 (4)
- 랭킹 집계는 `yearly_ranking` RPC + 연도별 캐시. 화면 계산은 20여 명·12개월 규모
- `MyProfile.vue:176-215` 월마다 `MEETINGS.find`·`MEETING_RESULTS.find` 선형 탐색, 규모상 무해
- 그래프 `useResizeObserver` 한 곳, 레이아웃 읽기·쓰기 반복 없음. 이모지 `filter`는 한 글자 한정

### 테마·토큰 (3)
- 의미색 전부 토큰 사용, 그래프 색도 `--year-*` 토큰 + `color-mix`
- `rank.ts` 원시 팔레트(yellow·gray·violet)는 DESIGN.md가 허용한 단일 출처 예외라 감점 없음
- 감점: 보라 두 뜻 충돌, 1등조 색 화면 간 불일치
- 다크 모드 없음은 DESIGN.md 결정이라 감점 없음

### 반응형 (3)
- 375px 랭킹 표: 보이는 열 순위(56px)·회원·평균 Net·평균 스코어. 추정 폭 약 316px / 가용 약 325px. 4자 이상 이름 + 나 배지면 넘칠 수 있으나 설계대로 main 가로 스크롤 + 첫 두 열 sticky로 처리
- 상위 4명 카드 4칸(칸당 약 78px), 이름 `truncate`로 넘침 방지
- 나의 기록 성적 카드 3+3, 요약 2칸. 값 최대 폭(+12.34, 20px mono 약 72px)이 칸 안에 들어감
- 정렬 버튼·상세 버튼 모바일 44px 보장. 감점은 그래프 막대와 sm~md 구간

### 구현 일관성 (3)
- 감지기 0건. 시상 배지는 `RankBadge` 한 곳, 표 sticky 틴트 보정 패턴이 월간 표와 같음
- 감점: 순위 로직 중복, 이모지 순위 표기

## 18점 도달에 필요한 것

현재 16점. 접근성·테마 두 차원을 4점으로 올리면 18점.

1. 접근성 3→4
   - Winner 글자색(`rank.ts:20`)을 상위 4명 틴트·호버 위에서도 4.5:1 넘는 값으로(계산상 yellow-700보다 L 약 0.03 이상 낮은 값 필요)
   - 상위 4명 행 호버 틴트를 Net 글자 4.5:1 유지 범위로(`bg-primary/5` 고정 또는 호버를 면색 대신 테두리·before 막대로)
   - 4위 카드 바탕 불투명도를 낮추거나 Net 토큰을 그 위에서 4.5:1 되게
2. 테마 3→4
   - Host 숫자색과 `--avg-score`를 색상환에서 분리(둘 중 하나를 보라 밖으로)
   - 나의 기록 1등조 배지를 `bg-group-first text-group-first-foreground`로 통일, 연도 머리글 배지는 중립 스타일로
3. 여유분(19~20점)
   - 순위 규칙을 `src/lib`의 순수 함수 하나로 추출해 두 화면이 공유(구현 일관성 4)
   - 그래프 막대 누름 영역 확대 또는 선택 후 좌우 이동 버튼 제공, `RowDetailButton` 최소 높이를 compact 기준과 연동(반응형 4)

## 권장 순서

1. [P1] `/impeccable colorize` : Winner 글자색, 상위 4명 틴트, 4위 카드 바탕 대비 정리
2. [P2] `/impeccable colorize` : Host 보라와 평균 스코어 보라 분리
3. [P2] `/impeccable harden` : 순위 산정 공용 함수 추출
4. [P2] `/impeccable adapt` : 그래프 막대·sm~md 상세 버튼 터치 영역
5. [P2] `/impeccable distill` : 순위 이모지에 숫자 병기
6. `/impeccable polish` : 1등조 배지 토큰 통일 등 마무리
