# impeccable audit : 핸디 정책 (재감사 2회차)

- 일자 : 2027-01-01
- 감사자 : 이번 수정에 참여하지 않은 독립 감사자. 읽기 전용(소스 수정 없음)
- 대상 : `src/pages/HandicapPolicy.vue`, `src/components/HandicapResultsTable.vue`, `src/components/PolicySection.vue`, `src/components/handicap/HandicapDetailStep.vue`, `src/components/handicap/policy.css`
- 방식
  - 코드 정독(작업 트리 기준, 미커밋 변경 포함)
  - 빌드 산출물 확인 : `vite build --outDir <scratchpad>` 로 작업 트리를 따로 빌드. `dist/`는 건드리지 않음
  - oklch 토큰 → sRGB → WCAG 대비 직접 계산
  - `impeccable detect` 실행
  - 관련 테스트 4개 파일 91건 통과 확인(`HandicapAdminStates.static`, `handicapPolicy`, `handicapHumanity`, `handicapPrintDetail`)
- 렌더 실측 : 개발 서버와 로그인 데이터가 없어 하지 않음. 폭 판단은 코드 기반 추정
- 제외(고정 사용자 결정) : 본문 14px·최소 13px, 툴바 xs 32px/28px, 한도=빨강, 유휴 로그아웃, 연도별 색, 개조식 문구, "27년 기준핸디"·2027 표기, 인간미 −5~+5 숫자 입력, 월간 모바일 편집 표 스크롤 상자

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | 정렬 아이콘·3:1 테두리·polite 상태 문구 모두 반영. 관리자 인간미 칸 버튼의 `aria-label`이 보이는 값(+2 등)을 덮어 값이 낭독되지 않음(WCAG 2.5.3) |
| 2 | 성능 | 4 | 라우트 지연 로딩, 두 조회 병렬, 애니메이션 부담 없음. 접힌 참고 표를 미리 조회하는 정도만 남음 |
| 3 | 테마·토큰 | 4 | 색·반경 모두 토큰(`var(--radius)` 계산식). `--input` 3.16:1로 상향. DESIGN.md 산문에 humanity·warning·row-self·input 반영. frontmatter 누락만 남음 |
| 4 | 반응형 | 4 | 시상 예시 표 375px 4열 전환, 결과 표 4·6·9열 단계, 모바일 터치 44px. 640~1023px 정렬 버튼 40px 정도가 남음 |
| 5 | 구현 무결성 | 4 | 전 규칙 `@layer components` 이동, 화면·결과 표 scoped 처리, 회전 전환 `transition: rotate`. 감지기 안티패턴 0건. 정의 없는 `pw-cap` 클래스 하나 |
| **합계** | | **19/20** | **Excellent (소소한 손질만 남음)** |

## 구현 무결성 판정

- 판정 : 통과
- 근거
  - 층 순서 확인 : 빌드 `index-*.css`의 층 선언 순서가 properties → theme → base → components → utilities. 화면 CSS(`HandicapPolicy-*.css`)의 `@layer components` 블록 6개가 이 순서에 합류해 `mt-2`·`m-0`·`mt-3` 유틸이 다시 이김
  - scoped 확인 : 빌드 산출물에 `.pw-hide[data-v-fe21da64]`, `.pp-hum input.pp-up[data-v-24d1eef4]` 처럼 범위 속성이 붙음. 결과 표의 `.policy-table-wrap`은 화면 전용 `overflow-x:auto`(scoped)를 받지 않아 sticky 머리글 유지
  - 전역으로 남는 것은 `policy.css`의 `policy-*` 접두어 규칙뿐. `PolicySection.vue:18`에 SSR 문자열 테스트 때문이라는 이유 명시
- 감지기 : 안티패턴 0건. 권고 14건은 13px(사용자 결정), 인쇄 전용 10px, 섹션 제목 16px, 상세 창 번호 15px, 번호 원 999px 반경. 모두 허용 범위 또는 의도

## 이전 회차 "18점 도달에 필요한 것" 판정

