⚠️ DEGRADED: single-context (서브에이전트 도구 미노출. Assessment A 판독 완료 후 detector 실행)

# Impeccable critique: 랭킹·프로필 (2027-01-01)

- 대상 : src/pages/YearlyRanking.vue, src/pages/MyProfile.vue, src/components/MemberScoreTrend.vue, src/components/PinChangeForm.vue, src/lib/rank.ts
- 참고 : src/data/index.ts, src/data/history.ts, src/composables/useAuth.ts, src/components/ui/{Table,Alert,RowDetailButton}.vue, src/index.css
- 방식 : 소스 판독 + `impeccable detect`. 375px 렌더 실측 없음
- 모드 : Operate (조회 중심 앱 화면)
- 이전 기록 반영 : critique3-랭킹프로필.md 의 A1·A2·A3·A4·A6·A8 해소 확인, 제외. 툴바 32px·13px(사용자 결정), Net 0 = 플러스 파랑(DESIGN.md 규칙), 한도 빨강(사용자 결정)은 감점 대상에서 제외
- 점수 : **28/40 (Good)**
- 건수 : **P0 0 / P1 1 / P2 6 / P3 12**

## 1. 휴리스틱 점수표

| # | 휴리스틱 | 점수 | 핵심 근거 |
|---|---|---|---|
| 1 | 시스템 상태 가시성 | 3 | AsyncState 로딩·오류·재시도, 정렬 aria-sort, 막대 선택 aria-live 양호. 통계 카드에 연도 표시 없음 |
| 2 | 현실 세계 일치 | 3 | 모임 용어 대체로 고정. "파 기준 오버(T/T)"·"스코어(오버파)"·"평균 스코어" 병용 |
| 3 | 사용자 통제·자유 | 3 | 연도 전환·상세 창 닫기·막대 선택 토글 가능. 막대 5px 폭이라 원하는 막대 선택이 어려움 |
| 4 | 일관성·표준 | 3 | 표 "예정"과 상세 창 "불참" 불일치, 추이 그래프 색이 토큰 밖 hex·Net 의미색과 색상 겹침 |
| 5 | 오류 예방 | 2 | 지난 해(2024년 이전) 랭킹의 참석 기준·기준핸디가 조회 창 밖 데이터로 조용히 0·"-" 처리 |
| 6 | 기억보다 인식 | 2 | 랭킹 표에서 내 줄 강조 없음, 나의 기록에 내 순위·현재 핸디 요약 없음 |
| 7 | 유연성·효율 | 3 | 열 정렬로 순위 기준 전환, CSV, 연도 선택. 막대 50여 개가 모두 Tab 정지점 |
| 8 | 미적·최소 디자인 | 3 | 숫자 우선 구성 유지. 그래프 글자 7.5~8.5px, 비활성 정렬 아이콘 opacity-30 |
| 9 | 오류 인식·복구 | 3 | PIN 오류 필드 포커스·사유 안내 양호. 네트워크 실패는 "저장 실패" 한 줄 |
| 10 | 도움말·문서 | 3 | 순위 부여 조건 문장, 표 caption, 그래프 범례 있음. 조건 문장이 표 아래 끝에 있음 |
| **합계** | | **28/40** | **Good (28~35)** |

## 2. 건수

| P0 | P1 | P2 | P3 |
|---|---|---|---|
| 0 | 1 | 6 | 12 |

## 3. 디자인 특이성 판정

