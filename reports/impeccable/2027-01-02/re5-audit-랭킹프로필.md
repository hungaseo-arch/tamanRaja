# re5 audit · 연간 랭킹·나의 기록 (2027-01-02)

- 대상: `src/pages/YearlyRanking.vue`, `src/pages/MyProfile.vue`, `src/components/MemberScoreTrend.vue`, `src/components/ui/RankBadge.vue`, `src/lib/ranking.ts`, `src/lib/rank.ts`, `src/data/index.ts`(랭킹 부분) (+ 참고 `monthly/GroupBadge.vue`, `index.css`, `DESIGN.md`, `lib/errors.ts`, `composables/useRecordExport.ts`, `MonthlyTable.vue`)
- 방식: 코드 근거 감사. 수정에 참여하지 않은 독립 감사. 렌더 실측 없음(개발 서버 미기동). 폭·터치 크기는 클래스 값으로 추정
- re4 이후 변경(작업 트리 diff): `YearlyRanking.vue`(+53/-21), `MyProfile.vue`(+40/-21), `MemberScoreTrend.vue`(주석 +2), `rank.ts`, `index.css`, `DESIGN.md`, `data/index.ts`(연도별 로딩·오류 상태). 변경 없음: `RankBadge.vue`, `ranking.ts`, `GroupBadge.vue`
- 감지기: `impeccable detect --json --no-advisory` 대상 6파일 0건(`[]`)
- 시험: `src/lib`·`src/pages`·`src/components` 13파일 186건 통과
- 생성 CSS 확인: Tailwind 4.3.0 빌드 산출물(`dist/assets/index-*.css`)에서 `.group-hover\:fill-muted`가 `@media (hover:hover)` 안에 생성됨
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32/28px, 한도=빨강, 유휴 로그아웃 시간, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기, 인쇄 전용 11px

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 알림 영역에서 버튼 분리, 되돌림 완료 낭독 문구 추가, 골격 `motion-reduce` 처리. 걸리는 항목 없음 |
| 2 | 성능 | 4 | 연도별 요청 번호로 늦은 응답 폐기, 중복 요청 차단. 렌더 비용 변화 없음 |
| 3 | 테마·토큰 | 4 | 1등조 무채색 토큰화·DESIGN.md 반영, 4위 바탕 `bg-podium-4-bg` 복구. 원시 색은 문서화된 시상 그라데이션 예외뿐 |
| 4 | 반응형 | 4 | 끈끈한 호버는 빌드 CSS상 `hover:hover` 한정으로 확인. 터치·넘침 문제 없음 |
| 5 | 구현 일관성 | 3 | 연도별 중복 요청 차단이 `await loadYearlySummary`를 쓰는 CSV 내보내기에서 빈 집계를 돌려주는 회귀(P2) |
| **합계** | | **19/20** | **Excellent (소소한 마무리)** |

## 구현 일관성 판정

- 통과(감점 1)
- 단일 출처 유지: 순위 규칙 `ranking.ts`, 시상 색 `rank.ts`, 조 배지 `GroupBadge.vue`(이제 월간·나의 기록 공용, `DESIGN.md:191` 명시), 연도 색 `--year-*`
- 연도별 로딩·오류 분리(`data/index.ts:499-521`)로 다른 해의 늦은 실패가 화면에 섞이던 경로 제거. 두 화면 모두 고른 해 값만 읽음(`YearlyRanking.vue:129-138`, `MyProfile.vue:345-349`)
- 감점 요인: 중복 요청 차단의 부작용(아래 P2). 화면이 아니라 데이터 층 문제지만, 파일과 화면이 같은 숫자를 말한다는 앱 원칙(`data/index.ts:601-602` 주석)을 깨는 경로

## 요약

- P0 0건 · P1 0건 · P2 1건 · P3 2건
- re4 P3 5건: 해결 5
- re4 "20점 도달에 필요한 것" 5항목: 해결 5
- 새로 찾은 문제: P2 1건(CSV 연간 집계 누락 가능), P3 2건(오류 문구 중복, 조 배지 위치)

## 이전 목록 판정표

