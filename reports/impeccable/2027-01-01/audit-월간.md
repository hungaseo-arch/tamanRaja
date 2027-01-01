# 감사(audit) : 월간 기록 (2027-01-01)
- 대상 : src/pages/Monthly.vue, src/components/MonthlyTable.vue, src/components/AttendancePanel.vue (ui/Select.vue·data/index.ts 는 참고만)
- 방식 : 소스 판독 + detector(.vue 정규식 모드, 지적 0건, 요소 규칙 미실행이라 과소 집계). 375px·320px 렌더 실측 없음. 코드 수정 없음
- 제외(사용자 결정) : Button/Select xs 32px·13px, 한도 빨강, 본문 14px, 모바일 Input·Select 16px, 1280px 한 줄 유지에 따른 CSV·핸디 규칙 아이콘화와 잠금 해제 "수정" 표기(작업지시서 TR-MONTHLY-20261121-01), 핸디 안내 12px 축소(커밋 25d2768)
- 이전 : audit3-월간.md (15/20, P1 2 / P2 6 / P3 5)

## 점수 (0-20)
| # | 차원 | 점수 | 핵심 |
|---|---|---|---|
| 1 | 접근성 | 3 | span 에 붙은 aria-label, 저장 줄 role 동적 부여 (P3) |
| 2 | 성능 | 4 | 문제 없음. 행 40 내외, 입력마다 재계산 가벼움 |
| 3 | 테마 | 3 | text-white 3곳, 임의 그림자 1곳, 참석 창 당월 핸디 초록 (P3) |
| 4 | 반응형 | 4 | 이전 P1 2건 해소(16px, inputmode text). 남은 것은 높이 혼재 P3 |
| 5 | 구현 일관성 | 3 | 1월 참석 창의 기준핸디가 지난해 값 (P2), 낡은 주석 |
| **합계** | | **17/20** | **Good** (이전 15 → 17) |

## 건수
- P0 0 / P1 0 / P2 1 / P3 7

## 구현 일관성 판정
통과. 토큰·RankBadge·Table 계열·RowDetailDialog 사용, Net 부호 병행, 참석 상태 글자 표기로 의미색 일관. 감점 요인은 참석 창의 연도 경계 계산(P2-1) 하나와 편집 칸 원시 요소의 잔여 차이(P3).

## 이전 항목 처리 현황 (반복 안 함)
| 이전 | 내용 | 상태 |
|---|---|---|
| P1-1 | 편집 입력 모바일 14px | 해소 (text-base sm:text-sm, MonthlyTable.vue:676, 696, 954, 997, 1021, 1235) |
| P1-2 | 스코어 자판 마이너스 없음 | 해소 (inputmode text, :946) |
| P2-1 | 저장 실패 상태 잔존 | 해소 (clearSaveError, Monthly.vue:269-277, MonthlyTable.vue:176, 437) |
| P2-2 | 재조회 실패 묻힘 | 해소 (reloadFailed 안내·재시도, Monthly.vue:347-356) |
| P2-3·P2-4 | 아이콘만·잠금 해제 "수정" | 사용자 결정(1280px 한 줄)으로 제외 |
| P2-5 | 보조 줄 12px | 해소 (text-sm, :901) |
| P2-6 | 수동 지정 오탐 | 일부 해소 (공백 차이 무시 :262, 저장 확인에 직접 지정 명단 :375-378). 잔여는 P3-6 |

## P2

### P2-1 1월 참석 창의 "기준핸디"가 지난해 값
- 위치 : src/components/AttendancePanel.vue:65-76, 132-133
- 문제 : 패널은 직전 달(prevYM)로 resolveHandicap 을 부른다. 대상 달이 1월이면 직전 달은 지난해 12월이라 std_hc 가 지난해 기준핸디로 나온다. 당월 핸디는 1월 행 app_hc 를 우선하므로(data/index.ts:349-353) 새해 값이 될 수 있어, 한 상자에 서로 다른 해의 기준핸디·당월 핸디가 나란히 놓임. 오늘(2027-01-01)부터 1월 모임 전까지 참석 확인 대상이 2027-01 이라 지금 바로 노출되는 경로
- 영향 : 기준핸디가 새로 정해지는 달에 회원이 옛 기준핸디를 보고 자기 핸디를 오해함. 제품 원칙 5(산정 근거를 앱이 설명)와 충돌
- 추천 : /impeccable harden (대상 달 행이 있으면 resolveHandicap(member, yearMonth) 의 std_hc·app_hc 사용, 없을 때만 직전 달로 대체. 1월은 "2027 기준핸디"처럼 연도 표기 검토). 운영 데이터로 2027-01 행 존재 여부 확인 필요
- 공유 자원 : 아님 (resolveHandicap 은 읽기만, 변경 불필요)

