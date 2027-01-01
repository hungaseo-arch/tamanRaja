# impeccable audit : 핸디 정책 (재감사 1회차)

- 일자 : 2027-01-01
- 대상 : `src/pages/HandicapPolicy.vue`, `src/components/HandicapResultsTable.vue`, `src/components/PolicySection.vue` (ui 공용 컴포넌트는 참고만)
- 방식 : 코드 정독, 빌드 산출물(`dist/assets/HandicapPolicy-*.css`, `index-*.css`) 확인, oklch 토큰 대비 직접 계산, `impeccable detect` 실행
- 렌더 실측 : 실행 중인 개발 서버가 없고 데이터가 로그인 뒤 Supabase 에서 와서 렌더 실측은 하지 않음. 폭·넘침 판단은 코드 기반 추정이며 해당 항목에 표시함
- 제외(사용자 결정) : 툴바 xs 규격, 한도=빨강, 본문 14px·보조 13px, 연도별 색, 개조식 명사형 문구, "2027"·"27년" 고정 표기
- 이전 보고서는 읽지 않고 독립 판단함

## 점수표

| # | 차원 | 점수 | 핵심 근거 |
|---|------|------|-----------|
| 1 | 접근성 | 3 | 텍스트 대비 전부 AA 통과. 정렬 상태가 화면에 안 보이고, 인간미 칸 점선 테두리가 1.35:1 |
| 2 | 성능 | 4 | 라우트 지연 로딩, 애니메이션·이미지 부담 없음. 접힌 참고 표의 선조회 정도만 남음 |
| 3 | 테마·토큰 | 3 | 색은 모두 토큰. 모서리 반경 직접 값, 지역 별칭 이름(`--pp-blue`=초록 muted)이 뜻과 어긋남 |
| 4 | 반응형 | 3 | 375px 결과 표 4열 설계·44px 터치 영역 양호. 시상 예시 6열 표가 375px에서 가로 스크롤 추정 |
| 5 | 구현 무결성 | 3 | 감지기 안티패턴 0건. cascade layer 때문에 Tailwind 간격 유틸 12곳이 무효 |
| **합계** | | **16/20** | **Good (약한 차원 보완 필요)** |

## 구현 무결성 판정

- 판정 : 통과. 모임 전용 규칙(9단계 산식, 구간 가중, 인간미, 한도)을 표·카드·접이식으로 풀어낸 고유 구조. 다른 제품과 바꿔 끼울 수 있는 일반 템플릿 아님
- 감지기 : `impeccable detect` 안티패턴 0건. 권고 6건은 13px(사용자 결정), 인쇄 전용 10px, 섹션 제목 16px, 번호 원 999px 반경으로 오탐 또는 허용 범위
- 확인된 결함 : Tailwind v4 유틸리티는 `@layer utilities` 안에 있고, 화면의 `<style>`(scoped 아님)은 layer 밖이라 선택자 우선순위와 상관없이 항상 이김. 빌드 CSS 에서 `@layer utilities{...}`와 layer 없는 `.policy-note{margin:.375rem 0 0}` 확인. 그래서 `.policy-note`·`.policy-lead`에 붙인 `mt-*`·`m-0`이 적용되지 않음

## 대비 계산 (oklch → sRGB → WCAG 상대 휘도)

| 글자 \ 바탕 | background | card | muted(머리글·합계) | row-self(본인 행) |
|---|---|---|---|---|
| foreground | 19.12 | 18.59 | 17.03 | 18.16 |
| muted-foreground | 6.32 | 6.14 | 5.63 | 6.00 |
| primary | 5.03 | 4.89 | **4.48** | 4.78 |
| delta-up(빨강) | 5.30 | 5.15 | 4.72 | 5.03 |
| delta-down(파랑) | 5.12 | 4.97 | 4.56 | 4.86 |
| std-accent(보라) | 7.09 | 6.90 | 6.32 | 6.74 |
| humanity(청록) | 5.89 | 5.73 | 5.25 | 5.59 |
| warning(주황) | 4.79 | 4.66 | **4.27** | 4.55 |
| border(비텍스트) | 1.39 | 1.35 | 1.24 | 1.32 |

- 추가 : 번호 원 글자(primary-foreground on primary) 4.89, 인간미 칩(10% 청록 바탕) 5.25, 오류 칸(destructive/10) 위 빨강 4.87·파랑 4.70
- primary·warning 이 muted 위에서 4.5 미만이지만, 대상 영역에서 그 조합으로 글자를 그리는 곳은 없음(채택 배지·"나"·표본 부족 배지는 card/row-self 위). 현재 이슈 아님, 향후 머리글·합계 줄에 이 색을 쓰면 미달

