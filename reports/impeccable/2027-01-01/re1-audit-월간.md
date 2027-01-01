# impeccable audit · 월간 기록 (재감사 1차)

- 일자: 2027-01-01
- 대상: `src/pages/Monthly.vue`, `src/components/MonthlyTable.vue`, `src/components/AttendancePanel.vue` (공용 `src/components/ui/*`는 참고)
- 방식: 코드 근거 판단. 로그인이 필요한 화면이라 렌더 실측(375px 캡처·대비 픽셀 측정)은 하지 않음. 대비는 `index.css` 토큰 값과 주석의 AA 근거로 판정
- 자동 검출기: `impeccable detect` 3개 파일 대상 결과 0건(`[]`)
- 이전 보고서는 참조하지 않음(독립 판단)
- 감점 제외(사용자 결정): 툴바 Select/Button xs 규격, 한도=빨강, 본문 14px·보조 13px, 유휴 자동 로그아웃, 연도별 색, 개조식 명사형 문구
- 사용자 질문 도구 없이 서브에이전트로 실행되어 인터뷰 단계는 브리프로 대체함

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | caption·행 머리글·aria-invalid·radiogroup 양호. 끊기는 aria-describedby, 동적 삽입 role=status 중복 |
| 2 | 성능 | 4 | 라우트 지연 로딩, 이미지·무거운 효과 없음, 인원 30명 규모에서 재계산 비용 무시 가능 |
| 3 | 테마·토큰 | 3 | 대상 3파일 모두 토큰 사용. 저장 완료 배너에 오류색 사용, DESIGN.md 열 색 규칙과 코드 불일치 |
| 4 | 반응형 | 3 | 375px 열 숨김·보조 줄·44px 입력 양호. 모바일 편집 모드에서 열 제목 고정 소실, 툴바 높이 혼재 |
| 5 | 구현 일관성 | 3 | 공용 Input/Select 대신 손으로 짠 입력 칸 5곳, 조 배지 마크업 3중 복제, 월 선택 "(예정)" 오표기 |
| **합계** | | **16/20** | **Good (약한 차원 보완 필요)** |

## 구현 일관성 판정

- 판정: 통과
- 근거: 의미색 전부 토큰(`text-net-plus`, `text-net-minus`, `text-warning`, `bg-group-first`), 시상 배지는 `RankBadge`·`rank.ts` 한 곳, 숫자 칸 `font-mono` 일관, 표는 `Table`·`TableCell row-header`·sr-only caption 공용 구조 사용
- 감점 요인: 편집용 입력 칸이 공용 `Input`/`Select`를 거치지 않아 포커스 오프셋·높이가 화면에서 따로 정해짐

## 요약

- 점수 16/20 (Good)
- 건수: P0 0 · P1 0 · P2 6 · P3 4
- 주요 문제
  1. 모바일 편집 모드에서 표가 자체 스크롤 상자가 되어 열 제목 sticky 소실
  2. "저장은 완료됨" 배너가 오류색(destructive)·role=alert
  3. 툴바 한 줄 안에서 입력 칸 sm:h-8(32px)과 xs 컨트롤 sm:h-7(28px) 혼재, 공용 컴포넌트 미사용
  4. 지난 달 중 기록 없는 달이 월 선택에 "(예정)"으로 표기
  5. DESIGN.md "열 색 약속"(기준핸디 주황·핸디 파랑)과 실제 무채색 구현 불일치

## 상세 목록