- LLM 판정 : 모임 고유 규칙(50% 참석 기준, 순위 기준 전환, 공동 순위, 금·은·동·쇠 메달)이 화면에 직접 드러나 범용 골프 앱과 구분됨. 새로 들어온 최근 5년 스코어 그래프(연도별 색 막대 + 연간 평균 계단선)는 이 모임 데이터에 맞춘 구성. 다만 그래프만 토큰 체계 밖 색과 초소형 글자를 써 "잔디 위의 스코어카드" 시스템과 결이 갈림
- detector : 권고 2건, 모두 MemberScoreTrend.vue. 185행 7.5px, 220행 8.5px 가 DESIGN.md 글자 단계 밖. LLM 판정(P2-4)과 일치. 221행 8.5px 연도 라벨은 동일 패턴인데 미검출. YEAR_COLORS hex(70행)는 detector 미검출, LLM 만 지적
- 브라우저 오버레이 : 미실행 (렌더 환경 미구동, 읽기 전용 지시)

## 4. 이슈 목록

### P1

| ID | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P1-1 | src/pages/YearlyRanking.vue:104-118, 234-256, 483, 697-701 / src/data/index.ts:72-74, 174-190 | 연도 목록은 MEETINGS 전 기간(2022~)에서 만들지만 참석 기준 분모(playedMeetingIds)는 최근 2년만 받은 MEETING_RESULTS 로 셈. 2027-01-01 기준 조회 창은 2025년부터라 2024년 이전을 고르면 "치른 0회 모임 중 50% 이상(0회)"이 되어 1회 참석자까지 전원 순위를 받음. 기준핸디 열도 MONTHLY_HANDICAPS 창 밖이라 전원 "-". CSV 에도 같은 값이 나감. 나의 기록은 14e41b1 로 지난 해를 history.ts 에서 따로 받지만 랭킹은 같은 보완 없음. 새해 첫날부터 2024년이 새로 영향권에 들어옴 | harden | 예 (src/data/index.ts 또는 src/data/history.ts, 월간·참석 화면도 사용) |

### P2

| ID | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P2-1 | src/pages/YearlyRanking.vue:590-597 / src/pages/MyProfile.vue:322-360 | PRODUCT.md 성공 기준이 "몇 번의 터치로 자기 순위·핸디·참석 확인"인데 랭킹 표에 로그인 회원 줄 강조가 없어 20여 명 이름을 눈으로 찾아야 함. 나의 기록 통계 카드에도 그해 순위와 현재 당월 핸디가 없고, 모바일은 핸디 열이 숨어 해당 월을 눌러야 핸디 확인 가능 | clarify | 아니오 (useAuth 읽기만) |
| P2-2 | src/components/MemberScoreTrend.vue:91-111, 191-204 | 막대 누름 영역이 슬롯 폭 그대로. 5년 × 약 10라운드 = 약 50개면 viewBox 320 중 슬롯 약 5.3 단위, 375px 화면에서 실폭 약 5px. 44px 기준의 1/8 수준이라 중장년 사용자가 원하는 달을 고르기 어렵고 옆 막대가 잡힘 | adapt | 아니오 |
| P2-3 | src/pages/MyProfile.vue:502-505 | 상세 창 "참석" 항목이 attended 만 보고 "불참"을 씀. hasDetail 은 골프장이 잡힌 미래 달·핸디만 있는 달도 열리므로, 표에서는 "예정"·"-"인 달이 창에서는 "불참"으로 나옴. 직전 라운드 A3 수정(표 구분)이 창에는 미반영 | clarify | 아니오 |
| P2-4 | src/components/MemberScoreTrend.vue:185, 220, 221 | 눈금 7.5px, 연간 평균값·연도 8.5px. 375px 에서 viewBox 배율 약 1이라 실제 크기 그대로. 본문 14px 원칙 대비 절반 수준이고 평균값은 그래프의 핵심 숫자. 단, 이전 그래프에서 "글자 30% 축소"(f28af8b) 요청 이력 있어 의도 확인 필요 | typeset | 아니오 |
| P2-5 | src/pages/MyProfile.vue:320-363 | 범위가 다른 세 덩어리가 연속 배치. 통계 카드(선택 연도) → 최근 5년 그래프(연도 선택 무시) → 월별 표(선택 연도). 카드에 연도 표기가 없어 "참석 7회"가 어느 해인지 표 머리 배지까지 내려가야 확인 가능. 평균 스코어 카드도 없어 랭킹 기본 기준(평균 스코어)과 비교 불가 | clarify | 아니오 |
| P2-6 | src/components/MemberScoreTrend.vue:70, 164, 211, 219 | YEAR_COLORS 가 hex 직접 지정. DESIGN.md "토큰 단일 출처 Rule" 위반. 파랑 #257de0·주황 #f47230 이 Net 플러스 파랑·마이너스 주황과 같은 색상대라 같은 화면 표의 Net 의미색과 겹침. 연도마다 다른 색을 쓰는 것 자체는 사용자 결정(303c4b0)이므로 토큰화와 의미색 충돌 회피만 대상 | colorize | 예 (src/index.css 토큰 추가) |

