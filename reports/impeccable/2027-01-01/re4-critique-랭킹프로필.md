⚠️ DEGRADED: single-context (워크플로 하위 에이전트 안에서 실행, Task 도구 없음. 설계 검토 A 완료 후 감지기 B 실행)

# critique · 연간 랭킹·나의 기록 (재감사 4차)

- 날짜: 2027-01-01
- 감사자: 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용(소스 수정 없음)
- 대상: `src/pages/YearlyRanking.vue`, `src/pages/MyProfile.vue`, `src/components/MemberScoreTrend.vue`, `src/components/ui/RankBadge.vue`, `src/lib/ranking.ts`, `src/lib/rank.ts` (+ 동작 확인용 `src/data/index.ts`, `src/components/ui/AsyncState.vue`, `src/components/ui/RowDetailButton.vue`, `src/pages/myProfileYear.test.ts`)
- 관점: 회원이 로그인 후 자기 순위·기록·추이를 확인하는 흐름 (모바일 375px, 중장년)
- 근거: 코드 정독 + 작업 트리 diff(`git diff`). 브라우저 렌더 실측 없음 → 판단은 모두 코드 근거
- 이번 회차 변경(대상 영역): MyProfile `?year=` 주소 연동(MyProfile.vue:123-148), 랭킹 "순위 순으로 보기" 후 포커스 이동(YearlyRanking.vue:252-259, 720), 랭킹 이름 상세 버튼 md 미만 44px(YearlyRanking.vue:768, RowDetailButton.vue). MemberScoreTrend·RankBadge·lib 2개는 변경 없음
- 채점 기준: 3차 보고서(re3) P2·P3 전 항목을 고정 기준으로 판정. re3 에는 "…점 도달에 필요한 것" 목록 없음(판정 문단의 우선순위 제안은 P 목록과 같음). 점수는 현재 코드로 독립 채점
- 감점 제외(사용자 결정): 본문 14px·최소 13px, 툴바 xs 32/28px, 한도=빨강, 유휴 로그아웃 시간, 연도별 색 토큰, 개조식 문구, "27년 기준핸디"/2027 표기, 분모 0인 연도 순위 차단, 인간미 숫자 입력, 월간 모바일 편집 표 세로 스크롤, "26년 기준핸디" 약식 표기
- 감지기(B): `impeccable detect --json` 대상 마크업 4개 → `[]`, exit 0

## 휴리스틱 점수표

| # | 휴리스틱 | 점수 | 핵심 근거 |
|---|---|---|---|
| 1 | 시스템 상태 가시성 | 4 | 랭킹 pending·오류 분리 유지(YearlyRanking.vue:120-129). 상단 내 순위 줄, 나의 기록 순위 카드 6분기(MyProfile.vue:322-350) |
| 2 | 현실 세계와 일치 | 4 | 0회 해 "아직 치른 경기 없음", 조회 창 밖 "순위 미산정" 사유 문구. 그래프 "낮을수록 좋음" |
| 3 | 사용자 통제·자유 | 4 | 기준 토글 "(기본)", "순위 순으로 보기" 복귀 후 포커스가 기준 열 정렬 버튼으로 이어짐(YearlyRanking.vue:254-259). 두 화면 연도 모두 주소에 남음 |
| 4 | 일관성·표준 | 4 | 두 화면 연도 주소 규칙 동일(4자리 검증 → 목록에 있을 때만 → `router.replace`): YearlyRanking.vue:71-99 = MyProfile.vue:123-148. 순위 함수 단일(lib/ranking.ts) |
| 5 | 오류 예방 | 4 | 읽기 화면. 순위 기준은 명시 토글로만, 정렬 라벨 "순위는 그대로" |
| 6 | 기억 대신 인식 | 4 | 참석·기준 횟수 병기, "내 줄 보기", 순위 카드에 "평균 스코어 기준" |
| 7 | 유연성·효율 | 4 | 나의 기록 ↔ 랭킹 왕복 시 양쪽 모두 연도 보존. 나의 기록에서 2025 선택 → `?year=2025` 기록(MyProfile.vue:144-148) → "랭킹 보기"가 같은 해 전달(498) → 뒤로 가기 시 주소에서 2025 복원(130-136). 3차 P2 해소 |
| 8 | 미학·최소주의 | 3 | 0회 해 랭킹 화면에 안내 상자(YearlyRanking.vue:631-641)와 표 빈 상태(669-670)가 같은 사실을 이중 표시. 375px 표 앞 적층 다단 구성 그대로 |
| 9 | 오류 인식·진단·복구 | 3 | 나의 기록 순위 카드 실패 문구 고정(MyProfile.vue:481), 랭킹 AsyncState 는 원인까지 표시 → 화면별 진단 수준 차이 지속. 연도 구분 없는 전역 오류 한 칸(data/index.ts:499-545) 그대로 |
| 10 | 도움말·문서 | 4 | 참석 기준 한 줄 + "순위 규칙 자세히", 조회 창 밖 해 미산정 사유 문단 |
| **합계** | | **38/40** | **Excellent (36–40)** |

