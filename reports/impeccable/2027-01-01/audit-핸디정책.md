# Impeccable audit: 핸디 정책·산정결과 (2027-01-01)

- 대상: `src/pages/HandicapPolicy.vue`(1079줄), `src/components/HandicapResultsTable.vue`(894줄), `src/components/PolicySection.vue`(73줄). `ui/*`는 참고만
- 기준: `audit3-핸디정책.md`(2026-11-21, 15/20), `00_통합표.md`. 그 뒤 커밋 12건(56b0ec6, f13feec, e5cc656, 260f77e, 28f31a2 등) 반영 상태를 HEAD 기준으로 판독
- 방식: 소스 판독, `impeccable detect`(안티패턴 0건, 어드바이저리 4건), 토큰 OKLCH→sRGB 환산 대비 계산. **375px 렌더·터치 실측 없음**
- 제외(사용자 결정): 한도=빨강, Button/Select xs 32px·13px, 본문 14px, 모바일 Input·Select 16px, '25년' 표기, 정렬 화살표 제거, 인간미 청록, 범례 번호 원 들여쓰기, 모바일 캡션·상세 창의 인상/인하 글자, 증감 칸 인상/인하 글자 삭제, 범례 빨강/파랑 설명 줄 삭제(bc4307e)
- 코드 수정 없음

## 1. Audit Health Score: 16/20 (Good)

| # | 차원 | 점수 | 핵심 |
|---|---|---|---|
| 1 | 접근성 | 3 | WHS 표 평균 행의 빨강 글자가 sage 배경에서 4.32:1(AA 미달). 표 이름(caption) 없음, 저장 후 포커스 소실 |
| 2 | 성능 | 4 | 정적 소형 표 10여 개와 14행 결과 표. 정렬은 computed, 비동기 조회 2건 병렬. 실해 없음 |
| 3 | 테마 | 3 | 표 행 구분선 토큰(`--pp-grey`)이 표 바탕과 같은 `--card`라 선이 안 보임. 오류 문구가 증감 토큰(`.pp-up`) 사용 |
| 4 | 반응형 | 3 | 모바일 결과 표 머리글·캡션·배지 12px, 관리자 입력 36px, `.policy-ref` 약 36px, 가로 스크롤 단서 없음 |
| 5 | 구현 정합성 | 3 | 표 합계가 인간미 반영 전 값이라 "27년 기준" 열 합계와 어긋남, 이름 교체 후 코드 키(`proposal`)·주석·산식 ⑧이 반대 의미로 남음 |
| **합계** | | **16/20** | 3차(15)보다 +1. 성능은 정적 표 렌더 감점을 근거 부족으로 철회 |

### 구현 정합성 판정: 통과(조건부)
- 모임 전용 어휘·토큰(`--std-accent`, `--humanity`, `--delta-*`, `--warning`)이 일관되고 범용 템플릿 흔적 없음
- 3차 지적 중 색 의미 분리(A3-1·A3-2·A3-3), 정렬 고정(A3-4), 툴팁 중복(A3-7), 토글 이름(N-1·N-2), 되돌아가기(N-6) 해소 확인
- 12월 열 이름 교체(e5cc656: 산정값=27년 제안, 최종=27년 기준) 이후 코드 내부 명칭·합계·산식 설명이 따라오지 않은 곳이 새로 생김(2·3절)
- detector 어드바이저리 4건(1rem·999px·0.1875rem·인쇄 0.625rem)은 DESIGN.md 척도 밖 값. 기존 잔존 항목

## 2. 건수

| 등급 | 신규 | 잔존 | 합계 |
|---|---|---|---|
| P0 | 0 | 0 | 0 |
| P1 | 1 | 0 | 1 |
| P2 | 4 | 8 | 12 |
| P3 | 3 | 7 | 10 |

## 3. 신규 항목