| 등급 | 파일:라인 | 문제 | 권장 조치 | 추천 명령 | 공유 자원 |
|------|-----------|------|-----------|-----------|-----------|
| P2 | src/components/MonthlyTable.vue:512, 870-874 · src/components/ui/Table.vue:46-48 | 모바일(<md) 편집 모드에서 `scroll=true` → 표 안쪽 `overflow-auto` 상자가 sticky 기준이 됨. 세로 스크롤은 main이 맡으므로 열 제목(스코어·Net·결과조·결과)이 화면 밖으로 사라짐. 30명 안팎 입력 중 칸 구분 상실. DESIGN.md "표 안 스크롤 금지(sticky 머리글이 깨짐)"와 충돌 | 편집 모드 가로 스크롤을 유지하되 열 제목을 표 밖 고정 줄로 복제하거나, 편집 칸 폭을 줄여 375px에 맞추고 page 스크롤 유지. 최소한 입력 칸 placeholder를 열 이름으로 | /impeccable adapt | 예(Table.vue) |
| P2 | src/pages/Monthly.vue:402-411 | 저장 성공 후 재조회 실패 배너가 `border-destructive bg-destructive/10 text-destructive` + `role="alert"`. 실제 상태는 "저장 완료, 표가 옛 값일 수 있음"이라 주의 수준. 오류색으로 저장 실패로 오인 가능 | `warning`·`warning-surface`·`warning-border` 토큰으로 교체, role=status. 가능하면 공용 `Alert`에 warning 변형 추가 | /impeccable harden | 부분(Alert.vue에 변형 추가 시) |
| P2 | src/components/MonthlyTable.vue:694-699, 711-719 | 모임 날짜·새 골프장명 입력이 `h-11 sm:h-8`. 같은 줄의 골프장 Select·저장·취소·월 선택은 xs(sm:h-7). sm 이상에서 32px·28px 높이 혼재. DESIGN.md "화면마다 h-7/h-8 덮어쓰지 않음" 위반 | 공용 `Input`에 `size="xs"` 추가 후 적용해 Select xs와 같은 높이·글자 규칙 사용 | /impeccable polish | 예(Input.vue) |
| P2 | src/components/MonthlyTable.vue:698, 718, 988, 1033, 1059, 1283 | 입력·선택 칸 6곳을 손으로 작성. 포커스 `ring-offset-1`(공용 Input·Button은 offset-2), 테두리·오류 표현을 화면마다 따로 정함. 공용 컴포넌트 규칙 변경 시 이 화면만 누락될 구조 | 표 안 점수 입력·조/시상 선택을 `Input`·`Select`의 표 전용 크기(`size="cell"` 등)로 흡수, 사유 textarea는 공용 Textarea 신설 | /impeccable polish | 예(Input.vue, Select.vue) |
| P2 | src/components/ui/Select.vue:89 · src/pages/Monthly.vue:31, 204 | 선택 불가 달에 일괄 " (예정)" 부착. 선택 불가 달에는 모임 없는 **지난** 달도 포함되어 "3월 (예정)"처럼 사실과 다른 표기 | 비활성 사유를 옵션별로 넘기도록 `SelectOption`에 `hint` 필드 추가. 지난 달은 "(기록 없음)", 먼 미래 달은 "(예정)" | /impeccable clarify | 예(Select.vue, 연간 랭킹 등 다른 화면 영향 확인 필요) |
| P2 | DESIGN.md "The 열 색 약속 Rule" · src/index.css:11-12 · src/components/MonthlyTable.vue:958-968 · src/components/AttendancePanel.vue:162 | 문서는 "기준핸디 주황, 당월·차월 핸디 파랑"이라 정하나 월간 표·참석 패널은 기준·당월·차월 핸디 모두 무채색(패널 주석도 "표와 같은 무채색"). 규칙 문서와 구현이 어긋나 다음 작업자가 색을 잘못 되살릴 위험 | 현재 무채색이 의도라면 DESIGN.md·index.css 인수인계 메모 갱신. 아니라면 토큰 추가 후 열에 적용 | /impeccable document | 예(DESIGN.md, index.css) |
| P3 | src/components/MonthlyTable.vue:830-837, 987, 819 | 저장 시도 후 `validationError`가 생기면 `#monthly-score-hint`가 `!validationError` 조건으로 사라짐. 오류 입력 칸의 `aria-describedby="monthly-score-hint"`가 없는 id를 가리킴. role=alert 문구가 보완하나 칸 포커스 시 설명이 빔 | 두 문구를 하나의 고정 id 요소로 합치거나 validationError p에도 같은 id 부여 | /impeccable harden | 아니오 |
| P3 | src/components/MonthlyTable.vue:812, 822-837, 1107-1118 | `role="status"` p를 v-if로 삽입(삽입과 동시 내용은 낭독기에서 누락되기 쉬움). 같은 내용이 하단 저장 줄 `aria-live="polite"`에서도 읽혀 중복 안내 가능 | 상단 p는 role 제거하고 시각 안내로만 두며 낭독 안내는 하단 polite 영역 하나로 일원화 | /impeccable harden | 아니오 |
| P3 | src/components/ui/RowDetailButton.vue:27 · src/components/MonthlyTable.vue:510, 928 | 상세 열기 버튼이 `sm:min-h-0`이나 활성 조건은 `compact`(md 미만). 640~767px 태블릿에서 글자 높이(약 20px) 터치 영역. 줄 간격 덕에 WCAG 2.5.8 간격 예외는 충족, 44px 원칙에는 미달 | `sm:min-h-0`을 `md:min-h-0`으로 맞춤 | /impeccable adapt | 예(RowDetailButton.vue) |
| P3 | src/components/MonthlyTable.vue:1046-1047, 1079-1080, 1170-1171 | 1등조/2등조 배지 마크업이 3곳에 복제. 색 변경 시 누락 위험 | `GroupBadge` 소컴포넌트로 추출(RankBadge와 같은 방식) | /impeccable polish | 신설 시 공유 |