| # | 이전 요구 항목 | 판정 | 현재 근거(파일:라인) |
|---|---|---|---|
| 1-a | 결과 표 정렬 아이콘(YearlyRanking 패턴) | 해결 | HandicapResultsTable.vue:15(`ArrowDown/ArrowUp/ChevronsUpDown` 가져옴), 195-198(`sortIcon`), 540-545(머리글 버튼 안 아이콘, `aria-hidden`), 978-986(비활성 회색·활성 `--primary-strong`) |
| 1-b | 인간미 칸·입력 칸 경계 3:1 이상 | 해결 | index.css:79 `--input: oklch(0.64 0.02 145)` → card 3.16 · background 3.25 · row-self 3.08. HandicapResultsTable.vue:1007 점선을 `--input`으로, Input.vue:78 `border-input`. 단 muted 바탕 위는 2.89(대상 영역에 입력 칸이 muted 위에 놓이는 곳 없음) |
| 1-c | 오류 문구 `role="alert"` → status 계열 | 해결 | HandicapResultsTable.vue:641-654 상시 존재하는 `aria-live="polite"` 문구. 오류 표시는 칸을 떠날 때·저장 시도 때만(327-337). 칸별 `aria-invalid`·`aria-describedby` 유지(583-584) |
| 2-a | 화면 `<style>` 층 처리로 간격 유틸 12곳 복구 | 해결 | policy.css:4·85 `@layer components`, HandicapPolicy.vue:816-820, HandicapResultsTable.vue:809-813. 빌드 층 순서 위 판정 참조 |
| 2-b | 컴포넌트 스타일을 각 컴포넌트로 옮기고 scoped | 해결 | 결과 표 규칙은 HandicapResultsTable.vue:809 scoped, 화면 규칙은 HandicapPolicy.vue:816 scoped, 상세 줄은 HandicapDetailStep.vue:37 scoped. 공유 표·배지·섹션은 policy.css(접두어 전역, 이유 명시). `.pw-*`·`.pp-up` 같은 짧은 전역 클래스는 더 이상 전역 아님 |
| 2-c | 화살표 전환 `transition: rotate` | 해결 | policy.css:124-129 |
| 3-a | 시상 예시 표 375px 4열 | 해결 | HandicapPolicy.vue:438-470. 계수는 시상 아래 캡션(455), 구간·가중 한 칸(446·460), 합계 colspan 5/3 분리(466-467). 필요폭 약 270px, 가용폭 약 285px(추정) |
| 3-b | 640px 이상 정렬 버튼 최소 높이 | 부분 | HandicapResultsTable.vue:967-971 전 구간 `min-height: 2.5rem`(40px), 639px 이하만 44px(1107-1111). 640~1023px 태블릿 터치에서 44px 미달 |

- 이전 P3 목록 추가 판정
  - 지역 별칭 `--pp-blue`·`--pp-grey`, 반경 직접 값 : 해결(별칭 없음, 반경 모두 `calc(var(--radius) …)`)
  - 참고 표 빈 상태 문구 : 해결(HandicapPolicy.vue:677). 진입 즉시 조회 : 미해결(HandicapPolicy.vue:12)
  - DESIGN.md 토큰 목록 : 부분(산문 DESIGN.md:102-105 반영, frontmatter `colors`에는 `row-self`·`input`만 있고 `humanity`·`warning` 없음)

## 대비 계산 (변경·신규 조합)

| 전경 \ 바탕 | background | card | muted | row-self |
|---|---|---|---|---|
| input(비텍스트) | 3.25 | 3.16 | 2.89 | 3.08 |
| primary | 5.03 | 4.89 | 4.48 | 4.78 |
| humanity | 5.89 | 5.73 | 5.25 | 5.59 |
| muted-foreground | 6.32 | 6.14 | 5.63 | 6.00 |

- primary·warning 글자를 muted 위에 그리는 곳은 여전히 없음(상세 창 번호 `.hds-no`는 card 위, 강조 줄 `.hds-strong`에는 번호 없음)

## 요약