### [P1] N4-1. WHS 대조표 평균 행의 차이 값 대비 4.3:1 안팎 (WCAG 1.4.3 미달)
- 위치: `HandicapPolicy.vue:655, 659, 661-662`(평균 행 `diffClass`), 배경 `:882-886`(`tfoot` = `--pp-sage` = `--secondary`)
- 문제: 평균 차이 2026(+0.5)·2027 제안(+0.6)이 모두 양수라 `--delta-up` 빨강으로 표시. 계산값 `--delta-up` on `--secondary` 4.32:1, `--delta-down` on `--secondary` 4.18:1. 14px 굵게는 큰 글자 기준(18.66px 굵게) 미달이라 4.5:1 필요. 모바일 `pw-cap` 캡션(`:655, 659`)도 같은 배경
- 영향: 표의 결론 값(평균 차이)이 가장 흐리게 읽힘. 부호 문자가 있어 의미 손실은 없음. 미달 폭 작음(계산 추정, 실측 권장)
- 추천: 평균 행만 색 제거 후 굵은 글자, 또는 `tfoot` 배경을 `--muted`(4.72/4.56)로 낮춤
- 추천 명령: `/impeccable colorize`
- 공유 자원: 부분. `.pp-up`·`.pp-down`은 결과 표·모달과 공유(정의 변경 금지). `tfoot` 배경 규칙은 `.pp-whs` 표 5개 공유

### [P2] N4-2. 결과 표 합계가 인간미 반영 전 "27년 제안" 합계
- 위치: `HandicapResultsTable.vue:234-239`(`totalStd` = `std_hc` 합), `:463-468`
- 문제: 표의 최종 열은 "27년 기준"(= 제안 + 인간미)인데 합계 줄 "핸디 총합 252 → X"는 제안 합계. 마이그레이션 `20261206000200` 기준 인간미 합은 −13(조학영 −3, 정기혁 −3, 정재욱 −4, 이성남 −3)이라 보이는 최종 열 합계와 13 차이. "확정" 페이지에서 회원이 직접 더해 보면 숫자가 안 맞음
- 추천: 합계를 "27년 제안 합 → 27년 기준 합" 두 단계로 표기하거나 최종 열 기준으로 변경, `totalLabel` 문구(A3-5)와 함께 정리
- 추천 명령: `/impeccable harden`
- 공유 자원: 아니오

### [P2] N4-3. 열 이름 교체 후 코드 명칭·주석·산식 ⑧이 반대 의미
- 위치: `HandicapResultsTable.vue:108, 121, 132-134, 344`(키 `proposal` = 화면 "27년 기준"), `:600`(주석 "2027 제안이 최종 확인값"), `:636`(주석 "성명 90px · 2027 기준 90px", 실제 80px·56px), `:852`(주석 열 순서), `HandicapPolicy.vue:86-88`(산식 ⑧ 이름 "2027년 기준핸디" = 2026 기준 + 증감, 즉 화면의 "27년 제안")
- 문제: 코드의 `proposal`은 최종값, `std_hc`는 제안값이라 이름과 의미가 뒤집힘. 산식 ⑧ 결과 이름이 결과 표 최종 열 "27년 기준"과 같은데 인간미 단계가 없어 값이 다름(인간미 있는 4명). "순서대로 대입하면 본인 결과 직접 확인 가능"(`:285`) 문구와 충돌
- 추천: 산식 ⑧ 이름을 "27년 제안"으로 바꾸고 ⑨ "27년 기준 = 27년 제안 + 인간미" 추가. 코드 키 `proposal` → `final`, 주석 갱신
- 추천 명령: `/impeccable clarify`(산식), `/impeccable harden`(명칭)
- 공유 자원: 아니오

### [P2] N4-4. 인간미 입력이 `type="number"`라 "+2" 입력이 조용히 "지움"이 됨
- 위치: `HandicapResultsTable.vue:428-440`(`type="number"`), `:251-257`(`parseHumanity`), `ui/Input.vue:45`(`target.value` 그대로 방출)
- 문제: 브라우저의 number 입력은 "+2"·"-"·"--1"처럼 유효하지 않은 글자를 값 `''`로 넘김. `parseHumanity('')`는 `null`(지움)이라 오류 표시 없이 "지움"으로 분류. 화면 값이 "+2" 형식이라 관리자가 부호를 그대로 칠 가능성 큼. 확인 창(`:516-531`)에 "→ 지움"이 보여 마지막 방어선은 있음
- 추천: `type="text" inputmode="numeric"`(또는 월간과 같은 `text`) + 선행 `+` 허용, 또는 −5~+5 선택형(A3-9 제안과 통합)
- 추천 명령: `/impeccable harden`
- 공유 자원: 아니오(`ui/Input`은 건드리지 않고 이 파일 속성만)