## 반복 패턴

- 공용 컴포넌트 우회: 표 안·툴바 입력 칸이 `Input`/`Select`를 거치지 않고 클래스 문자열을 직접 보유. 높이·포커스 오프셋 드리프트의 공통 원인
- 상태 안내 중복: 같은 검증 메시지가 상단 문단·하단 저장 줄 두 곳에 있고 낭독 영역도 둘

## 잘된 점

- 표 접근성: sr-only caption(`MonthlyTable.vue:873`), 회원 칸 `row-header`(`:909`), 숨긴 열 값을 낭독용 문장으로 따로 제공(`:938-941`)
- 의미색과 부호 병행: Net `+`/`-` 부호와 굵기 차이(`:1004-1018`), 직접 지정 칸은 점선 테두리 + "직접 지정" 글자(`:1034`, `:1043`)
- 모바일 입력: 점수·조·시상 칸 모바일 44px·16px(iOS 확대 방지), 하단 고정 저장 줄 44px(`:1123`, `:1129`)
- 실수 방지: 저장 전 요약 확인, 미저장 입력 이탈 경고(달 이동·화면 이동·새로고침 모두, `Monthly.vue:95-148`), 범위 검증 후 첫 오류 칸 포커스(`:328-332`)
- 참석 패널: radiogroup + roving tabindex + 방향키(`AttendancePanel.vue:55-62`, `:115-128`), 선택 상태를 색·체크 아이콘·굵기로 병행 표시, 미응답 시 저장 잠금
- 성능: 라우트 지연 로딩(`router/index.ts:34`), 움직임은 `transition-colors`만, 감소 모션 전역 처리

## 18점 도달에 필요한 것

현재 16점. 3점 차원 두 개를 4점으로 올리면 18점.

1. 반응형 3→4
   - 모바일 편집 모드 열 제목 고정 복구(P2, Table.vue 포함)
   - 툴바 입력 칸 높이를 xs 규격으로 통일(P2)
   - RowDetailButton 태블릿 터치 영역 md 기준 정렬(P3)
2. 구현 일관성 3→4
   - 표 안·툴바 입력 칸 6곳을 공용 `Input`/`Select` 크기 변형으로 흡수(P2)
   - 월 선택 비활성 사유 표기 정정(P2)
   - 조 배지 추출(P3)
3. 대안 경로: 테마 3→4는 재조회 배너 warning 전환 + DESIGN.md 열 색 규칙 갱신 두 건으로 가능해 비용이 가장 낮음. 반응형 또는 구현 일관성 중 하나와 묶으면 18점

## 권장 명령 순서

1. [P2] `/impeccable adapt` — 모바일 편집 모드 열 제목 고정, 태블릿 상세 버튼 터치 영역
2. [P2] `/impeccable harden` — 재조회 배너 warning 전환, aria-describedby 끊김·중복 낭독 정리
3. [P2] `/impeccable clarify` — 월 선택 "(예정)" 오표기
4. [P2] `/impeccable document` — DESIGN.md 열 색 규칙을 현재 구현에 맞춰 갱신
5. [P2] `/impeccable polish` — 공용 Input/Select 크기 변형, 툴바 높이 통일, 조 배지 추출 (마지막 점검 겸)

렌더 실측 없이 코드로 판정함. 수정 후 로그인 세션으로 375px·768px 캡처 확인 권장.