### re4 P3 이슈

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| P3-1 | 1등조 배지 바탕이 Net `+` 파랑과 같은 값, DESIGN.md 열 색 규칙 충돌 | 해결 | `index.css:104` `--group-first: oklch(0.32 0.02 145)`(무채색 먹색), `:90-91` 주석 갱신. `DESIGN.md:29`(frontmatter), `:117` "1등조 먹색 … 조는 부호·방향이 아니라 무채색". `:128` 열 색 약속과 일치. 흰 글자 대비 12:1 이상 |
| P3-2 | 4위 카드 원시 `bg-slate-100`, 죽은 토큰 `podium-4-bg` | 해결 | `rank.ts:36` `'border-podium-4 bg-podium-4-bg'`, `index.css:165-166` 토큰 값 `var(--color-slate-100)` + 대비 근거 주석 |
| P3-3 | 나의 기록 1등조 배지 마크업 복제, `GroupBadge` 미사용 | 해결 | `MyProfile.vue:52` import, `:677`(표), `:726`(상세 창) `GroupBadge` 사용. `hover:bg-group-first` 잔재 제거 |
| P3-4 | 그래프 막대 `group-hover:fill-muted` 터치 잔상 | 해결 | `MemberScoreTrend.vue:335` 클래스 유지, `:327-328` 주석. 빌드 CSS에서 `@media (hover:hover){.group-hover\:fill-muted…}` 생성 확인 → 터치 기기 미적용. re4 지적은 Tailwind v4 동작 기준으로 애초에 오판에 가까움 |
| P3-5 | 알림 영역(`role="status"`) 안 "순위 순으로 보기" 버튼 | 해결 | `YearlyRanking.vue:711-714` `p role="status"`에 안내 문장만, `:715` 버튼은 형제. 추가로 되돌린 뒤 4초간 sr-only 완료 문구(`:270-286,713`), 정렬 변경·언마운트 시 타이머 정리(`:278-279`) |

### re4 "20점 도달에 필요한 것" 목록

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| 1-1 | 1등조 무채색화 또는 DESIGN.md 예외 + `--net-plus`와 값 분리 | 해결 | 위 P3-1. 무채색 쪽을 택해 예외 없이 규칙 안으로 들어옴 |
| 1-2 | 4위 `bg-podium-4-bg` 사용, 토큰 값 slate-100 | 해결 | 위 P3-2 |
| 2-1 | 그래프 막대 호버 `hover:hover` 한정 | 해결 | 위 P3-4 |
| 2-2 | 알림 영역에서 버튼 분리 | 해결 | 위 P3-5 |
| 2-3 | 나의 기록 1등조 배지 `GroupBadge` 교체(색 결정과 함께) | 해결 | 위 P3-3. 색 변경이 `GroupBadge` 한 곳 경유라 월간·나의 기록 동시 반영 |

- re4 참고 항목 "주소 연도 무효 값 잔존": 해결. `YearlyRanking.vue:90-95`, `MyProfile.vue:141-146` 모임 목록 수신 완료(`dataInitialized`) 뒤 목록 밖 `?year=` 제거. `MEETINGS`는 전 기간을 한 번에 채우므로(`data/index.ts:178-181,205-217`) 부분 목록으로 잘못 지우는 경로 없음

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|
| P2 | `src/data/index.ts:542`, `:603-604`, `src/components/MonthlyTable.vue:1094` | 새 중복 요청 차단 `if (!reload && (… \|\| YEARLY_RANKING_LOADING[year])) return;`이 진행 중 요청을 기다리지 않고 즉시 반환. `getYearlyExportRows`는 `await loadYearlySummary(year)` 직후 `getYearlySummary(year)`를 읽으므로 같은 해 요청이 진행 중이면 빈 배열 → CSV의 "연간 평균 Net·연간 순위" 열이 조용히 빈칸. 재현: 월간 화면 CSV 버튼 연속 두 번 누름(버튼에 진행 중 비활성 없음), 또는 랭킹·나의 기록에서 해당 해 받는 중 월간으로 넘어가 바로 내보내기. 변경 전에는 중복 요청이라도 끝까지 기다려 값이 채워졌음 → 이번 변경의 회귀 | `/impeccable harden` (연도별 진행 중 `Promise`를 보관해 같은 해 호출은 그 약속을 돌려주기. `reload`·요청 번호 폐기 규칙은 유지. 시험: 진행 중 두 번째 호출이 결과를 기다리는지) | 예 (`data/index.ts` 공용 캐시, 월간 CSV) |
| P3 | `src/pages/MyProfile.vue:497-499`, `src/lib/errors.ts:41` | 순위 오류 줄에 보조 원인 문구 추가. 일반 서버 오류 시 "순위 불러오기 실패 · 잠시 후 다시 시도" 아래 "연간 랭킹 불러오기 실패 · 서버 오류 · 잠시 후 다시 시도 · 계속되면 관리자에게 문의"가 붙어 "실패"·"잠시 후 다시 시도"가 두 번. 네트워크·권한 오류는 새 정보가 있어 유효. 보조 줄은 `describeError`의 원인 부분만 쓰거나, 주 문구를 "순위 불러오기 실패"로 줄이기 | `/impeccable clarify` | 아니오 |
| P3 | `src/components/monthly/GroupBadge.vue`, `src/pages/MyProfile.vue:52` | 공용 배지가 `monthly/` 폴더에 있어 나의 기록이 월간 전용 폴더를 가져다 씀. DESIGN.md(`:191`)가 위치를 명시해 규칙 위반은 아님. 다음 화면(랭킹 등)이 쓰기 시작하면 `ui/`로 옮기는 편이 찾기 쉬움 | `/impeccable polish` | 예 (`GroupBadge`) |