### [P2] N4-5. 정책 표 행 구분선이 보이지 않음
- 위치: `HandicapPolicy.vue:861-867`(`border-bottom: 1px solid var(--pp-grey)`), `:719-721`(`--pp-bg`·`--pp-grey` 모두 `var(--card)`), `:858`(표 바탕 `--pp-bg`)
- 문제: 구분선 색과 표 바탕이 같은 토큰이라 선이 그려지지 않음(6fc9f6b 골격부터). 14행·9열 결과 표(데스크톱)와 WHS 표에서 행을 가로로 따라가기 어려움. DESIGN.md "표가 중심 컴포넌트, 깊이는 테두리로" 원칙과 어긋남
- 추천: 구분선을 `--pp-border`(`--border`)로, 또는 의도적으로 선 없앤 것이면 규칙 삭제와 줄무늬 대체
- 추천 명령: `/impeccable polish`
- 공유 자원: 예. `.policy-table`은 정책 페이지 표 전부와 결과 표 공유

### [P3] N4-6. 저장 후 재조회 때 표 전체가 골격으로 바뀌어 포커스·스크롤 소실
- 위치: `HandicapResultsTable.vue:317`(`await load()`), `:67`(`loading = true`), `ui/AsyncState.vue:37`(로딩 중 슬롯 제거)
- 문제: 저장 버튼이 DOM에서 사라져 포커스가 `body`로 감. 키보드·스크린리더 사용자는 위치를 잃음. 관리자 소수라 P3
- 추천: 재조회는 `loading` 대신 별도 `refreshing` 상태로 표 유지, 완료 후 "인간미 수정" 버튼으로 포커스
- 추천 명령: `/impeccable harden`
- 공유 자원: 아니오(AsyncState는 변경 불필요)

### [P3] N4-7. 입력 오류 문구가 증감 색 클래스(`.pp-up`) 사용
- 위치: `HandicapResultsTable.vue:379`
- 문제: 값은 `--destructive`와 같지만 의미 토큰이 "인상"임. 인상 색을 바꾸면 오류 문구 색도 따라 바뀜. 크기 12px(A3-9에 포함)
- 추천: `text-destructive`로 교체
- 추천 명령: `/impeccable polish`
- 공유 자원: 아니오

### [P3] N4-8. "읽던 곳으로" 버튼이 사용자가 직접 돌아온 뒤에도 남음
- 위치: `HandicapPolicy.vue:255-269, 704-710`
- 문제: `returnEl`은 버튼을 누를 때만 비워짐. 손으로 스크롤해 돌아와도 sticky 버튼(z-30)이 모바일 표 오른쪽 아래 칸을 계속 가림
- 추천: 원래 버튼이 화면에 다시 보이면(IntersectionObserver) 자동 숨김, 또는 닫기 제공
- 추천 명령: `/impeccable polish`
- 공유 자원: 아니오

## 4. 잔존 항목 (코드 변동 없음)

