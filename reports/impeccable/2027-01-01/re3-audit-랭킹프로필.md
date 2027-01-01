# re3 audit · 연간 랭킹·나의 기록 (2027-01-01)

- 대상: `src/pages/YearlyRanking.vue`, `src/pages/MyProfile.vue`, `src/components/MemberScoreTrend.vue`, `src/components/ui/RankBadge.vue`, `src/lib/ranking.ts`, `src/lib/rank.ts` (+ 참고 `RowDetailButton.vue`, `Table.vue`, `Button.vue`, `Badge.vue`, `index.css`, `monthly/GroupBadge.vue`, `composables/useCompactTable.ts`)
- 방식: 코드 근거 감사. 수정에 참여하지 않은 독립 감사. 렌더 실측 없음(개발 서버 미기동). 폭·터치 크기는 클래스 값으로 추정
- re2 이후 변경 파일(수정 시각 기준): `YearlyRanking.vue`, `MyProfile.vue`, `MemberScoreTrend.vue`, `index.css`, `DESIGN.md`. 변경 없음: `rank.ts`, `RowDetailButton.vue`, `GroupBadge.vue`, `Table.vue`
- 감지기: `impeccable detect --json --no-advisory` 대상 5파일 0건. `.vue`는 정규식 규칙만 적용돼 대비·작은 글자 규칙은 미실행(감지기 자체 안내)
- 시험: `ranking.test.ts`·`rank.test.ts`·`memberScoreTrend.test.ts`·`myProfileYear.test.ts` 4파일 49건 통과
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32/28px, 한도=빨강, 유휴 로그아웃 시간, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0 연도 순위 차단, 인간미 숫자 입력, 월간 모바일 편집 표 세로 스크롤 상자, 핸디 산식 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 그래프 이동 버튼 포커스 유실·정렬 안내 live 영역·움직임 줄이기 모두 해결. 새로 찾은 "순위 순으로 보기" 누른 뒤 포커스 유실(P2) 1건 |
| 2 | 성능 | 4 | 집계는 서버 RPC·연도 캐시, `assignRanks` 기준 변경 시 1회, 그래프 `useResizeObserver` 1곳. 병목 없음 |
| 3 | 테마·토큰 | 3 | re2 지적 2건(1등조 파랑 규칙 충돌, 4위 바탕 원시 `bg-slate-100`·죽은 토큰) 둘 다 그대로 |
| 4 | 반응형 | 3 | 나의 기록 표 `:scroll="false"`로 해결. 랭킹 표 640~767px 상세 버튼 32px 그대로, 그래프 막대 터치 끈끈한 호버 그대로 |
| 5 | 구현 일관성 | 4 | 순위 규칙 `lib/ranking.ts` 단일화 유지, DESIGN.md 표 스크롤 규칙과 코드 일치 회복. `GroupBadge` 복제는 국소 |
| **합계** | | **18/20** | **Excellent (소소한 마무리)** |

## 구현 일관성 판정

- 통과
- 순위 규칙(`ranking.ts`)·시상 색(`rank.ts`)·시상 배지(`RankBadge`)·연도 색(`--year-*`)이 각각 한 곳에서 나오고 두 화면이 같은 함수 사용
- 나의 기록 표가 DESIGN.md "표는 스스로 스크롤하지 않음(`Table scroll=false`)" 규칙으로 복귀(`MyProfile.vue:549-551,566-567`)
- 움직임 줄이기 처리가 두 곳 모두 같은 방식(`matchMedia` → `behavior: 'auto'`)으로 통일(`YearlyRanking.vue:351-353`, `MemberScoreTrend.vue:99-102`)
- 감점 요인: 1등조 배지 마크업 복제 2곳, 토큰 표류 2건. 체계 붕괴 아님

## 요약

- P0 0건 · P1 0건 · P2 2건 · P3 5건
- re2 "18점 도달에 필요한 것" 5항목: 해결 2 · 미해결 3
- re2 본문 P3 중 목록 밖 3건: 해결 2 · 미해결 1
- 새로 찾은 문제: "순위 순으로 보기" 버튼 누른 뒤 포커스 유실(P2), 알림 영역 안의 조작 버튼(P3)

## 이전 목록 판정표 (re2 "18점 도달에 필요한 것" 고정 기준)