### P3

| ID | 구분 | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|---|
| P3-1 | 잔존 | src/pages/YearlyRanking.vue:509-574 | 비활성 정렬 아이콘 opacity-30, 12px. 정렬 가능 여부가 잘 안 보임 | polish | 아니오 |
| P3-2 | 잔존 | src/pages/YearlyRanking.vue:495-576 | 정렬 버튼 마크업 4벌 복붙 | distill | 아니오 |
| P3-3 | 잔존 | src/pages/YearlyRanking.vue:412 vs 594 | 카드는 slice(0,4), 표 강조는 rank<=4. 공동 3·4위가 늘면 카드 밖 공동 순위자 발생 | harden | 아니오 |
| P3-4 | 잔존 | src/pages/YearlyRanking.vue:431, 438 | 모바일 카드 지표 라벨 12px(text-xs) | typeset | 아니오 |
| P3-5 | 잔존 | src/pages/YearlyRanking.vue:352-354 | 4위 🏅 grayscale 필터, 기기별 이모지 렌더 차이 | polish | 아니오 |
| P3-6 | 신규 | src/pages/YearlyRanking.vue:697-701 | 순위 부여 조건 문장이 표 아래 끝. 모바일에서 표 길이만큼 스크롤 후에야 기준 확인 | layout | 아니오 |
| P3-7 | 잔존 | src/pages/MyProfile.vue:465 | 평균 행 라벨 칸이 sticky 아님. 모바일 가로 스크롤 시 "평균" 라벨 사라짐 | adapt | 아니오 |
| P3-8 | 잔존 | src/pages/MyProfile.vue:512-520 | 상세 창 스코어·Net 값 없으면 빈 칸(랭킹 상세는 "-") | clarify | 아니오 |
| P3-9 | 신규 | YearlyRanking.vue:568, 672 / MyProfile.vue:399 / MemberScoreTrend.vue:139 | 같은 값에 "평균 스코어", "평균 스코어(오버파)", "스코어(오버파)", "파 기준 오버(T/T)" 네 표기. "T/T" 설명 없음 | clarify | 아니오 |
| P3-10 | 신규 | src/components/MemberScoreTrend.vue:191-202 | 막대 약 50개가 모두 tabindex=0. 키보드 사용자는 그래프 통과에 50회 Tab. 그룹 1개 정지 + 화살표 이동이 적합 | harden | 아니오 |
| P3-11 | 신규 | src/pages/MyProfile.vue:112-119 / src/components/MemberScoreTrend.vue:18-24 / src/data/history.ts:198-217 | 지난 해 선택 시 같은 회원 loadMemberScores 가 두 곳에서 동시 호출. 진행 중 요청 공유 없어 중복 조회, scoresError 도 전역 하나라 다른 화면 오류와 섞일 여지 | optimize | 예 (src/data/history.ts) |
| P3-12 | 신규 | src/components/PinChangeForm.vue:89, 95-97 / src/composables/useAuth.ts:97 | 네트워크 예외는 "저장 실패"만, 기타 사유는 서버 원문 노출. 다음 행동 안내 없음. 성공 안내도 5초 뒤 자동 소멸 | clarify | 예 (useAuth.ts 문구, 로그인 화면 공용) |