| ID | 등급 | 문제 | 위치(현재) | 추천 명령 | 공유 자원 |
|---|---|---|---|---|---|
| A3-8 | P2 | 정책 표·결과 표에 `caption`·`aria-label` 없음. 카드 소제목이 `<p>`라 제목 구조에 안 잡힘 | `HandicapPolicy.vue:303, 332, 362, 401, 436, 468, 505, 541, 586, 622`, 소제목 `:394, 458, 686` · `HandicapResultsTable.vue:384` | `/impeccable harden` | `.policy-table` 공유(속성만 추가) |
| P2-a | P2 | 27년 제안·27년 기준이 같은 보라 굵은 글씨, 구분은 8% 배경뿐 | `HandicapResultsTable.vue:417, 450, 601-603, 627-631` | `/impeccable layout` | `.pp-std`는 WHS 표·모달 공유 |
| P2-b | P2 | 연도 표기 혼재(결과 표 "26년 기준·27년 제안" vs 정책 표 "2026 기준·2027 제안") | `HandicapResultsTable.vue:340-347` · `HandicapPolicy.vue:509, 627-630` | `/impeccable clarify` | 아니오 |
| P2-c | P2 | 모바일 결과 표 핵심값 12px(머리글·증감 캡션·배지) | `HandicapResultsTable.vue:609, 655-661, 681-684` | `/impeccable typeset` | 아니오 |
| P2-e | P2 | 정적 수치 하드코딩("13명은 분모 12", "1.0타", "2.5타·3.4타 불리", "60.0%", "2.1타") | `HandicapPolicy.vue:324, 427, 516-517, 572, 668` | `/impeccable harden` | 아니오 |
| P2-f | P2 | 컴포넌트 스타일이 페이지 파일 전역 CSS에 묶임(`.policy-ref`·`.policy-flag`·`.policy-table`을 모달·결과 표가 사용) | `HandicapPolicy.vue:715-1079` · `HandicapResultsTable.vue:572, 620-626` | `/impeccable extract` 후 `/impeccable document` | 예 |
| P2-j | P2 | 모바일 표 가로 스크롤 단서 없음 | `HandicapPolicy.vue:849-854` | `/impeccable adapt` | 예. `.policy-table-wrap` 전 표 |
| A3-9 | P2 | 관리자 입력 영역: 입력 칸 36px·너비 44px, 인간미 셀 버튼 32px, 수정·저장 버튼 32px에 12px(xs 확정값 13px보다 작음), 오류 12px | `HandicapResultsTable.vue:372-379, 433, 713-716, 721-734` | `/impeccable adapt` | 아니오(이 파일 클래스만) |
| A3-5 | P3 | 합계 문구 "증가·감소·중립" vs 화면 용어 인상·인하 (N4-2와 함께 처리) | `HandicapResultsTable.vue:236-239` | `/impeccable clarify` | 아니오 |
| A3-6 | P3 | `fmtSigned` 죽은 코드 | `HandicapResultsTable.vue:182-188` | `/impeccable distill` | 아니오 |
| A3-10 | P3 | 상세 창 휴면·비고 문장 우측 정렬 | `HandicapResultsTable.vue:572, 578, 864-868` | `/impeccable layout` | 아니오 |
| N-5 | P3 | `.policy-ref` 세로 터치 약 36px(인라인 padding 0.5rem) | `HandicapPolicy.vue:748-758` | `/impeccable adapt` | 예. 결과 표 모달도 사용 |
| N-3 | P3 | 150ms `setTimeout`이 모달 전환 시간에 결합, 미해제 | `HandicapResultsTable.vue:160-163` | `/impeccable harden` | `Dialog.vue` 전환 시간 |
| N-4 | P3 | 참조 대상 div에 `tabindex=-1` 영구 부여 | `PolicySection.vue:43` | `/impeccable harden` | 예(PolicySection) |
| 어드바이저리 | P3 | DESIGN.md 척도 밖 값 1rem·999px·0.1875rem·0.625rem | `HandicapPolicy.vue:771, 785` · `HandicapResultsTable.vue:658, 880` | `/impeccable document` | DESIGN.md 전역 |

- 3차 P2-g(전체 펼침·목차), P2-h(일정 위치), P2-i(문체)는 UX 판단 항목이라 critique 영역으로 넘기고 이번 점수에서 제외
- 3차 P2-d(12px 배지 대비): 계산 결과 `--warning` on `--card` 4.66:1, `--muted-foreground` 6.14:1로 통과. 해소 처리
- 3차 "앱 내 이동 시 입력 소실"은 `beforeunload`만 있어 잔존하나 확정 후 관리자 입력 빈도가 낮아 목록에서 제외(재수정 시 harden 대상)

## 5. 해소 확인 (3차 이후)

