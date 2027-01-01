# re4 audit · 연간 랭킹·나의 기록 (2027-01-01)

- 대상: `src/pages/YearlyRanking.vue`, `src/pages/MyProfile.vue`, `src/components/MemberScoreTrend.vue`, `src/components/ui/RankBadge.vue`, `src/lib/ranking.ts`, `src/lib/rank.ts` (+ 참고 `ui/RowDetailButton.vue`, `ui/Button.vue`, `monthly/GroupBadge.vue`, `index.css`, `DESIGN.md`)
- 방식: 코드 근거 감사. 수정에 참여하지 않은 독립 감사. 렌더 실측 없음(개발 서버 미기동). 폭·터치 크기는 클래스 값으로 추정
- re3 이후 변경(작업 트리 diff): `YearlyRanking.vue`(+9/-2), `MyProfile.vue`(+20/-3), `RowDetailButton.vue`(+14/-3), `myProfileYear.test.ts`. 변경 없음: `MemberScoreTrend.vue`, `RankBadge.vue`, `ranking.ts`, `rank.ts`, `index.css`, `GroupBadge.vue`, `DESIGN.md`
- 감지기: `impeccable detect --json --no-advisory` 대상 5파일 0건(`[]`). `.vue`는 정규식 규칙만 적용
- 시험: `ranking.test.ts`·`rank.test.ts`·`src/components`·`myProfileYear.test.ts` 7파일 116건 통과
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32/28px, 한도=빨강, 유휴 로그아웃 시간, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | re3 P2 "순위 순으로 보기" 포커스 유실 해결(기준 열 정렬 버튼으로 이동). 알림 영역 안 버튼(P3)만 남음 |
| 2 | 성능 | 4 | 서버 RPC·연도 캐시, 변경분은 `nextTick` 1회·`computed` 1개. 병목 없음 |
| 3 | 테마·토큰 | 3 | 1등조 파랑 규칙 충돌, 4위 바탕 원시 `bg-slate-100`·죽은 토큰 `podium-4-bg` 그대로(re2부터 3회차) |
| 4 | 반응형 | 4 | re3 P2 해결: 랭킹 표 상세 버튼 md 미만 44px. 남은 것은 그래프 막대 끈끈한 호버(시각 잔상, 조작 실패 아님) |
| 5 | 구현 일관성 | 4 | `RowDetailButton`이 분기점을 prop으로 받아 화면별 compact 기준과 일치. `GroupBadge` 복제 2곳은 국소 |
| **합계** | | **19/20** | **Excellent (소소한 마무리)** |

- 반응형 4점 근거: 감사 기준 3점 사유("터치 크기·넘침 소문제")에 해당하는 항목이 더 없음. 끈끈한 호버는 P3 마무리로 분류

## 구현 일관성 판정

- 통과
- 순위 규칙(`ranking.ts`)·시상 색(`rank.ts`)·시상 배지(`RankBadge`)·연도 색(`--year-*`) 단일 출처 유지
- 상세 버튼 터치 영역이 표의 compact 분기점과 연결됨(`RowDetailButton.vue:20-25`, `YearlyRanking.vue:371,768`, `MyProfile.vue:181,612-616` 기본 sm). 월간 표(`MonthlyTable.vue:1231`)도 같은 prop 사용 → 화면 간 규칙 일치
- 연도 주소 파라미터(`?year=`)를 두 화면이 같은 규칙(4자리·목록 안 연도만)으로 읽음(`YearlyRanking.vue:69-98`, `MyProfile.vue:123-148`). "랭킹 보기"→뒤로 가기 시 같은 해 유지
- 감점 요인: 1등조 배지 마크업 복제 2곳, 토큰 표류 2건. 체계 붕괴 아님

## 요약

- P0 0건 · P1 0건 · P2 0건 · P3 5건
- re3 P2 2건: 해결 2
- re3 "18점 도달에 필요한 것" 7항목: 해결 2 · 미해결 5(모두 P3 수준)
- 새로 찾은 문제: 주소 연도 무효 값 잔존(P3) 1건

## 이전 목록 판정표