- 3차 대비 +1 (H7 3→4). 나머지 감점 2점(H8·H9)은 3차 P3 미해결 항목에서 그대로 옴

## 이전 목록 판정 (re3 고정 기준)

| # | re3 항목 | 등급 | 판정 | 근거 (파일:라인) |
|---|---|---|---|---|
| 1 | 나의 기록 고른 연도가 주소에 남지 않아 랭킹 왕복 시 초기화 | P2 | 해결 | MyProfile.vue:123-129(`queryYear` 4자리 검증), 130-142(watch 에 `queryYear` 추가, 목록에 있을 때만 적용, 데이터 늦게 와도 재적용), 144-148(`router.replace({ query: { ...route.query, year: y } })` 로 기록 누적 없음). 테스트 myProfileYear.test.ts 추가 |
| 2 | 0회 해 안내 상자 + 표 빈 상태 문구 이중 표시 | P3 | 미해결 | YearlyRanking.vue:631-641 안내 상자, 664-670 AsyncState `empty-title`·`empty-hint` 가 `noGamesYet` 분기 없이 그대로 |
| 3 | `yearlyRankingLoading`·`yearlyRankingError` 전역 한 칸(연도 구분 없음) | P3 | 미해결 | data/index.ts:499-500, 522-545 변경 없음. YearlyRanking.vue:127-129 도 전역 오류를 그대로 씀 |
| 4 | 나의 기록 순위 카드 실패 문구 고정(원인 버림) | P3 | 미해결 | MyProfile.vue:481 "순위 불러오기 실패 · 잠시 후 다시 시도", `myRank.message` 미사용 |
| 5 | 평균 값이 로컬 계산 → 서버 값으로 바뀌어 숫자 깜빡임 | P3 | 미해결 | MyProfile.vue:285-297 서버 값 없으면 로컬 계산 그대로 표시 |
| 6 | AsyncState 한국어 서버 문구 원문 노출 | P3 | 미해결 | AsyncState.vue:66 그대로 (공유 자원) |
| 7 | 375px 표 앞 적층 7단, 첫 화면 표 머리 확인 필요 | P3 | 미해결(미확인) | YearlyRanking.vue:470-658 구조 변경 없음. 렌더 실측 없음 |

- 요약: P2 1건 해결, P3 6건 전부 미해결. 이번 회차는 P2 해소와 접근성 마감(포커스 복귀, 가로 휴대폰 44px)에 집중

## 이번 회차 변경 검증