- 확인했으나 문제 아님
  - `MyProfile.vue:296-298,541-557` 평균 카드 골격: 서버 집계 도착 전 숫자를 비워 도착 뒤 숫자 바뀜 방지. `animate-pulse motion-reduce:animate-none`, `aria-hidden` + sr-only "불러오는 중". 오류 시 로컬 평균으로 복귀(`!getYearlySummaryError`)
  - `YearlyRanking.vue:172-174,688` 경기 없는 해 표 카드 숨김: 오류가 있으면 표 카드 유지(다시 시도 경로 보존). 중복 빈 상태 제거로 타당
  - `data/index.ts:544-549,566-571` 요청 번호: 옛 응답·로그아웃 전 응답 폐기, `finally`도 최신 요청만 로딩 해제. `_fetchAll`의 `resetYearlyRanking` 뒤 버전 감시(`YearlyRanking.vue:114-118`, `MyProfile.vue:317-323`)가 재요청하므로 로딩 고착 없음
  - 1등조 `--group-first`와 `--avg-score`가 같은 값: 둘 다 무채색 잉크라 뜻 충돌 없음. 이름 분리 유지

## 차원별 메모

### 접근성 (4)
- 해결: 알림 영역 안 버튼 분리, 되돌림 결과 낭독(포커스 이동 + polite 안내 병행)
- 유지: 순위 기준 `radiogroup` + roving tabindex, 정렬 `aria-sort`, 표 `caption`, 메달 `role=img`, 그래프 이동 버튼 `aria-disabled`, 순위 오류 `role="alert"` + 다시 시도

### 성능 (4)
- 늦은 응답 폐기로 불필요한 재렌더 감소. 연도 전환 시 중복 RPC 차단(단, 기다림 없는 차단이 P2의 원인)

### 테마·토큰 (4)
- re2부터 이어진 토큰 표류 2건 모두 해소. 의미색 전부 토큰, DESIGN.md frontmatter에 `group-first`·`humanity`·`warning*`·`overlay` 추가로 문서와 코드 일치
- 원시 색: `rank.ts:26` Medalist 그라데이션 `gray-300/400`은 DESIGN.md Don't 항목의 문서화된 예외

### 반응형 (4)
- 그래프 호버 터치 잔상 없음(빌드 CSS 확인). 상세 버튼 md 분기·정렬 버튼 `min-h-11`·"순위 순으로 보기" sm 44px 유지

### 구현 일관성 (3)
- 감지기 0건, 변경분마다 시험 동반(186건 통과)
- 감점: 중복 요청 차단이 `await`로 결과를 기대하는 호출자(CSV)를 고려하지 않음(P2). 시험 없음

## 20점 도달에 필요한 것 (다음 회차 고정 기준)

1. 구현 일관성 3→4 (필수)
   - `loadYearlySummary`가 같은 해 진행 중 요청이 있으면 그 약속을 돌려주도록 변경(`data/index.ts:542`). 호출자가 `await` 뒤 바로 캐시를 읽어도 값이 있어야 함
   - 시험 추가: 진행 중 요청이 있을 때 `getYearlyExportRows` 결과의 `yearly_avg_net`·`yearly_rank`가 채워지는지
   - 선택: 월간 CSV 버튼 진행 중 비활성(`MonthlyTable.vue:1088-1097`)으로 연속 클릭 차단
2. 유지 조건 (현재 4점 차원)
   - 접근성: `p role="status"`는 항상 렌더 유지(`YearlyRanking.vue:711`). `hideEmptyTable` 조건이 넓어져 순위가 있는 해에서 표 카드가 사라지지 않게
   - 테마: 새 의미색은 `index.css` 토큰 + DESIGN.md 양쪽에 같이 등록(이번 회차 방식 유지)
3. 마무리(P3, 점수 무관)
   - 나의 기록 순위 오류 보조 줄의 "실패·다시 시도" 중복 정리(`MyProfile.vue:497-499`)
   - `GroupBadge`를 `ui/`로 이동 검토(세 번째 사용처가 생기기 전)

## 권장 순서

1. [P2] `/impeccable harden` : 연도별 진행 중 약속 공유로 CSV 연간 집계 누락 방지 + 시험
2. [P3] `/impeccable clarify` : 순위 오류 문구 중복 정리
3. `/impeccable polish` : `GroupBadge` 위치 정리