| # | 항목 | 판정 | 근거(파일:라인) |
|---|------|------|-----------------|
| 1-1 | 1등조 색을 무채색으로 바꾸거나 DESIGN.md에 예외 명시, Net 파랑과 값 분리 | 미해결 | `src/index.css:104` `--group-first`가 `:95` `--net-plus`와 같은 값 `oklch(0.546 0.245 262.881)`. `DESIGN.md:120` "조 같은 나머지 열은 무채색" 그대로, 예외 문구 없음. `index.css:90-91` 주석만 "뜻이 달라 이름을 나눴다" |
| 1-2 | 4위 카드 바탕을 `podium-4-bg` 토큰으로, 토큰 값을 slate-100으로 | 미해결 | `src/lib/rank.ts:35-37` 여전히 원시 `bg-slate-100`. `src/index.css:165` `--color-podium-4-bg`(slate-200 70%)는 코드 어디서도 미사용(죽은 토큰) |
| 2-1 | `RowDetailButton`에 compact 분기점 연동, 상세 버튼 켜지는 폭 전체 44px | 미해결 | `src/components/ui/RowDetailButton.vue:27` `min-h-11 … sm:min-h-8` 그대로(파일 변경 없음). 랭킹 표는 `YearlyRanking.vue:367` `useCompactTable('md')` → 640~767px에서 버튼 켜짐 + 32px |
| 2-2 | 나의 기록 모바일 표 `:scroll="false"` | 해결 | `src/pages/MyProfile.vue:566-567` `:scroll="false"`, 주석 `:549-551,564-565` 현재 열 구성과 일치. `Table.vue:51-55` scroll=false면 region·tabindex 미부여 → 탭 정지 1개 감소 |
| 3 | 그래프 이동 버튼 끝에서 포커스 유실 수정 | 해결 | `src/components/MemberScoreTrend.vue:90-93` `disabled` 대신 `aria-disabled`, `:239-242,266-269` 끝에서도 버튼 유지, `:94-96` 없는 쪽은 `step`이 무시 |

re2 본문 P3 중 위 목록 밖 항목

| re2 등급 | 항목 | 판정 | 근거 |
|----------|------|------|------|
| P3 | 정렬 안내 `role="status"`가 `v-if`와 함께 생김 | 해결 | `YearlyRanking.vue:672-685` 바깥 `div role="status"` 상시, 내용만 `v-if` |
| P3 | `scrollIntoView` smooth가 움직임 줄이기 무시 | 해결 | `YearlyRanking.vue:351-353`, `MemberScoreTrend.vue:99-102` |
| P3 | 그래프 막대 `group-hover:fill-muted` 터치 끈끈한 호버 | 미해결 | `MemberScoreTrend.vue:333` 그대로 |
| P3 | 공용 `GroupBadge` 미사용 | 미해결 | `MyProfile.vue:636-639,689-692` 같은 마크업 2회 복제(`hover:bg-group-first`는 `Badge.vue:6` 무호버 원칙상 불필요한 잔재) |

## P0~P3 이슈

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|
| P2 | `src/pages/YearlyRanking.vue:674-684,252-255` | "순위 순으로 보기"를 누르면 `resetToRankOrder`가 `inRankOrder`를 참으로 만들어 버튼이 든 `div`가 `v-if`로 사라짐. 키보드·화면 낭독기 사용자의 포커스가 body로 빠져 표 위치를 잃음(그래프 버튼에서 고친 것과 같은 유형, WCAG 2.4.3 취지). re2 때도 있던 구조로 이번에 확인. 누른 뒤 포커스를 순위 기준 토글이나 현재 기준 열 정렬 버튼으로 옮기기 | `/impeccable harden` | 아니오 |
| P2 | `src/components/ui/RowDetailButton.vue:27`, `src/pages/YearlyRanking.vue:367,763` | 랭킹 표는 768px 미만에서 상세 버튼을 켜지만 버튼 높이는 640px부터 32px. 가로로 든 휴대폰(640~767px)에서 제품 원칙 44px 미달. WCAG 2.5.8(24px)은 충족. 나의 기록은 compact 기준이 `sm`(`MyProfile.vue:167`)이라 문제 없음 | `/impeccable adapt` (버튼이 compact 분기점을 받아 그 미만은 `min-h-11`) | 예 (`RowDetailButton` 공용) |
| P3 | `src/index.css:95,104`, `DESIGN.md:120`, `src/pages/MyProfile.vue:636-639` | 1등조 배지 바탕이 Net `+` 파랑과 같은 값. 나의 기록 한 줄에서 Net 열 파랑 글자(나쁜 쪽)와 결과 열 파랑 배지(좋은 쪽)가 나란히 나옴. DESIGN.md "조는 무채색, 열 색 재사용 금지"와 충돌. 월간 `GroupBadge`도 같은 토큰이라 앱 전역 결정 필요 | `/impeccable colorize` (1등조를 무채색 진한 배지로, 또는 DESIGN.md에 예외 명시 후 값 분리) | 예 (`index.css` 토큰, `GroupBadge`) |
| P3 | `src/pages/MyProfile.vue:636-640,689-693`, `src/components/monthly/GroupBadge.vue:7,17-21` | 공용 `GroupBadge`("색을 바꿀 때는 여기 한 곳만")가 있는데 나의 기록은 같은 마크업 2회 복제. 위 색 결정을 반영할 때 화면 간 불일치 재발 구조 | `/impeccable polish` (`GroupBadge` 재사용, 필요하면 `ui/`로 이동) | 예 (`GroupBadge` 공용화) |
| P3 | `src/lib/rank.ts:35-37`, `src/index.css:165` | 4위 카드 바탕만 원시 `bg-slate-100`, `--color-podium-4-bg`는 죽은 토큰. 1~3위는 토큰 | `/impeccable polish` (토큰 값을 slate-100으로, `bg-podium-4-bg` 사용) | 예 (`index.css`, `rank.ts`) |
| P3 | `src/components/MemberScoreTrend.vue:333` | 막대 슬롯 `group-hover:fill-muted`가 터치 기기에서 탭 뒤 회색으로 남음. 이전·다음 버튼으로 옮기면 직전 막대에 호버 잔상이 남아 선택 표시(윤곽·삼각형)와 겹침 | `/impeccable polish` (`@media (hover:hover)` 한정) | 아니오 |
| P3 | `src/pages/YearlyRanking.vue:674-684` | 알림 영역(`role="status"`) 안에 조작 버튼이 들어 있음. 안내가 생길 때 버튼 이름까지 함께 읽히고, 알림 영역은 조작 요소를 담는 자리가 아님. 안내 문장만 `role="status"`로 두고 버튼은 밖으로 | `/impeccable harden` (P2 포커스 수정과 함께) | 아니오 |