### re3 P2 이슈

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| P2-1 | "순위 순으로 보기" 누른 뒤 포커스 유실 | 해결 | `YearlyRanking.vue:252-259` `resetToRankOrder`가 `await nextTick()` 뒤 `ranking-sort-${rankBasis}`로 포커스. `:720` 정렬 버튼에 `id` 부여. 기준 열(평균 스코어·평균 Net, `:456-457`)은 `cls: ''`라 모든 폭에서 보임 → 숨은 요소에 포커스하는 실패 경로 없음. 시험 `myProfileYear.test.ts:138-143` |
| P2-2 | 랭킹 표 640~767px 상세 버튼 32px | 해결 | `RowDetailButton.vue:20-25,34-35` `compactBelow` prop, `md`면 `min-h-11 md:min-h-8`. `YearlyRanking.vue:768` `compact-below="md"`, `:371` `useCompactTable('md')`와 일치. 클래스 문자열이 코드에 그대로 있어 Tailwind 생성 대상. 시험 `myProfileYear.test.ts:144-146` |

### re3 "18점 도달에 필요한 것" 목록

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| 1-1 | 1등조 색 무채색화 또는 DESIGN.md 예외 명시, Net 파랑과 값 분리 | 미해결 | `index.css:104` `--group-first`와 `:95` `--net-plus` 같은 값 `oklch(0.546 0.245 262.881)`. `DESIGN.md:120` "조 같은 나머지 열은 무채색" 그대로, 예외 문구 없음 |
| 1-2 | 4위 카드 바탕 `podium-4-bg` 토큰화, 토큰 값 slate-100 | 미해결 | `rank.ts:35-37` 원시 `bg-slate-100`(대비 근거 주석은 있음). `index.css:165` `--color-podium-4-bg`(slate-200 70%) 코드 어디서도 미사용 |
| 2-1 | `RowDetailButton` compact 분기점 연동, 44px | 해결 | 위 P2-2와 같음 |
| 2-2 | 그래프 막대 호버 `hover:hover` 한정 | 미해결 | `MemberScoreTrend.vue:333` `group-hover:fill-muted` 그대로(파일 변경 없음) |
| 3-1 | "순위 순으로 보기" 포커스 이동 | 해결 | 위 P2-1과 같음 |
| 3-2 | 버튼을 알림 영역 밖으로 | 미해결 | `YearlyRanking.vue:678-689` `role="status"` 안에 `Button` 그대로 |
| 본문 P3 | 공용 `GroupBadge` 미사용 | 미해결 | `MyProfile.vue:650-653,703-706` 같은 마크업 2회 복제, `hover:bg-group-first` 잔재 포함 |

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|
| P3 | `src/index.css:95,104`, `DESIGN.md:120`, `src/pages/MyProfile.vue:650-653` | 1등조 배지 바탕이 Net `+` 파랑과 같은 값. 나의 기록 한 줄에서 Net 열 파랑 글자와 결과 열 파랑 배지가 나란히 나옴. DESIGN.md "조는 무채색, 열 색 재사용 금지"와 충돌. 3회차 연속 미해결 | `/impeccable colorize` (1등조 무채색 진한 배지, 또는 DESIGN.md에 예외 명시 후 값 분리) | 예 (`index.css` 토큰, `GroupBadge`) |
| P3 | `src/lib/rank.ts:35-37`, `src/index.css:165` | 4위 카드 바탕만 원시 `bg-slate-100`, `--color-podium-4-bg` 죽은 토큰. 1~3위는 토큰 | `/impeccable polish` (토큰 값을 slate-100으로 바꾸고 `bg-podium-4-bg` 사용) | 예 (`index.css`, `rank.ts`) |
| P3 | `src/pages/MyProfile.vue:650-653,703-706`, `src/components/monthly/GroupBadge.vue:7,19` | 공용 `GroupBadge`("색을 바꿀 때는 여기 한 곳만") 대신 같은 마크업 2회 복제. 위 1등조 색 결정 시 화면 간 불일치 재발 구조 | `/impeccable polish` (`GroupBadge` 재사용, 필요하면 `ui/`로 이동) | 예 (`GroupBadge` 공용화) |
| P3 | `src/components/MemberScoreTrend.vue:333` | 막대 슬롯 `group-hover:fill-muted`가 터치 기기에서 탭 뒤 회색으로 남음. 이전·다음 버튼으로 옮기면 직전 막대 잔상이 선택 표시와 겹침 | `/impeccable polish` (`@media (hover:hover)` 한정 변형) | 아니오 |
| P3 | `src/pages/YearlyRanking.vue:678-689` | 알림 영역(`role="status"`) 안에 "순위 순으로 보기" 버튼. 안내가 생길 때 버튼 이름까지 함께 읽히고, 알림 영역은 조작 요소 자리가 아님. 안내 문장 `span`만 `role="status"` 안에 두고 버튼은 형제로 분리 | `/impeccable harden` | 아니오 |