- `resetToRankOrder` 포커스 이동(YearlyRanking.vue:254-259): 대상 버튼 `ranking-sort-avg_score`/`ranking-sort-avg_net_score` 는 `cls: ''`(453-458)로 모든 폭에서 보임 → `focus()` 실패 없음. 버튼이 든 안내줄이 v-if 로 사라져도 포커스가 body 로 빠지지 않음
- RowDetailButton `compactBelow="md"`(RowDetailButton.vue): 랭킹 표의 상세 분기점 `useCompactTable('md')`(YearlyRanking.vue:371)와 터치 높이 분기점이 일치. 640~767px 가로 휴대폰에서도 44px. 기본값 `sm` 이라 다른 사용처 영향 없음
- MyProfile `?year=`: 잘못된 값(`?year=abc`, 목록 밖 해)은 무시하고 기본 연도. 랭킹과 같은 방어 규칙

## 디자인 고유성 판단

- 모임 규칙(치른 경기 50% 참석, 평균 스코어 기본, 공동 순위, 시상 3종, 최근 2년 조회 창)이 화면 문구·구조에 그대로 드러남. 범용 랭킹 템플릿과 구별되는 수준 유지
- 두 화면이 연도 주소 규칙까지 같은 코드 모양으로 맞물림. 화면 간 이동에서 맥락을 잃지 않는 구조 완성
- 남은 약점은 경계 상태 문구 중복과 오류 진단 수준 차이. 모두 마감 작업

## P0~P3 목록

| 등급 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | src/pages/YearlyRanking.vue:631-641, 664-670 | 0회 해(예: 2027)에서 안내 상자 "아직 치른 경기 없음 · 첫 경기 스코어 저장 후 참석 기준·순위 표시" 아래 표 빈 상태 "2027년 기록 없음 · 모임 결과 저장 후 이 표에 순위 표시"가 반복. `noGamesYet` 일 때 AsyncState 빈 상태 문구 생략 또는 안내 상자 하나로 합칠 것 (re3 지적 유지) | /impeccable distill | 아니오 |
| P3 | src/data/index.ts:499-545 / src/pages/YearlyRanking.vue:120-129 | 랭킹 로딩·오류가 연도 구분 없는 전역 한 칸. A 해 요청 중 B 해로 전환, A 가 늦게 실패하면 B 도착 전까지 B 화면에 A 의 오류가 잠깐 뜸. 요청 연도를 함께 기록해 현재 연도 오류만 쓸 것 (re3 지적 유지) | /impeccable harden | 예 (data/index.ts 전역 상태, 나의 기록과 공유) |
| P3 | src/pages/MyProfile.vue:479-486 | 순위 카드 실패 문구 고정. 같은 RPC 실패를 랭킹 AsyncState 는 원인까지 표시. `myRank.message` 를 보조 줄로 붙이거나 양쪽 고정 문구로 통일 (re3 지적 유지) | /impeccable clarify | 아니오 |
| P3 | src/pages/MyProfile.vue:285-297 | 서버 요약 도착 전 로컬 평균 → 도착 후 서버 평균으로 숫자 교체. 반올림·집계 차이가 있으면 카드 숫자가 한 번 바뀜. 조회 창 안 해는 서버 요약 로딩 중 "-" 또는 골격 표시 (re3 지적 유지) | /impeccable polish | 아니오 |
| P3 | src/components/ui/AsyncState.vue:66 | 한국어 서버 문구 원문 노출 지속. 문구 관리가 서버 함수 쪽에 흩어짐 (re3 지적 유지) | /impeccable clarify | 예 (모든 화면 로딩·오류·빈 상태 공용) |
| P3 | src/pages/YearlyRanking.vue:470-658 | 375px 표 앞 적층(제목·연도·CSV / 메달 카드 / 기준 토글 / 참석 기준 줄 / 규칙 접기 / 내 순위 줄). 첫 화면에 표 머리가 보이는지 렌더 실측 필요. 안 보이면 참석 기준 줄을 내 순위 줄에 합치는 방안 (re3 지적 유지) | /impeccable layout | 아니오 |
| P3 (신규) | src/pages/MyProfile.vue:130-136 / src/pages/YearlyRanking.vue:80-86 | 주소 연도가 목록에 없으면(`?year=1999`, 오타) 화면은 기본 연도를 여는데 주소에는 잘못된 값이 남음. 그 상태에서 공유·북마크하면 주소와 화면 연도가 어긋남. 무시할 때 `router.replace` 로 `year` 를 지우거나 기본 연도로 고쳐 쓸 것 | /impeccable harden | 아니오 |
| P3 (신규) | src/pages/YearlyRanking.vue:254-259, 681-692 | "순위 순으로 보기" 후 포커스는 정렬 버튼으로 옮기지만 `role=status` 영역이 비기만 하고 "순위 순으로 되돌림" 같은 완료 안내가 없음. 화면 낭독기 사용자는 정렬 버튼 이름("평균 스코어 순으로 정렬")만 들어 결과를 aria-sort 로 추론해야 함. 상태 영역에 짧은 완료 문구를 잠시 남길 것 | /impeccable harden | 아니오 |