## 요약

- 점수 : **16/20 (Good)**
- 건수 : P0 0 · P1 0 · P2 6 · P3 5
- 주요 이슈
  1. 간격 유틸 12곳 무효 (cascade layer)
  2. 결과 표 정렬 상태·정렬 가능 여부가 화면에 안 보임 (연간 랭킹과 불일치)
  3. 인간미 칸(관리자)·입력 칸 경계선 비텍스트 대비 1.35~1.39:1
  4. 시상 예시 6열 표 375px 가로 스크롤 (코드 추정)
  5. 오류 문구 `role="alert"` 가 키 입력마다 다시 읽힐 수 있음

## P0~P3 목록

| P | 파일:라인 | 문제 | 추천 명령 | 공유 자원 |
|---|---|---|---|---|
| P2 | HandicapPolicy.vue:361, 389, 435, 463, 472, 494, 501, 529, 565, 621, 719, 739 (원인 규칙 863-865, 891-894) | layer 밖 `.policy-note{margin:.375rem 0 0}`·`.policy-lead{margin:0 0 .75rem}`가 `mt-2`·`m-0`·`mt-0`·`mt-3`을 덮음. 472행은 `mt-3` 무효로 "변동폭의 반영률" 문단이 위 목록에 간격 0으로 붙음. 435·501·739행은 카드 제목 아래 간격이 의도(0)보다 6px 큼 | /impeccable layout | 아니오 (화면 전용) |
| P2 | HandicapResultsTable.vue:480-482 | 정렬 버튼에 방향 아이콘·정렬 가능 표시 없음. `aria-sort`는 있어 보조기기는 알지만, 화면 사용자는 기본 정렬(27년 기준 오름차순)과 현재 기준을 볼 수 없음. YearlyRanking.vue:584-596 의 `ChevronsUpDown/ArrowUp/ArrowDown` 패턴과 불일치 | /impeccable polish | 아니오 (패턴은 YearlyRanking 과 공유 권장) |
| P2 | HandicapResultsTable.vue:827 | 관리자 인간미 칸(`.pp-hum-cell`) 값 없을 때 점선 테두리 `--border` 1.35:1. 눌러 입력하는 칸이라는 유일한 시각 단서라 WCAG 1.4.11(3:1) 미달. "인간미 수정" 버튼이 대체 경로라 P2 | /impeccable polish | 아니오 |
| P2 | components/ui/Input.vue:70 (사용처 HandicapResultsTable.vue:509-521) | 입력 칸 테두리 `--input` 1.39:1. 수정 모드에서 17개 입력 칸의 경계가 흐림. WCAG 1.4.11 | /impeccable polish | **예** (Input.vue·`--input` 토큰, 앱 전체 입력 칸) |
| P2 | HandicapPolicy.vue:400-430, 985-989 | 시상 예시 6열 표(일자 nowrap·min-width 4.5rem, Medalist, 계수, 구간, 가중, 계수×가중)가 details 안 가용폭 약 285px 에 필요폭 약 328px (코드 추정, 렌더 미확인). 래퍼 `overflow-x:auto`로 잘리진 않으나 스크롤 단서 없음. DESIGN.md 의 "열 숨김으로 375px 넘침 방지" 원칙과 어긋남 | /impeccable adapt | 아니오 |
| P2 | HandicapResultsTable.vue:464-466 | 오류 문구가 `role="alert"`이고 내용에 잘못 입력한 회원 이름 목록을 실시간 반영. 목록이 바뀔 때마다 다시 낭독되어 입력 중 소음. 칸별 `aria-invalid`·`aria-describedby`는 이미 있음 | /impeccable harden | 아니오 |
| P3 | HandicapPolicy.vue:847-851, PolicySection.vue:70 | 접기 화살표 전환이 `transition: transform`인데 Tailwind v4 `rotate-180`은 `rotate` 속성을 씀(빌드 CSS `.rotate-180{rotate:180deg}` 확인). 회전 애니메이션이 동작하지 않고 즉시 바뀜 | /impeccable animate | 아니오 |
| P3 | HandicapPolicy.vue:767-1138, HandicapResultsTable.vue:680 | PolicySection·HandicapResultsTable 의 스타일(`.policy-section`, `.policy-toggle`, `.policy-table`, `.policy-flag` 등)이 HandicapPolicy.vue 의 scoped 아닌 `<style>`에 있음. 컴포넌트 단독 사용 시 스타일 없음. 한 번 방문하면 `.pw-only{display:block}`·`.pw-hide{display:none}`·`.pp-up` 같은 짧은 전역 클래스가 앱 전체에 남음(현재 다른 화면과 충돌은 없음) | /impeccable extract | 아니오 (전역 CSS 로 남는 점은 앱 전체 영향 가능) |
| P3 | HandicapPolicy.vue:770-777, 842, 869, 883, 903, 1073, 1089 · HandicapResultsTable.vue:755, 828 | 지역 별칭 `--pp-blue`(실제 초록 muted)·`--pp-grey`(실제 card) 이름이 값과 어긋남. 반경을 `0.5rem/0.375rem/0.25rem` 직접 값으로 씀(`--radius` 계열 미사용) | /impeccable polish | 아니오 |
| P3 | HandicapPolicy.vue:11, 244-261, 635-666 | 7번 섹션 안 접힌 참고 표(Course Rating)를 화면 진입 즉시 조회. 결과 0건이면 머리글만 있는 빈 표(빈 상태 문구 없음) | /impeccable harden | 아니오 |
| P3 | index.css:96-106 ↔ DESIGN.md colors | 이 화면이 쓰는 `--humanity`·`--warning`·`--row-self` 토큰이 DESIGN.md frontmatter·의미색 절에 없음. 문서와 코드의 토큰 목록 불일치 | /impeccable document | **예** (DESIGN.md·index.css) |

