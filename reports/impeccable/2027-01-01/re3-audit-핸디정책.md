# impeccable audit : 핸디 정책 (재감사 3회차)

- 일자 : 2027-01-01
- 감사자 : 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용(소스 수정 없음)
- 대상 : `src/pages/HandicapPolicy.vue`, `src/components/HandicapResultsTable.vue`, `src/components/PolicySection.vue`, `src/components/handicap/HandicapDetailStep.vue`, `src/components/handicap/policy.css`
- 방식
  - 코드 정독(작업 트리 기준, 미커밋 변경 포함)
  - `impeccable detect` 실행(.vue·.css 정규식 규칙)
  - 관련 테스트 4개 파일 98건 통과 확인(`HandicapAdminStates.static`, `handicapPolicy`, `handicapHumanity`, `handicapPrintDetail`)
  - 대비는 2회차 계산표(oklch → sRGB) 재사용. 이번 회차에 색 토큰 변경 없음(index.css:100-110 동일)
- 렌더 실측 : 개발 서버·로그인 데이터 없어 하지 않음. 폭·높이 판단은 코드 기반 추정
- 제외(고정 사용자 결정) : 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 유휴 로그아웃, 연도별 색, 개조식 문구, "27년 기준핸디"·2027 표기, 분모 0 연도 순위 차단, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 스크롤 상자, 산식의 "26년 기준핸디" 약식 표기

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 4 | 인간미 칸 버튼 이름이 보이는 값으로 시작(2.5.3 해소). 정렬 `aria-sort`+아이콘, 상시 polite 상태 문구, 칸별 `aria-invalid`·`aria-describedby`, 토글 이름 글자 기반 |
| 2 | 성능 | 4 | 라우트 지연 로딩, 두 조회 병렬(HandicapResultsTable.vue:102-105), 무거운 효과 없음. 접힌 참고 표 선조회 1건만 남음 |
| 3 | 테마·토큰 | 4 | 색·반경 전부 토큰. 하드코딩은 인쇄 `#fff`(HandicapPolicy.vue:1135) 하나. DESIGN.md frontmatter 누락(문서 쪽 불일치)만 남음 |
| 4 | 반응형 | 3 | 375px 4열·44px 모두 충족, 정렬 버튼은 전 구간 44px로 상향. 단 640px 이상(가로 모드 휴대폰·태블릿 터치 포함)에서 성명 버튼 약 21px, 인간미 칸 32px |
| 5 | 구현 무결성 | 4 | 감지기 안티패턴 0건. 층(`@layer components`)·scoped 구조 유지, 죽은 클래스 `pw-cap` 제거 |
| **합계** | | **19/20** | **Excellent (소소한 손질만 남음)** |

## 구현 무결성 판정

- 판정 : 통과
- 근거
  - 전 규칙 `@layer components` 안 : policy.css:4·85, HandicapPolicy.vue:832, HandicapResultsTable.vue:870, HandicapDetailStep.vue:57
  - 화면·표·상세 줄 규칙 scoped. 전역은 `policy-*` 접두어 규칙뿐이고 이유 명시(PolicySection.vue:18)
  - `pw-cap` 검색 결과 0건(src 전체)
- 감지기 : 안티패턴 0건. 권고 6건
  - 999px 반경 3건 : 번호 원·목차 번호(의도된 원형)
  - 0.625rem : 인쇄 전용 상세 표(HandicapResultsTable.vue:1279)
  - 0.9375rem : 상세 창 번호 글리프(HandicapDetailStep.vue:87)
  - 1rem : 섹션 토글 제목(policy.css:105)
  - 모두 의도 또는 허용 범위

## 이전 회차 "18점 도달에 필요한 것" 판정

- 2회차 목록 본문은 "해당 없음(19점)". 실제 잔여 과제인 "20점까지 남은 것"·P2·P3 목록을 고정 채점 기준으로 사용

| # | 이전 요구 항목 | 판정 | 현재 근거(파일:라인) |
|---|---|---|---|
| 1 | [P2] 관리자 인간미 칸 버튼 이름에 값 포함(2.5.3) | 해결 | HandicapResultsTable.vue:639-645. `aria-label` 제거, 보이는 값(`+2`·`—`) 뒤에 sr-only " {이름} 인간미, 눌러 입력". 계산된 이름 "+2 홍길동 인간미, 눌러 입력" |
| 2 | [P3] 640~1023px 정렬 버튼 44px | 해결 | HandicapResultsTable.vue:1031-1036 `.pp-sort { min-height: 2.75rem }` 전 구간 적용 |
| 3 | [P3] Course Rating 표 조회를 펼칠 때로 지연 | 미해결 | HandicapPolicy.vue:12 `onMounted` 에서 `loadCourseRatings()` 즉시 호출. 표는 접힌 `<details>`(679) 안 |
| 4 | [P3] DESIGN.md frontmatter 에 humanity·warning 계열 추가 | 미해결 | DESIGN.md:4-24 `colors` 에 `humanity`·`warning`·`warning-surface`·`warning-border` 없음. 산문(108-109)과 index.css:100-103 에만 존재 |
| 5 | [P3] 정의 없는 `pw-cap` 클래스 정리 | 해결 | src 전체 검색 0건. 캡션은 `pw-only`(HandicapPolicy.vue:916-921)로 통일 |