- 점수 : **19/20 (Excellent)**
- 건수 : P0 0 · P1 0 · P2 1 · P3 4
- 주요 이슈
  1. 관리자 인간미 칸 버튼 이름이 값을 덮음(2.5.3, 값 미낭독)
  2. 640~1023px 정렬 버튼 40px
  3. 접힌 참고 표 선조회, DESIGN.md frontmatter 토큰 누락, 정의 없는 클래스

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P2 | HandicapResultsTable.vue:587-593 | 관리자 보기의 인간미 칸 버튼에 `aria-label="{이름} 인간미 입력"`. 보이는 글자(+2·−4·—)가 이름에서 빠져 화면 낭독 사용자는 표를 훑을 때 인간미 값을 들을 수 없음. 음성 입력으로 "+2" 를 말해도 대상이 안 잡힘(WCAG 2.5.3 Label in Name). 회원 보기(594)는 값이 그대로 읽혀 문제없음 | /impeccable harden (예 : 보이는 값은 그대로 두고 sr-only 로 "{이름} 인간미, 눌러 입력" 을 덧붙이거나 `aria-label`에 값 포함) | 아니오 |
| P3 | HandicapResultsTable.vue:967-971, 1107-1111 | 정렬 버튼 최소 높이가 640px 이상에서 40px. 640~1023px 구간은 태블릿 터치 폭인데 PRODUCT.md 원칙(44px)보다 4px 작음. 24px(2.5.8)는 충족 | /impeccable adapt | 아니오 |
| P3 | HandicapPolicy.vue:10-12, 667-710 | 7번 섹션 안 접힌 `<details>` 참고 표(Course Rating)를 화면 진입 즉시 조회. 대부분 사용자가 열지 않는 표에 요청 1건. `toggle` 시 첫 조회로 미루면 충분 | /impeccable optimize | 아니오 |
| P3 | DESIGN.md:4-68(frontmatter `colors`) ↔ index.css:100-103 | `humanity`·`warning`(및 `warning-surface`·`warning-border`)이 산문(102-105행)에는 있으나 frontmatter 토큰 목록에 없음. 감지기·도구가 frontmatter 를 기준으로 읽으므로 두 곳 불일치 | /impeccable document | **예** (DESIGN.md) |
| P3 | HandicapPolicy.vue:455, 650, 696, 734, 738, 750, 754 | `pw-cap` 클래스가 7곳에 붙어 있으나 어디에도 정의 없음(scoped·policy.css·index.css 검색 결과 0). 동작 영향 없는 죽은 이름. 지우거나 `.pw-only`와 합칠 것 | /impeccable polish | 아니오 |

## 잘된 점

- 층·범위 정리 : 한 번의 구조 변경으로 죽은 간격 12곳, 전역 누수, 회전 전환 세 문제를 함께 해소. 파일 머리 주석(policy.css:1-3, HandicapPolicy.vue:816-819)이 규칙 위치를 설명
- 정렬 표시 : 연간 랭킹과 같은 아이콘, 활성 열만 `--primary-strong`, 아이콘은 `aria-hidden`이고 상태는 `aria-sort`가 담당
- 입력 경계 : 토큰 한 곳(`--input`)을 올려 앱 전체 입력 칸이 함께 3:1 통과. DESIGN.md 입력 절(166행)도 3:1로 갱신
- 오류 흐름 : 입력 도중 경고하지 않고 칸을 떠날 때·저장 시도 때만 표시, 오류 행 성명 빨강, 첫 오류 칸 포커스, Enter 저장 경로도 같은 검증
- 상세 창 : 단계 번호가 버튼(28px 원, `::after`로 44px), sr-only "산식 N단계 설명으로 이동", 창을 닫고 다음 틱에 이동·복귀 지점 기억
- 모바일 : 결과 표 4열 고정 폭 배분(80/56/64px + 나머지), 숨은 증감을 캡션으로 합침, 시상 예시·코스 난이도·WHS 표 모두 열 숨김+캡션 방식으로 375px 안에 맞춤
- 인쇄 : 닫힌 details 를 `beforeprint`에서 실제로 펼치고 되돌림, 모달 상세를 인쇄 전용 표로 대체

## 18점 도달에 필요한 것

- 해당 없음. 현재 19점으로 기준(18점) 충족
- 20점까지 남은 것 : 위 P2 한 건(인간미 칸 버튼 이름에 값 포함)이면 접근성 4점

## 권장 순서

1. [P2] `/impeccable harden` : 관리자 인간미 칸 버튼 이름에 값 포함(2.5.3)
2. [P3] `/impeccable adapt` : 640~1023px 정렬 버튼 44px
3. [P3] `/impeccable optimize` : Course Rating 표 조회를 펼칠 때로 지연
4. [P3] `/impeccable document` : DESIGN.md frontmatter 에 humanity·warning 계열 추가
5. `/impeccable polish` : `pw-cap` 죽은 클래스 정리 및 마무리 점검