## P3

### P3-1 보조 줄 aria-label 이 role 없는 span 에 붙음, 참석 창 "선택됨" 중복 낭독
- 위치 : MonthlyTable.vue:904-907 / AttendancePanel.vue:124
- 문제 : 일반 span 의 aria-label 은 낭독기가 무시하기 쉬워 "당월 12 · 차월 -" 원문이 그대로 읽힘(이전 P3-1 잔존). 참석 라디오는 aria-checked 가 이미 선택 상태를 알리는데 sr-only "선택됨"을 또 읽음
- 추천 : /impeccable polish (보이는 글자를 "당월 핸디"로 풀거나 sr-only 문구로 대체, "선택됨" 제거)
- 공유 자원 : 아님

### P3-2 저장 줄 오류 문구에 role="alert" 를 동시에 동적 부여
- 위치 : MonthlyTable.vue:1061-1065
- 문제 : 문구와 role 이 같은 순간에 바뀌어 일부 낭독기가 저장 실패를 놓침(이전 P3-3 잔존)
- 추천 : /impeccable harden (항상 aria-live="polite" 영역으로 두고 실패 때만 assertive 문구를 별도 노드로 삽입)
- 공유 자원 : 아님

### P3-3 하드코딩 전경색·새 그림자 값·참석 창 당월 핸디 초록
- 위치 : MonthlyTable.vue:1008, 1039, 1122 (`text-white`), :1059 (`shadow-[0_-2px_8px_oklch(0_0_0/0.08)]`) / AttendancePanel.vue:137 (`text-primary`)
- 문제 : 1등조 배지 전경이 토큰 밖 값. 저장 줄은 DESIGN "Flat-By-Default: 새 그림자 값을 추가하지 않음"과 어긋남. 참석 창의 당월 핸디 숫자가 초록(primary)이라 바로 위 "참석" 선택 상태와 같은 색이 되고, 열 색 약속(당월·차월 핸디 = 파랑, 월간 표는 무채색)과도 다름
- 추천 : /impeccable colorize (group-first 전경 토큰 추가, 저장 줄은 border-t·면 색으로 구분, 당월 핸디는 표와 같은 무채색 또는 약속된 색)
- 공유 자원 : 예 — 전경 토큰 추가 시 src/index.css (기존 의미색 값 변경 금지)

### P3-4 편집 칸 원시 요소의 규격 차이
- 위치 : MonthlyTable.vue:954, 997, 1021 (`rounded` 4px) vs :676, 696 (`rounded-md`) / :681-697 (골프장 Select xs 모바일 h-8 옆에 새 골프장명 입력 h-11)
- 문제 : 같은 화면 입력 모서리가 4px·6px 로 갈림(DESIGN 입력 6px). 모바일 "신규 추가" 선택 시 한 줄에 32px 셀렉트와 44px 입력이 붙어 높이가 어긋남. 표 안 select 는 꺾임쇠 구조를 Select.vue 와 따로 복제
- 추천 : /impeccable polish (rounded-md 통일, 새 골프장명 입력을 모바일에서 자기 줄로 또는 h-8 정렬). 표 안 compact 변형을 Select.vue 에 두는 안은 /impeccable extract 후보
- 공유 자원 : 표 안 compact 변형을 만들면 src/components/ui/Select.vue 변경. 현재 지적 범위만 고치면 아님

### P3-5 낡은 주석·들여쓰기
- 위치 : MonthlyTable.vue:631-636 (표제 줄 주석 두 개 중복), :760-762 ("좁은 화면에서는 글자가 숨겨져 아이콘만" — 지금은 모든 폭 아이콘), :772, 784 (`</Button>` 들여쓰기) / Monthly.vue:347-381 (들여쓰기 한 단계 깊음)
- 추천 : /impeccable polish
- 공유 자원 : 아님