- 요약 : 5건 중 해결 3, 미해결 2(둘 다 P3)

## 대비 확인 (이번 회차 변경 없음, 주요 조합)

| 전경 \ 바탕 | background | card | muted | row-self |
|---|---|---|---|---|
| input(비텍스트) | 3.25 | 3.16 | 2.89 | 3.08 |
| primary | 5.03 | 4.89 | 4.48 | 4.78 |
| humanity | 5.89 | 5.73 | 5.25 | 5.59 |
| muted-foreground | 6.32 | 6.14 | 5.63 | 6.00 |

- primary 글자를 muted 위에 그리는 곳 여전히 없음. 상세 창 강조 줄(`.hds-strong`, muted)에는 번호 버튼 없음(HandicapResultsTable.vue:808)

## 요약

- 점수 : **19/20 (Excellent)**
- 건수 : P0 0 · P1 0 · P2 0 · P3 4
- 주요 이슈
  1. 640px 이상 터치 폭에서 성명 버튼·인간미 칸 44px 미달(반응형 감점 사유)
  2. 접힌 Course Rating 표 선조회
  3. DESIGN.md frontmatter 토큰 누락
  4. 상세 창 번호 hover 에 본인 행 토큰 재사용

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P3 | HandicapResultsTable.vue:1052-1056, 1065-1071, 1172-1176, 633 | 44px 보정이 639px 이하에만 걸림. 640px 이상에서 성명 버튼(`.pp-expand`)은 글자 높이 약 21px, 관리자 인간미 칸 버튼 32px, 입력 칸 `sm:h-8` 32px. 가로 모드 휴대폰(667~932px)·태블릿은 이 구간이라 중장년 회원의 핵심 동작(성명 → 산정 근거) 누르기 어려움. 행 간격으로 WCAG 2.5.8(24px)은 통과 | /impeccable adapt (예 : `@media (pointer: coarse)` 에서 `.pp-expand`·`.pp-hum-cell` 최소 높이 2.75rem, 또는 `::after` 로 눌리는 범위만 확장) | 아니오 |
| P3 | HandicapPolicy.vue:10-12, 260-277, 679-689 | 7번 섹션 접힌 `<details>` 안 참고 표(Course Rating)를 화면 진입 즉시 조회. 대부분 열지 않는 표에 요청 1건. `toggle` 첫 열림 때 조회로 미루면 충분 | /impeccable optimize | 아니오 |
| P3 | DESIGN.md:4-24 ↔ index.css:100-103 | `humanity`·`warning`·`warning-surface`·`warning-border` 가 frontmatter `colors` 에 없음. 도구·감지기는 frontmatter 기준으로 읽어 산문(108-109)과 불일치 | /impeccable document | **예** (DESIGN.md) |
| P3 | HandicapDetailStep.vue:101-104 | 번호 버튼 hover 바탕에 `--row-self`(본인 행 의미 토큰) 사용. 값은 맞지만 의미 토큰을 장식 용도로 빌려 토큰 변경 시 함께 흔들림. `bg-primary/10` 계열이나 `--accent` 가 용도에 맞음 | /impeccable polish | 아니오 |

## 잘된 점

- 2.5.3 해소 방식 : `aria-label` 을 덮어쓰지 않고 보이는 값 + sr-only 보충. PolicySection 토글(PolicySection.vue:27-29, 69)과 같은 원칙으로 통일
- 정렬 머리글 : 전 구간 44px, 아이콘 `aria-hidden`, 상태는 `aria-sort` 가 담당(HandicapResultsTable.vue:582-598)
- 편집 흐름 : 칸 떠날 때·저장 시도 때만 오류 표시, 첫 오류 칸 포커스, 저장 확인 창에 27년 기준 변화 미리보기, 변경 버리기 확인, `beforeunload`·라우트 이탈 가드(513-528)
- 저장 실패 : 토스트와 별도로 저장 줄에 실패 사유·"다시 저장" 유지(705-707, 714)
- 상세 창 ↔ 본문 왕복 : 창 닫고 다음 틱 이동, "읽던 곳으로"가 같은 단계 위치로 창 재개(223-242, HandicapPolicy.vue:326-337). 저장 줄이 있을 때 복귀 버튼 위치를 올려 가림 방지(HandicapPolicy.vue:847-854)
- 모바일 : 결과 표 4·6·9열 단계, 숨은 증감은 캡션 합침, 시상 예시·코스 난이도·WHS 표 열 숨김+캡션으로 375px 맞춤
- 인쇄 : `beforeprint` 에서 details 실제 펼침, 모달 상세를 인쇄 전용 표로 대체

## 18점 도달에 필요한 것

- 해당 없음. 현재 19점으로 기준(18점) 충족
- 20점까지 남은 것 : 위 첫 P3(640px 이상 터치 폭의 성명 버튼·인간미 칸 44px) 해소 시 반응형 4점

## 권장 순서

1. [P3] `/impeccable adapt` : 640px 이상 coarse 포인터에서 성명 버튼·인간미 칸 44px
2. [P3] `/impeccable optimize` : Course Rating 조회를 details 첫 열림으로 지연
3. [P3] `/impeccable document` : DESIGN.md frontmatter 에 humanity·warning 계열 추가
4. `/impeccable polish` : 번호 hover 토큰 정리 및 마무리 점검