## 5. 잘된 점

- 순위 로직 : 기준 지표 → 보조 지표 순 비교, 값 없는 회원 후순위, 공동 순위 1·1·3 방식, 공동 표기 시각·낭독 모두 제공 (YearlyRanking.vue:167-209)
- 기준 미달 회원을 지우지 않고 구분선 아래에 남겨 순위 제외 사유를 표·상세 창·CSV 에서 일관 표시
- PIN 폼 : 필드별 검증, 오류 필드 포커스·aria-invalid·describedby 연결, 서버 판정 사유별 문구, 제출 중 버튼 잠금

## 6. 인지 부하

- 체크리스트 실패 2건 (보통) : 작업 기억(내 이름 위치 찾기), 시각 위계(나의 기록 범위 혼재)
- 선택지 4개 초과 지점 : 랭킹 표 정렬 열 4개(모바일 2개) 기준 이내

## 7. 페르소나 점검

- 중장년 회원 "김 회장" (PRODUCT.md Users) : 랭킹에서 본인 이름을 찾아 손가락으로 훑어야 함(P2-1). 그래프 막대를 눌러 지난달 기록을 보려다 옆 달이 잡힘(P2-2). 그래프 평균값 8.5px 판독 불가(P2-4)
- Casey (모바일 한 손) : 순위 기준 설명이 표 아래 끝(P3-6). 핸디 확인은 월 줄 누름 후 창에서만 가능
- Riley (경계 사례) : 2023년 랭킹 선택 시 참석 1회 회원까지 순위 부여, 기준핸디 전원 "-"(P1-1). 12월 달 상세에서 미래 일정이 "불참"(P2-3)

## 8. 35점 도달 조건 (현재 28 → +7)

| 휴리스틱 | 현재 → 목표 | 필요 조치 |
|---|---|---|
| 5 오류 예방 | 2 → 4 (+2) | P1-1 해소: 조회 창 밖 연도는 history.ts 전 기간 성적으로 참석 분모·기준핸디를 계산하거나, 최소한 분모 0일 때 순위 부여 차단 + 안내. 관련 단위 테스트(defaultRankingYear.test.ts 계열) 추가 |
| 6 기억보다 인식 | 2 → 4 (+2) | P2-1 내 줄 강조(행 틴트 + "나" 표시, 비색 단서 병행) 및 나의 기록 상단에 그해 순위·현재 당월 핸디 요약. P2-5 카드에 연도 표기 |
| 4 일관성 | 3 → 4 (+1) | P2-3 상세 창 참석 표기를 표와 같은 scoreEmptyLabel 기준으로, P2-6 연도 색 토큰화, P3-9 용어 하나로 통일 |
| 8 미적·최소 | 3 → 4 (+1) | P2-2 막대 누름 영역 확대(연도 단위 선택 후 월 선택, 또는 최소 폭 확보), P2-4 그래프 글자 12px 이상 |
| 1 상태 가시성 | 3 → 4 (+1) | P3-12 PIN 성공 안내 유지(자동 소멸 제거 또는 연장), 카드·그래프 범위 라벨로 "지금 무엇을 보는지" 명시 |

- 위 5개 휴리스틱 목표 달성 시 35/40. P1 0건, P2 잔여 0건이 전제

## 9. 권장 순서

1. P1-1 harden (공유 자원 src/data 선행, 메인 순차)
2. P2-1·P2-5 clarify (랭킹·프로필 페이지 한정)
3. P2-2·P2-4·P3-10 adapt/typeset (MemberScoreTrend 한정, P2-4 는 사용자 의도 확인 후)
4. P2-3·P3-8·P3-9 clarify
5. P2-6 colorize (index.css 공유, 월간 Net 색 영향 확인)
6. P3 나머지 polish