| 3차 ID | 내용 | 확인 근거 |
|---|---|---|
| A3-1 | "불리" 칸 빨강 | `HandicapPolicy.vue:516-517` `.pp-disadv`(굵게, 무색) |
| A3-2 | "채택" 배지 빨강 | `:411` `.policy-flag-ok`(`--primary`) |
| A3-3 | 표본 부족 색 불일치 | `HandicapResultsTable.vue:578` `.pp-flag-low-text`(`--warning`) |
| A3-4 | 수정 중 정렬 이동 | `:140-143` 저장값 기준 정렬 |
| A3-7 | 배지 `title` 중복 | `:407-413` 제거됨 |
| N-1·N-2 | 토글 이름 불일치·비반응 | `PolicySection.vue:64-65` 보이는 글자 + sr-only 번호 |
| N-6 | 참조 이동 뒤 복귀 | `HandicapPolicy.vue:254-269, 704-710` |
| P2-d | 12px 배지 대비 | 4절 계산 |

## 6. 잘 되어 있는 점
- 증감·인간미·WHS 차이 전부 부호 문자 병기. 색 의존 없음
- 정렬 머리글 버튼 + `aria-sort`, 모바일 정렬·성명 버튼 44px(`HandicapResultsTable.vue:836-841`)
- 관리자 입력 안전장치: 범위 검증, `aria-invalid`, 저장 전 확인 창, 서버 재조회, 변경 시에만 `beforeunload`
- 섹션 토글 `aria-expanded`·`aria-controls`, 참조 이동 시 `prefers-reduced-motion` 존중, 포커스 이동
- 인쇄: `beforeprint`로 `details` 펼침, 모달 내용을 인쇄 전용 표로 대체
- 주요 토큰 대비: `--humanity` 5.73, `--std-accent` 6.90(제안 칸 배경 위 6.43), `--delta-*` 카드 위 4.97 이상

## 7. 18점 도달 조건 (현재 16, +2 필요)

아래 중 두 차원을 4로 올리면 18점.

| 차원 | 현재→목표 | 필요한 수정 | 명령 |
|---|---|---|---|
| 접근성 | 3→4 | N4-1 평균 행 대비 4.5:1 이상, A3-8 표 caption·소제목 제목화, N4-6 저장 후 포커스 복귀 | colorize, harden |
| 구현 정합성 | 3→4 | N4-2 합계 기준 정리, N4-3 명칭·주석·산식 ⑨ 추가, N4-4 입력 형식, A3-6 죽은 코드 삭제. P2-e 하드코딩은 정적 근거 문서라 주석으로 출처 명시만 해도 인정 | harden, clarify, distill |
| 테마 | 3→4 | N4-5 구분선 토큰, N4-7 오류 색 토큰, 섹션 그림자 `rgb(0 0 0 / 0.05)`를 토큰화. 다크 모드는 DESIGN.md상 범위 밖이라 감점 사유 아님 | polish |
| 반응형 | 3→4 | P2-c 모바일 12px→14px(열 폭 재배분 필요), A3-9 관리자 입력·버튼 44px, N-5 `.policy-ref` 44px, P2-j 스크롤 단서. 375px 렌더 실측 필수 | typeset, adapt |

- 가장 짧은 경로: 접근성 + 구현 정합성(파일 2개 내부 수정, 공유 자원 영향은 `tfoot` 배경·caption 속성 정도)
- 반응형 4는 12px 해소가 표 4열 폭 문제와 얽혀 작업량이 큼. 사용자 결정(본문 14px, xs 13px) 범위 안에서 해결해야 함

## 8. 권장 순서
1. **[P1] `/impeccable colorize`**: N4-1 WHS 평균 행 대비
2. **[P2] `/impeccable harden`**: N4-2 합계, N4-3 명칭, N4-4 입력 형식, A3-8 caption, N4-6 포커스
3. **[P2] `/impeccable clarify`**: N4-3 산식 ⑧·⑨, P2-b 연도 표기, A3-5 합계 문구
4. **[P2] `/impeccable polish`**: N4-5 구분선, N4-7, N4-8
5. **[P2] `/impeccable adapt`**, `/impeccable typeset`: A3-9, N-5, P2-j, P2-c (375px 실측 병행)
6. **[P3] `/impeccable distill`**: A3-6
7. `/impeccable extract` → `/impeccable document`: P2-f, 어드바이저리
8. 마지막 `/impeccable polish`, 이후 `/impeccable audit` 재실행