## 차원별 메모

### 접근성 (4)
- 해결 확인: 그래프 이동 버튼 `aria-disabled`(`MemberScoreTrend.vue:90-93`), 정렬 안내 live 영역 상시(`YearlyRanking.vue:674`), 움직임 줄이기 시 즉시 이동(`:352-353`)
- 잘된 점: 순위 기준 `radiogroup` + roving tabindex + 화살표 키(`:558-583`), 정렬 `button` + `aria-sort` + "(순위는 그대로)" 이름(`:705-716`), 표 `caption`, 행 머리글 `row-header`, 메달 `role=img` + 공동 순위 포함 `aria-label`(`:511,749-751`), 순위 없음 `sr-only` 사유(`:754`), 내 줄 이동 시 포커스 이동(`:354`), 그래프 `aria-pressed`·`aria-live`·키보드 포커스 윤곽(`MemberScoreTrend.vue:318,246,352-360`), 빈 스코어 칸 `sr-only` 사유(`MyProfile.vue:617`)
- 대비: re2 계산값 변경 요인 없음(관련 토큰·배경 클래스 불변). 그래프 이동 버튼 끝 상태 아이콘 `text-muted-foreground` 카드 위 약 5:1
- 4점 유지 조건: P2 "순위 순으로 보기" 포커스 유실. 방치 시 다음 회차 3점 사유

### 성능 (4)
- `yearly_ranking` RPC + 연도별 캐시, 20여 명 규모 계산
- `MyProfile.vue:192-231` 월마다 `find` 선형 탐색, 규모상 무해

### 테마·토큰 (3)
- 의미색 전부 토큰, 그래프 `--year-*` + `color-mix`, 평균 스코어 `--avg-score` 무채색
- DESIGN.md frontmatter에 `avg-score`·`row-self`·`primary-strong`·`input` 추가로 문서와 토큰 동기화 개선
- 감점: 1등조 파랑 규칙 충돌, 4위 바탕 원시 값·죽은 토큰(둘 다 re2부터 그대로)
- 다크 모드 없음은 DESIGN.md 결정이라 감점 없음

### 반응형 (3)
- 해결: 나의 기록 모바일 표가 페이지 스크롤로 돌아와 열 제목 sticky가 페이지 기준으로 동작
- 유지: 375px 랭킹 표 참석 횟수 이름 아래 줄(`YearlyRanking.vue:770-772`), 순위 기준 토글·규칙 펼침·정렬 버튼·내 줄 보기·그래프 이동 버튼 모바일 44px
- 감점: 640~767px 상세 버튼 32px(P2), 그래프 끈끈한 호버(P3)

### 구현 일관성 (4)
- 감지기 0건, 순위 규칙 시험 동반
- 국소 감점 요인: `GroupBadge` 복제(P3)

## 18점 도달에 필요한 것

현재 18점으로 도달. 19~20점 여유분과 유지 조건:

1. 테마 3→4
   - 1등조 색을 DESIGN.md 규칙에 맞춰 무채색으로 바꾸거나, 규칙에 "조 배지는 group-first 예외"를 적고 Net 파랑과 값 분리 (`index.css:104`, `DESIGN.md:120`)
   - 4위 카드 바탕을 `podium-4-bg` 토큰으로 되돌리고 토큰 값을 slate-100으로 갱신 (`rank.ts:37`, `index.css:165`)
2. 반응형 3→4
   - `RowDetailButton`이 compact 분기점을 받아 상세 버튼이 켜지는 폭 전체에서 44px (`RowDetailButton.vue:27`, `YearlyRanking.vue:763`)
   - 그래프 막대 호버를 `hover:hover` 기기로 한정 (`MemberScoreTrend.vue:333`)
3. 유지 조건 (접근성 4점)
   - "순위 순으로 보기" 누른 뒤 포커스 이동 처리(P2), 버튼을 알림 영역 밖으로(P3)

## 권장 순서

1. [P2] `/impeccable harden` : "순위 순으로 보기" 포커스 유지, 알림 영역에서 버튼 분리
2. [P2] `/impeccable adapt` : `RowDetailButton` compact 분기점 연동
3. [P3] `/impeccable colorize` : 1등조 파랑과 DESIGN.md 열 색 규칙 정리
4. `/impeccable polish` : `GroupBadge` 재사용, podium-4 토큰 복구, 그래프 끈끈한 호버