- 새로 확인했으나 문제 아님으로 판정
  - `MyProfile.vue:123-148` `?year=`가 목록에 없는 값(예: `?year=2019`)이면 기본 연도로 열리고 주소에는 무효 값이 남음. 화면 동작은 정상, 사용자가 연도를 고르면 덮어씀. 감점 없음(참고만)
  - `resetToRankOrder` 뒤 포커스가 간 정렬 버튼 이름에 현재 정렬 상태가 없음. 상태는 `th`의 `aria-sort`(`YearlyRanking.vue:714`)가 알리므로 규칙상 충분

## 차원별 메모

### 접근성 (4)
- 해결 확인: 정렬 초기화 후 포커스 이동(`YearlyRanking.vue:252-259`). 그래프 이동 버튼 `aria-disabled`(`MemberScoreTrend.vue:90-93`), 정렬 안내 live 영역 상시, 움직임 줄이기 즉시 이동 유지
- 잘된 점: 순위 기준 `radiogroup` + roving tabindex + 화살표 키(`:241-247,572-573`), 정렬 `button` + `aria-sort`, 표 `caption`, 행 머리글, 메달 `role=img` + 공동 순위 `aria-label`, 순위 없음 `sr-only` 사유, 내 줄 이동 시 포커스 이동(`:349-358`), "랭킹 보기" 링크 연도 포함 `aria-label`(`MyProfile.vue:499`)
- 남은 것: 알림 영역 안 버튼(P3). 4점 유지

### 성능 (4)
- 변경분 비용 무시 수준. 연도 주소 반영은 `router.replace`로 기록 누적 없음(`MyProfile.vue:147`)

### 테마·토큰 (3)
- 의미색 전부 토큰, 그래프 `--year-*` + `color-mix`, 평균 스코어 `--avg-score`
- 감점: 1등조 파랑 규칙 충돌, 4위 바탕 원시 값·죽은 토큰. 둘 다 re2부터 변경 없음. 이 차원만 만점 미달

### 반응형 (4)
- 해결: 랭킹 표 상세 버튼 640~767px에서도 44px. "순위 순으로 보기" `size="sm"` 모바일 44px(`Button.vue:20`), 정렬 버튼 모바일 `min-h-11`(`YearlyRanking.vue:718`), "랭킹 보기" 링크 `min-h-11`(`MyProfile.vue:500`)
- 유지: 375px 랭킹 표 참석 횟수 이름 아래 줄(`YearlyRanking.vue:775-777`), 나의 기록 표 `:scroll="false"`(`MyProfile.vue:581`)
- 남은 것: 그래프 끈끈한 호버(P3)

### 구현 일관성 (4)
- 감지기 0건, 변경분마다 정적 시험 동반
- 국소 감점 요인: `GroupBadge` 복제(P3)

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

1. 테마 3→4 (필수)
   - 1등조 색을 DESIGN.md 규칙에 맞춰 무채색으로 바꾸거나, DESIGN.md `:120` 근처에 "조 배지는 group-first 예외" 명시 후 `--group-first` 값을 `--net-plus`와 분리 (`index.css:104`)
   - 4위 카드 바탕을 `bg-podium-4-bg`로, `--color-podium-4-bg` 값을 slate-100으로 갱신(죽은 토큰 제거) (`rank.ts:37`, `index.css:165`)
2. 유지 조건 (현재 4점 차원)
   - 반응형: 그래프 막대 호버를 `hover:hover` 기기로 한정 (`MemberScoreTrend.vue:333`). 방치 시 다음 회차 감점 사유 가능
   - 접근성: 알림 영역에서 버튼 분리 (`YearlyRanking.vue:678-689`)
   - 구현 일관성: 나의 기록 1등조 배지를 `GroupBadge`로 교체 (`MyProfile.vue:650-653,703-706`). 1번 색 결정과 함께 처리해야 화면 간 불일치 방지

## 권장 순서

1. [P3] `/impeccable colorize` : 1등조 파랑과 DESIGN.md 열 색 규칙 정리(앱 전역 결정, 월간 `GroupBadge` 포함)
2. [P3] `/impeccable harden` : 알림 영역에서 "순위 순으로 보기" 버튼 분리
3. `/impeccable polish` : `GroupBadge` 재사용, podium-4 토큰 복구, 그래프 끈끈한 호버