## 잘된 점

- 텍스트 대비 : 대상 영역의 모든 글자 조합이 4.5:1 이상. 합계 줄 바탕을 `--secondary` 대신 `--muted`로 둔 판단이 계산과 일치(빨강 4.72·파랑 4.56)
- 색만으로 뜻 전달 안 함 : 증감에 부호+"인상/인하/유지", 본인 행에 "나" 배지, 상태에 "한도 적용·표본 부족·휴면" 글자
- 구조 : h1→h2(토글 버튼)→h3 위계, 모든 표 `caption`·`scope`, `aria-expanded`·`aria-controls`, 단계 번호 sr-only 병기로 2.5.3 준수
- 포커스 관리 : 참조 이동 시 대상 포커스·임시 tabindex 정리, "읽던 곳으로" 복귀, 저장 후 편집 버튼 복귀, 오류 시 첫 오류 칸 포커스
- 움직임 : smooth 스크롤이 `prefers-reduced-motion`을 직접 확인
- 모바일 : 결과 표를 4열로 줄이고 숨은 증감을 캡션으로 합침, 정렬·성명 버튼 44px, 입력 칸 44px·16px
- 관리자 입력 안전장치 : 범위 검증, 저장 전 확인 창, 서버 재조회, 이탈 경고(새로고침·라우트)
- 인쇄 : details 펼침 처리, 모달 상세를 인쇄 전용 표로 대체

## 18점 도달에 필요한 것

현재 16점. 아래 중 두 차원을 각 1점 올리면 18점.

1. **접근성 3→4** : 결과 표 정렬 아이콘 추가(YearlyRanking 패턴), 인간미 칸·입력 칸 경계 3:1 이상(예: 테두리를 `--muted-foreground` 계열로), 오류 문구를 `role="status"` 또는 고정 문구+칸별 설명으로 변경
2. **구현 무결성 3→4** : 화면 `<style>`을 `@layer components`로 감싸거나 충돌 유틸을 제거해 간격 12곳 복구, 컴포넌트 스타일을 각 컴포넌트로 옮기고 scoped 처리, 화살표 전환을 `transition: rotate`로 수정
3. **반응형 3→4** (대안) : 시상 예시 표를 375px 에서 4열로 줄이거나(구간·가중 열 합침) 카드 목록으로 전환, 640px 이상 정렬 버튼에도 최소 높이 부여

가장 작은 비용 경로는 1+2 (모두 CSS·마크업 수준, 로직 변경 없음).

## 권장 순서

1. [P2] `/impeccable layout` : cascade layer 로 죽은 간격 유틸 12곳 복구
2. [P2] `/impeccable polish` : 정렬 아이콘, 인간미 칸·입력 칸 경계 대비(Input 은 공유 자원이라 앱 전체 확인 필요)
3. [P2] `/impeccable adapt` : 시상 예시 표 375px 맞춤
4. [P2] `/impeccable harden` : 오류 문구 live region 정리, 참고 표 빈 상태·지연 조회
5. [P3] `/impeccable extract` : 정책 화면 스타일 소유권 정리, 전역 클래스 범위 축소
6. [P3] `/impeccable document` : DESIGN.md 에 humanity·warning·row-self 토큰 반영
7. `/impeccable polish` : 마무리 점검