### P3-6 규칙 개정 전 저장분의 수동 지정 승격 (잔여)
- 위치 : MonthlyTable.vue:257-272
- 문제 : 공백 차이는 걸러지지만, 규칙 개정 전에 저장한 조·시상은 여전히 "직접 지정"으로 올라감. 저장 확인 창에 명단이 나오므로(:375-378) 손실 위험은 낮음
- 추천 : /impeccable clarify (편집 진입 때 "저장값 N건을 직접 지정으로 유지" 한 줄 안내)
- 공유 자원 : computeResults(`@/lib/rank`) 사용처, 변경 불필요

### P3-7 미응답·불참 행에도 "차월 -" 반복, 상세 창 연간 순위 font-mono 누락
- 위치 : MonthlyTable.vue:907 (이전 P3-2 잔존), :1136
- 문제 : 375px 보조 줄에 값 없는 "차월 -" 가 전 행 반복돼 소음. 연간 순위 숫자만 고정폭 규칙 밖
- 추천 : /impeccable distill (값 없으면 차월 생략), /impeccable typeset (font-mono)
- 공유 자원 : 아님

## 패턴·체계 이슈
- 연도 경계(12월→1월) 계산이 화면마다 따로 있음. 참석 창은 직전 달 기준이라 새해 기준핸디 전환을 놓침(P2-1). 랭킹·프로필·정책 화면의 1월 표기도 같은 관점으로 점검 권장
- 편집 칸은 공유 Input/Select 를 거치지 않는 구조가 그대로라, 규격 결정(모서리·높이)이 바뀔 때마다 이 파일을 따로 고쳐야 함(P3-4)

## 잘 된 점
- 저장 전 요약 확인, 입력 폐기 확인, 달 이동 보호, beforeunload 경고, 주소·선택 달 동기화 (Monthly.vue:42-110)
- 저장 실패 상태 초기화와 재조회 실패 안내·재시도까지 닫힘 (이전 P2 2건)
- 참석 라디오 roving tabindex, 미응답 저장 차단, 저장 중 이중 전송 차단 (AttendancePanel.vue:41-84)
- 점수 범위 검증과 aria-invalid·aria-describedby 연결, 당월 핸디 없는 회원 안내를 저장 버튼에 연결 (:705-706, :951-953)
- 표 caption, 행 머리글(row-header), sticky 회원 열 틴트 재현, Net 부호 병행

## 미검증
- 375px·320px 렌더(보조 줄 줄바꿈, 편집 모드 가로 스크롤과 하단 저장 줄), iOS 실기기 자판, net-minus·warning 대비 실측, 운영 DB 2027-01 핸디 행 존재 여부

## 18점 도달 조건
현재 17점. 아래 중 한 묶음을 처리하면 해당 차원이 4가 되어 18점 이상.
1. 테마 3→4 (가장 작은 작업) : P3-3 세 곳 정리. text-white 를 group-first 전경 토큰으로(index.css 토큰 1개 추가), 저장 줄 임의 그림자 제거, 참석 창 당월 핸디 색을 표와 맞춤. 단일 라이트 테마는 DESIGN 결정이라 다크 모드 부재는 감점하지 않음
2. 구현 일관성 3→4 : P2-1(1월 기준핸디 연도) 해소 + P3-5 주석·들여쓰기 정리
3. 접근성 3→4 : P3-1·P3-2 해소 + net-minus·warning 글자 대비를 실측해 4.5:1 이상 확인
- 1과 2를 함께 하면 19점. 세 묶음 모두면 20점 가능(렌더 실측으로 반응형 4 재확인 전제)

## 권장 순서
1. [P2] /impeccable harden : 참석 창 1월 기준핸디 (P2-1), 저장 줄 live region (P3-2)
2. [P3] /impeccable colorize : 전경 토큰·그림자·당월 핸디 색 (P3-3)
3. [P3] /impeccable clarify, /impeccable distill : 수동 지정 안내 (P3-6), 차월 - 생략 (P3-7)
4. 마지막 /impeccable polish : aria-label·선택됨 (P3-1), 모서리·높이 (P3-4), 주석 (P3-5)