- 집계: P0 0건, P1 0건, P2 0건, P3 8건(유지 6, 신규 2)

## 잘 된 점

- 두 화면의 연도 주소 연동이 같은 규칙·같은 코드 모양. 왕복·새로고침·뒤로 가기 모두 같은 해로 복원
- 사라지는 버튼의 포커스 복귀를 실제로 보이는 대상(기준 열 정렬 버튼)으로 처리. 키보드 사용자 흐름 단절 없음
- 터치 영역 분기점을 상세 창 분기점(md)과 맞춘 공용 컴포넌트 속성 추가. 기본값 유지로 다른 화면 영향 없음, 월간 표도 같은 속성 사용
- 변경마다 정적 테스트 동반(myProfileYear.test.ts 신규 3건)

## 페르소나 점검

- **중장년 회원 "김 총무"(375px·큰 글씨)**: 나의 기록에서 2025 를 보다 "랭킹 보기" → 뒤로 가기 시 2025 유지. 3차의 "아까 보던 해가 어디 갔나" 해소. 새해 2027 을 고르면 같은 사실 안내를 두 번 읽음
- **Casey(모바일 한 손·가로 회전)**: 가로 휴대폰(640~767px)에서도 이름 상세 버튼 44px. 기준 토글·규칙 접기·내 줄 보기 44px
- **Sam(보조기기)**: "순위 순으로 보기" 후 포커스가 기준 열 정렬 버튼에 안착. 완료 안내 문구는 없음(신규 P3)

## 38점 도달에 필요한 것 (다음 회차 고정 기준)

- 현재 38점 달성. 다음 회차는 38점 유지·39점 이상 여부를 아래 항목으로 판정
1. H8: 0회 해 랭킹 화면의 안내 상자·표 빈 상태 중복 제거 (YearlyRanking.vue:631-641, 664-670)
2. H9: 나의 기록 순위 카드 실패 문구와 랭킹 AsyncState 의 진단 수준 통일 (MyProfile.vue:479-486)
3. H9: 랭킹 오류·로딩에 요청 연도 기록, 현재 연도 오류만 표시 (data/index.ts:499-545, YearlyRanking.vue:120-129)
4. H1·H8: 서버 요약 로딩 중 평균 카드 숫자 교체 방지 (MyProfile.vue:285-297)
5. H4: 목록 밖 `?year=` 값을 주소에서 정리 (MyProfile.vue:130-136, YearlyRanking.vue:80-86)
6. H1: "순위 순으로 보기" 완료 안내를 `role=status` 에 표시 (YearlyRanking.vue:681-692)
7. 회귀 금지: 3차·4차 해결 항목(랭킹 오류 정지 해소, 기본 연도 통일, 0회 해 분기, 양방향 연도 보존, 포커스 복귀, md 미만 44px) 유지

## 판정

- 38/40. P0·P1·P2 0건. 남은 8건 모두 P3 마감 작업
- 우선순위 제안: 0회 해 중복 문구(distill) → 순위 카드 오류 진단 통일(clarify) → 전역 오류 연도 구분(harden, 공유 자원)
