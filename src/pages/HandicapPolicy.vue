<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, type Directive } from 'vue';
import { setPageTitle } from '@/lib/title';
import { supabase } from '@/lib/supabase';
import { describeError, errorCause } from '@/lib/errors';
import PolicySection, { openPolicySection } from '@/components/PolicySection.vue';
import HandicapResultsTable from '@/components/HandicapResultsTable.vue';
import '@/components/handicap/policy.css';
import { CONFIRMED_FINAL_2027 } from '@/components/handicap/confirmed2027';
import type { CappedMember } from '@/components/handicap/capped';

onMounted(() => {
  setPageTitle('27년 기준핸디 (확정)');
  window.addEventListener('beforeprint', openAllDetails);
  window.addEventListener('afterprint', restoreDetails);
});
onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', openAllDetails);
  window.removeEventListener('afterprint', restoreDetails);
  clearReturn();
});

// 인쇄용 근거 문서이므로 닫힌 <details> 를 인쇄 직전에 펼치고 인쇄 후 원래대로 접는다.
// CSS display 덮어쓰기만으로는 최근 Chromium 에서 닫힌 내용이 종이에 빠질 수 있다.
const openedForPrint: HTMLDetailsElement[] = [];
function openAllDetails(): void {
  // toggle 이벤트는 인쇄 배치가 잡힌 뒤에 오므로 여기서 직접 조회를 시작한다. 그래도 응답 전에
  // 인쇄되면 종이에는 "불러오는 중" 대신 다시 인쇄 안내가 찍힌다(print: 변형).
  requestCourseRatings();
  document.querySelectorAll<HTMLDetailsElement>('.policy-page details:not([open])').forEach((d) => {
    d.open = true;
    openedForPrint.push(d);
  });
}
function restoreDetails(): void {
  while (openedForPrint.length) {
    const d = openedForPrint.pop();
    if (d) d.open = false;
  }
}

// 산식 9단계. 정책 본문 2번 섹션 카드와 결과 표 상세 창 문구의 단일 출처다.
// ①~⑧ 수식은 지시서 원문 그대로다 (재계산·재표기하지 않는다). ⑧의 결과가 결과 표의 "27년 제안",
// ⑨(2026-12-05(토) 연말모임 확정 때 더한 인간미 단계)의 결과가 결과 표의 "27년 기준"이다.
interface FormulaStep {
  no: string;
  name: string;
  /** 본문 산식 원문. */
  formula: string;
  /** 설명. {ref} 자리에 ref 참조 버튼이 들어간다. */
  note: string;
  ref?: { id: string; label: string };
  /** 상세 창 전용 산식 문구 (선택). 값의 단위가 원문과 달라 원문만으로는 오해를 부를 때만 둔다.
   *  원문 표현을 그대로 인용해 만든다. 없으면 상세 창도 formula 를 쓴다. */
  detailFormula?: string;
}

/** ① 원문 산식. 본문 카드(formula)와 상세 창 문구(detailFormula)가 같은 문자열을 쓴다. */
const STEP1_FORMULA = '스코어(오버파) − 해당 골프장 난이도 가중적용치';
/** ⑧ 원문 산식. 본문 카드는 원문을, 상세 창은 표본 부족 한도를 덧붙인 문구를 쓴다. */
const STEP8_FORMULA = '26년 기준핸디 + 증감   ※ −2 ~ +3 한도, 0.5는 올림';

const FORMULA_STEPS: readonly FormulaStep[] = [
  {
    no: '①',
    name: '보정 오버파',
    formula: STEP1_FORMULA,
    // 상세 창 ① 값은 구간별 평균(A/B/C)이다. 원문 식만 보이면 "내 스코어에서 뺀 값"으로 읽히므로
    // 무엇을 구하는 식인지(보정 오버파 =)를 앞에 붙인다. "구간별 평균"은 창의 줄 이름이 맡는다.
    detailFormula: `보정 오버파 = ${STEP1_FORMULA}`,
    note: '스코어(오버파) : 총타수 − 해당 골프장 Par. Par 71 골프장은 +1 보정',
  },
  {
    no: '②',
    name: '가중 라운드',
    formula: 'Σ(참석 라운드의 구간가중)',
    note: '가중 라운드 : 참석 라운드를 구간가중으로 환산한 수. 전 모임 참석 시 11.00',
  },
  {
    no: '③',
    name: '가중평균 오버파',
    formula: 'Σ(보정 오버파 × 구간가중) ÷ 가중 라운드',
    note: '보정 오버파의 가중평균. 최근 라운드일수록 가중을 높게 반영. 구간별 가중은 {ref} 참조',
    ref: { id: 'sec-weights', label: '3번 섹션' },
  },
  {
    no: '④',
    name: '시상 원점수',
    formula: 'Σ(시상 계수 × 그 날의 구간가중)',
    note: '시상 계수와 계산 예시는 {ref} 참조',
    ref: { id: 'sec-awards', label: '4번 섹션' },
  },
  {
    no: '⑤',
    name: '시상보정',
    formula: '시상 원점수 ÷ 가중 라운드 × 6   ※ ±1.0타 한도',
    note: '계수 6의 의미는 {ref} 참조',
    ref: { id: 'sec-awards', label: '4번 섹션' },
  },
  {
    no: '⑥',
    name: '산출핸디',
    formula: '가중평균 오버파 − 6.2 + 시상보정',
    note: '6.2 : 모임 전체 핸디 총합을 2026년과 동일(252)하게 맞추는 기준점. 회원별 (가중평균 오버파 − 현재 핸디)의 평균 부근 값',
  },
  {
    no: '⑦',
    name: '산정 증감',
    formula: '(산출핸디 − 26년 기준핸디) × 참석률 반영률',
    note: '참석이 적으면 변동폭 축소 반영. 반영률은 {ref} 참조',
    ref: { id: 'sec-attend', label: '5번 섹션' },
  },
  {
    no: '⑧',
    name: '27년 제안',
    formula: STEP8_FORMULA,
    // 원문 ⑧은 연 한도(−2 ~ +3)만 적는다. 표본 부족 회원(가중 라운드 3.00 미만)은 ±1 한도라
    // 상세 창에서 +2.20 → +1.00 처럼 연 한도 안의 값이 깎여 보인다. 창 문구에 표본 부족 한도를 덧붙인다.
    detailFormula: STEP8_FORMULA.replace('−2 ~ +3 한도', '−2 ~ +3 한도(표본 부족 ±1)'),
    note: '한도 : 인하 연 2타 · 인상 연 3타 · 표본 부족(가중 라운드 3.00 미만) ±1타. 적용자는 {ref} 참조. 0.5 올림 : 경계값은 회원에게 유리한 쪽(핸디가 큰 쪽)으로 처리',
    ref: { id: 'sec-limits', label: '6번 증감 한도' },
  },
  {
    no: '⑨',
    name: '27년 기준 (확정)',
    formula: '27년 제안 + 인간미   ※ 인간미 −5 ~ +5 정수',
    note: '인간미 : 2026-12-05(토) 연말모임 확정 때 관리자가 회원별로 가감한 보정값. 회원별 값은 {ref}의 인간미 열',
    ref: { id: 'sec-results', label: '1번 산정결과 표' },
  },
];

// 결과 표 상세 창이 단계마다 병기하는 산식. 원문(formula)과 창 전용 문구(detailFormula, 없으면 빈 문자열)를
// 같은 정의에서 그대로 넘긴다 (재표기하지 않는다). 창은 전용 문구가 있으면 그것을, 없으면 원문을 보인다.
const FORMULA_TEXTS = FORMULA_STEPS.map((s) => s.formula);
const DETAIL_FORMULA_TEXTS = FORMULA_STEPS.map((s) => s.detailFormula ?? '');

// 목차. 섹션 번호·제목은 아래 PolicySection 과 같다. 누르면 그 섹션을 펼치고 이동한다.
const TOC = [
  { id: 'sec-results', no: '1', title: '회원별 산정결과' },
  { id: 'sec-formula', no: '2', title: '산정 산식' },
  { id: 'sec-weights', no: '3', title: '구간 가중' },
  { id: 'sec-awards', no: '4', title: '시상 가중치' },
  { id: 'sec-attend', no: '5', title: '참석률 반영률' },
  { id: 'sec-limits', no: '6', title: '증감 한도' },
  { id: 'sec-course', no: '7', title: '코스 난이도 지수' },
  { id: 'sec-whs', no: '8', title: '참고: WHS Handicap Index 대조' },
  { id: 'sec-schedule', no: '9', title: '적용 일정 · 유의사항' },
];

// 구간 가중 (3-3절)
const WEIGHT_BANDS = [
  { band: 'A', period: '2026-06 ~ 2026-12', weight: '100.0%', desc: '최근 7개월(12월 모임 포함). 현재 기량을 가장 높게 반영' },
  { band: 'B', period: '2026-01 ~ 2026-05', weight: '50.0%', desc: '당해년 전반. 한 시즌 전체 흐름 보완' },
  { band: 'C', period: '2025-07 ~ 2025-12', weight: '25.0%', desc: '전년 하반기. 장기 추세 확인' },
  { band: '—', period: '2025-06 이전', weight: '0.0%', desc: '미반영. 2년 전 성적까지 포함하면 핸디가 현재 기량을 반영하지 못함' },
];

// 시상 가중치 (3-4절)
const AWARDS = [
  { name: 'Winner', weight: '−0.50', meaning: '핸디 대비 호성적 → 핸디 인하' },
  { name: 'Medalist', weight: '−0.25', meaning: 'Gross 최저타 → 핸디 인하(소폭)' },
  { name: 'Host', weight: '+0.50', meaning: '최하위 → 핸디 인상' },
];

// 박영진 시상 예시 (시상 8건, 원점수 −1.125). 2026-12 모임은 시상 없음.
const AWARD_EXAMPLE = [
  { date: '2025-09-06', award: 'Medalist', coef: '−0.25', band: 'C', wgt: '0.25', prod: '−0.063' },
  { date: '2025-10-04', award: 'Host', coef: '+0.50', band: 'C', wgt: '0.25', prod: '+0.125' },
  { date: '2025-11-01', award: 'Medalist', coef: '−0.25', band: 'C', wgt: '0.25', prod: '−0.063' },
  { date: '2026-02-07', award: 'Winner', coef: '−0.50', band: 'B', wgt: '0.50', prod: '−0.250' },
  { date: '2026-05-02', award: 'Medalist', coef: '−0.25', band: 'B', wgt: '0.50', prod: '−0.125' },
  { date: '2026-06-06', award: 'Medalist', coef: '−0.25', band: 'A', wgt: '1.00', prod: '−0.250' },
  { date: '2026-08-01', award: 'Medalist', coef: '−0.25', band: 'A', wgt: '1.00', prod: '−0.250' },
  { date: '2026-09-05', award: 'Medalist', coef: '−0.25', band: 'A', wgt: '1.00', prod: '−0.250' },
];
// 합계·건수는 위 행에서 계산한다 (계수 × 가중을 그대로 곱해 더함 : 행별 곱 표기는 셋째 자리 반올림이라 더하면 −1.126 이 된다).
const AWARD_EXAMPLE_TOTAL = (() => {
  const num = (v: string): number => Number(v.replace('\u2212', '-'));
  const sum = AWARD_EXAMPLE.reduce((acc, e) => acc + num(e.coef) * num(e.wgt), 0);
  return fmtSigned3(sum);
})();
/** 셋째 자리 부호 표기 (−1.125). */
function fmtSigned3(v: number): string {
  const t = Math.abs(v).toFixed(3);
  return v > 0 ? `+${t}` : v < 0 ? `\u2212${t}` : t;
}
// 시상보정 상수 비교 (계수 6 선택 근거)
const AWARD_CONSTANTS = [
  { k: '×4', over: '0명', verdict: '시상 효과가 너무 약함', chosen: false },
  { k: '×6', over: '1명', verdict: '채택. 대부분 한도 안에서 변별됨', chosen: true },
  { k: '×8', over: '1명', verdict: '정인원 초과폭 확대(−1.40). 상위권 차이가 한도에 가까워짐', chosen: false },
  { k: '×10', over: '3명', verdict: '박영진 −1.18과 정인원 −1.75가 같은 −1.00이 됨', chosen: false },
];
/** 가운데 정렬해도 % 값의 자릿수가 세로로 맞도록 앞을 공백(NBSP)으로 채운다. */
function padPct(v: string): string {
  return v.padStart(6, '\u00A0');
}
/** 부호 문자열(+/−) 글자색. 부호 문자가 항상 함께 표시된다. */
function signClass(v: string): string {
  return v.startsWith('+') ? 'pp-up' : v.startsWith('\u2212') ? 'pp-down' : '';
}

// 참석률 반영률 (3-5절)
const ATTEND_RATES = [
  { range: '80.0% 이상', rate: '100.0%' },
  { range: '50.0 ~ 80.0%', rate: '70.0%' },
  { range: '50.0% 미만', rate: '50.0%' },
];

// 증감 한도 (3-6절)
const LIMITS = [
  { kind: '인하 (핸디↓, 불리)', limit: '연 2타', reason: '한 해 성적만으로 급하게 낮추면 다음 해 부담 과다' },
  { kind: '인상 (핸디↑, 유리)', limit: '연 3타', reason: '연령·건강 변화를 빠르게 반영해야 지속 참여 가능' },
  { kind: '표본 부족 시', limit: '±1타', reason: '가중 라운드 3.00 미만' },
];

// 2027년 한도 적용자 4명 (한도 적용 전 → 후). p15 재산정 스냅샷 (src/data/handicapPolicy.test.ts 픽스처가 검증).
// rule : 어느 한도에 걸렸는지. 신승민·이성남은 연 한도가 아니라 표본 부족(가중 라운드 3.00 미만) ±1타 한도.
// 화면은 1번 결과 표가 v_handicap_annual 을 읽으면 그 capped 행(capped-members 이벤트)으로 바꿔 그린다.
// 이 상수는 표를 읽기 전·조회 실패 때만 보이는 대체값이라 운영 값이 바뀌어도 두 화면 숫자가 어긋나지 않는다.
const CAPPED_MEMBERS = [
  { name: '서종환', before: '−2.40', after: '−2.00', rule: '연 인하 2타' },
  { name: '정재욱', before: '+3.89', after: '+3.00', rule: '연 인상 3타' },
  { name: '신승민', before: '+2.20', after: '+1.00', rule: '표본 부족 ±1타' },
  { name: '이성남', before: '+6.12', after: '+1.00', rule: '표본 부족 ±1타' },
];

const liveCapped = ref<CappedMember[] | null>(null);
const cappedList = computed<readonly CappedMember[]>(() => liveCapped.value ?? CAPPED_MEMBERS);

// 6번 사례 카드·9번 이성남 안내의 한도 수치는 cappedList(현재값)가 아니라 2026-12-05 확정 시점 스냅샷
// (CASE_RAISE_2027 · DORMANT_RAISE_2027)에서 읽는다. 한 문단 안 수치 출처를 하나로 두기 위함.

// 코스 난이도 지수 (3-7절). 산출 창: 2025-07 ~ 2026-12 (전체 평균 Net 7.26)
const COURSE_DIFFICULTY = [
  { name: '리버사이드', par: 72, meetings: 1, rounds: 12, over: '24.4', net: '11.0', index: '+3.7', applied: '+0.9' },
  { name: '센툴하일랜드', par: 72, meetings: 2, rounds: 22, over: '23.8', net: '8.5', index: '+1.2', applied: '+0.6' },
  { name: '자고라위', par: 72, meetings: 5, rounds: 57, over: '22.4', net: '7.8', index: '+0.5', applied: '+0.5' },
  { name: '레인보우', par: 72, meetings: 3, rounds: 25, over: '23.2', net: '7.5', index: '+0.2', applied: '+0.2' },
  { name: '로얄 자카르타', par: 72, meetings: 1, rounds: 12, over: '21.7', net: '6.8', index: '−0.4', applied: '−0.1' },
  { name: '구눙굴리스', par: 72, meetings: 4, rounds: 47, over: '21.8', net: '6.0', index: '−1.2', applied: '−1.2' },
  { name: '끄다똔', par: 72, meetings: 1, rounds: 8, over: '18.1', net: '5.1', index: '−2.1', applied: '−0.5' },
  { name: '보고라야', par: 71, meetings: 1, rounds: 10, over: '20.1', net: '4.4', index: '−2.9', applied: '−0.7' },
];

// WHS Handicap Index 대조. 차이 = Handicap Index − 기준핸디 (표기 시 계산).
// std2026 은 26년 기준핸디, std2027 은 27년 제안(인간미 반영 전 산정값, DB handicap_annual.std_hc 와 동일).
// 표의 목적이 산정 방식과 WHS 의 비교라서 확정값(산정 + 인간미)이 아니라 제안값을 싣는다.
// Handicap Index 는 2026-12 모임까지의 기록으로 산출했다 (총타 = 72 + 스코어, Score Differential 은
// 소수 첫째 자리, 최근 20라운드 중 최저 8개 평균. 20라운드 미만은 WHS 규칙 5.2a 표의 개수와 조정값을 쓴다:
// 남정곤 13라운드 → 최저 4개, 신승민 3라운드 → 최저 1개 − 2.0).
const WHS_ROWS = [
  { name: '박영진', index: 11.4, std2026: 10, std2027: 8 },
  { name: '박재현', index: 11.9, std2026: 11, std2027: 10 },
  { name: '정인원', index: 12.3, std2026: 12, std2027: 10 },
  { name: '서종환', index: 12.8, std2026: 13, std2027: 11 },
  { name: '김재헌', index: 13.8, std2026: 14, std2027: 13 },
  { name: '유영보', index: 14.6, std2026: 15, std2027: 13 },
  { name: '장효익', index: 15.8, std2026: 14, std2027: 16 },
  { name: '고영춘', index: 16.7, std2026: 17, std2027: 17 },
  { name: '남정곤', index: 17.3, std2026: 15, std2027: 18 },
  { name: '조학영', index: 19.3, std2026: 19, std2027: 19 },
  { name: '정재욱', index: 19.9, std2026: 18, std2027: 21 },
  { name: '정기혁', index: 20.2, std2026: 20, std2027: 20 },
  { name: '손동현', index: 23.2, std2026: 24, std2027: 24 },
  { name: '신승민', index: 24.2, std2026: 24, std2027: 25 },
];
// 휴면 회원 명단 (WHS 평균 절대차 안내문용). 활동회원 표와 별개의 정적 근거값이다.
const DORMANT_NAMES = ['허우석', '남경훈', '이성남'];
/** Handicap Index − 기준핸디 (소수 첫째 자리). */
function whsDiff(index: number, std: number): number {
  return Math.round((index - std) * 10) / 10;
}
function fmtDiff(d: number): string {
  if (d === 0) return '0.0';
  return (d > 0 ? '+' : '\u2212') + Math.abs(d).toFixed(1);
}
// 차이 열은 의미색을 쓰지 않는다. 증감 열의 빨강(+)은 "핸디 인상 = 받는 타수 증가(유리)"인데
// 이 표의 +는 "기준핸디가 Index 보다 낮음 = 받는 타수 적음(불리)"이라 같은 색이 반대 뜻이 된다. 본문 잉크 + 부호만 둔다.
/** 열 평균 (소수 첫째 자리 반올림). 차이 평균은 부호를 유지한 평균이다. */
function mean(values: number[]): number {
  return Math.round((values.reduce((a, v) => a + v, 0) / values.length) * 10) / 10;
}
const WHS_AVG = {
  index: mean(WHS_ROWS.map((r) => r.index)),
  std2026: mean(WHS_ROWS.map((r) => r.std2026)),
  std2027: mean(WHS_ROWS.map((r) => r.std2027)),
  diff2026: mean(WHS_ROWS.map((r) => whsDiff(r.index, r.std2026))),
  diff2027: mean(WHS_ROWS.map((r) => whsDiff(r.index, r.std2027))),
};
function meanAbsDiff(key: 'std2026' | 'std2027'): string {
  const sum = WHS_ROWS.reduce((acc, r) => acc + Math.abs(whsDiff(r.index, r[key])), 0);
  return (sum / WHS_ROWS.length).toFixed(1);
}
// 휴면 3명 포함 26년 기준 평균 절대차. 휴면 회원 Index 는 활동회원 표(WHS_ROWS)에 싣지 않아 계산 대신 정적 근거값으로 둔다.
// 값이 바뀌면 HandicapAdminStates.static.test.ts 의 고정 시험도 함께 고친다.
const DORMANT_MEAN_ABS_DIFF_2026 = '1.0';

// 이성남 회원 안내 : 휴면 회원은 WHS_ROWS 에 없어 27년 제안을 여기 한 곳에 둔다. 문구와 인간미 계산이 모두 이 값을 읽는다.
// 확정 시점 인간미 = CONFIRMED_FINAL_2027 − 제안. 제안이 바뀌면 HandicapAdminStates.static.test.ts 도 함께 고친다.
const DORMANT_PROPOSAL_2027 = 27;
// 이성남 2027 산정 기록(2026-12-05 확정 시점) : 산출상 인상폭 → 표본 부족 ±1타 한도 적용 값. p15 재산정 스냅샷(CAPPED_MEMBERS)과 같다.
// 안내문이 27년 제안·확정값과 함께 확정 시점 기록을 설명하므로 DB 현재값(cappedList)이 아니라 이 상수를 읽는다.
const DORMANT_RAISE_2027 = { raise: 6.12, applied: 1 } as const;
const DORMANT_FINAL_2027 = CONFIRMED_FINAL_2027['이성남'];
if (DORMANT_FINAL_2027 === undefined) throw new Error('CONFIRMED_FINAL_2027 에 이성남 없음');
const DORMANT_HUMANITY_2027 = DORMANT_FINAL_2027 - DORMANT_PROPOSAL_2027;

// 6번 섹션 사례 : 산정상 +3타 인상 2명의 2026-12-05 확정 시점 산정 기록. 사례 문단·비교 표의 수치 출처는 이 스냅샷 하나다.
// 산정 수치(가중평균 오버파·산출상 인상폭·한도 적용·Host 가중·시상보정)는 CASE_RAISE_2027 (p15 재산정, src/data/handicapPolicy.test.ts 픽스처와 같음),
// 26년 기준·27년 제안은 WHS_ROWS, 확정 시점 27년 기준은 결과 표와 같은 CONFIRMED_FINAL_2027(handicap/confirmed2027.ts)에서 읽는다.
// 실질 Net(= 가중평균 오버파 − 26년 기준)·목표 대비·이월분·확정 시점 인간미(= 확정값 − 27년 제안)·26년 대비는 여기서 계산한다.
// 인간미는 ⑧ 한도 적용 뒤에 더하므로 한도 밖이다. DB 현재값(cappedList)은 읽지 않는다 : 이후 관리자 수정·재산정이 있어도
// 한 문단 안 수치가 한쪽만 바뀌지 않게 "확정 시점 값"으로 남기고, 현재값은 1번 표가 맡는다.
const CASE_RAISE_2027 = {
  /** 목표 Net. 2번 산식 ⑤의 기준점 6.2 와 같다. */
  targetNet: 6.2,
  /** Host(최하위) 가중 횟수 최다 회원 (비교 기준). */
  hostTop: { name: '고영춘', host: 2 },
  members: [
    { name: '남정곤', over: 23.7, raise: 3, applied: 3, host: 1.5, award: 0.5 },
    { name: '정재욱', over: 27.6, raise: 3.89, applied: 3, host: 1.75, award: 0.49 },
  ],
} as const;
const RAISE_CASES = CASE_RAISE_2027.members.map((m) => {
  const w = WHS_ROWS.find((r) => r.name === m.name);
  const final = CONFIRMED_FINAL_2027[m.name];
  if (!w || final === undefined) throw new Error(`WHS_ROWS · CONFIRMED_FINAL_2027 에 ${m.name} 없음`);
  const net = m.over - w.std2026;
  return {
    ...m,
    std2026: w.std2026,
    proposal: w.std2027,
    humanity: final - w.std2027, final, change: final - w.std2026,
    net,
    vsTarget: net - CASE_RAISE_2027.targetNet,
    carry: m.raise - m.applied,
  };
});
/** 소수 둘째 자리 부호 표기 (+3.00, −2.40). */
function fmtSigned2(v: number): string {
  const s = Math.abs(v).toFixed(2);
  return v > 0 ? `+${s}` : v < 0 ? `\u2212${s}` : s;
}
/** 6번 접힌 제목 : "사례 : 산정상 +3타 인상 2명 설명 (남정곤 · 정재욱)". 섹션 주제(한도)의 사례라 산정 증감으로 부른다.
 *  산정 증감이 같으면 한 번만 적는다. 확정(인간미 반영) 결과는 본문 확정 줄이 맡는다.
 *  verdict : 본문 첫 줄 결론, limits : 한도 적용 세부, hosts·awards : 근거 목록 값. 모두 RAISE_CASES 에서 만든다. */
const RAISE_SUMMARY = (() => {
  const proposals = [...new Set(RAISE_CASES.map((c) => fmtSignedInt(c.proposal - c.std2026)))];
  return {
    names: RAISE_CASES.map((c) => c.name).join(' · '),
    proposals: proposals.join(' · '),
    verdict: RAISE_CASES.map((c) =>
      c.carry > 0
        ? `${c.name} ${fmtSigned2(c.raise)} 중 연 3타 한도로 ${fmtSigned2(c.applied)}만 적용`
        : `${c.name} ${fmtSigned2(c.raise)} 그대로 적용`
    ).join(' · '),
    limits: RAISE_CASES.map((c) =>
      c.carry > 0
        ? `${c.name} ${fmtSigned2(c.raise)} → ${fmtSigned2(c.applied)} (잔여분 ${c.carry.toFixed(2)} 는 2028년 산정에 이월)`
        : `${c.name} ${fmtSigned2(c.raise)} = 한도와 같아 그대로`
    ).join(' · '),
    hosts: RAISE_CASES.map((c) => c.host.toFixed(2)).join(' · '),
    awards: RAISE_CASES.map((c) => fmtSigned2(c.award)).join(' · '),
  };
})();
/** 26년 대비 변동 낱말. 6번 확정 줄에 쓴다. */
function changeWord(v: number): string {
  return v > 0 ? '인상' : v < 0 ? '인하' : '유지';
}
/** 정수 부호 표기 (+1, −1, 0). */
function fmtSignedInt(v: number): string {
  return v > 0 ? `+${v}` : v < 0 ? `\u2212${Math.abs(v)}` : '0';
}

// 좁은 화면(640px 미만)의 참고 표 상자는 가로 스크롤된다. Safari 는 스크롤 상자에 초점을 주지 않아
// 키보드로 넘친 열을 볼 수 없으므로, 실제로 넘칠 때만 tabindex·region·표 제목 이름을 붙인다.
// 넓은 화면이나 표가 다 들어가는 상자에는 붙이지 않아 탭 순서가 늘지 않는다. 접힌 섹션을 열면 크기가 바뀌어 다시 판정한다.
const scrollRegionObservers = new WeakMap<HTMLElement, ResizeObserver>();
function syncScrollRegion(el: HTMLElement): void {
  const overflowing = getComputedStyle(el).overflowX === 'auto' && el.scrollWidth > el.clientWidth + 1;
  if (overflowing) {
    const caption = el.querySelector('caption')?.textContent?.trim();
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', `${caption || '참고 표'} (가로 스크롤)`);
  } else {
    el.removeAttribute('tabindex');
    el.removeAttribute('role');
    el.removeAttribute('aria-label');
  }
}
const vScrollRegion: Directive<HTMLElement> = {
  mounted(el) {
    syncScrollRegion(el);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncScrollRegion(el));
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    scrollRegionObservers.set(el, ro);
  },
  updated(el) {
    syncScrollRegion(el);
  },
  beforeUnmount(el) {
    scrollRegionObservers.get(el)?.disconnect();
    scrollRegionObservers.delete(el);
  },
};

// 구장별 Course Rating · Slope (참고). 2027년 산정에는 미사용.
interface CourseRating {
  id: number;
  name: string;
  tee_box: string | null;
  par: number | null;
  course_rating: number | null;
  slope_rating: number | null;
  course_variant: string | null;
  rating_note: string | null;
}
const courseRatings = ref<CourseRating[]>([]);
const courseRatingsError = ref<string | null>(null);
const courseRatingsLoading = ref(true);
// 7번 섹션의 접힌 참고 표라 첫 화면 그리기를 막지 않도록 진입 직후가 아니라 브라우저가 한가할 때
// 미리 한 번 조회한다(인쇄 때 표가 비지 않도록). 그 전에 <details> 를 열거나 인쇄하면 그 자리에서 조회한다.
// 실패 후에는 "다시 시도" 버튼이 맡는다.
let courseRatingsRequested = false;
let courseRatingsIdle: number | undefined;
function requestCourseRatings(): void {
  if (courseRatingsRequested) return;
  courseRatingsRequested = true;
  void loadCourseRatings();
}
function onCourseRatingsToggle(e: Event): void {
  if ((e.currentTarget as HTMLDetailsElement).open) requestCourseRatings();
}
onMounted(() => {
  courseRatingsIdle =
    typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(requestCourseRatings, { timeout: 3000 })
      : window.setTimeout(requestCourseRatings, 1500);
});
onBeforeUnmount(() => {
  if (courseRatingsIdle === undefined) return;
  if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(courseRatingsIdle);
  else window.clearTimeout(courseRatingsIdle);
});

// 다시 시도 : 버튼 자리를 지킨 채 다시 읽는다. 성공하면 버튼이 사라지므로 초점을 새 표로 옮기고, 실패하면 버튼에 둔다.
const courseRatingsRetrying = ref(false);
const courseTableEl = ref<HTMLElement | null>(null);
async function retryCourseRatings(): Promise<void> {
  if (courseRatingsRetrying.value) return;
  courseRatingsRetrying.value = true;
  await loadCourseRatings();
  courseRatingsRetrying.value = false;
  if (!courseRatingsError.value) void nextTick(() => courseTableEl.value?.focus({ preventScroll: true }));
}

async function loadCourseRatings(): Promise<void> {
  courseRatingsLoading.value = true;
  courseRatingsError.value = null;
  const { data, error } = await supabase
    .from('golf_courses')
    .select('id, name, tee_box, par, course_rating, slope_rating, course_variant, rating_note')
    .not('course_rating', 'is', null)
    .order('name');
  courseRatingsLoading.value = false;
  if (error) {
    // 표시 줄 접두 "불러오기 실패 : "가 실패를 이미 말하므로 원인·조치만 남긴다.
    courseRatingsError.value = errorCause(describeError(error, '골프장 정보를 불러오지 못했음'));
    return;
  }
  courseRatings.value = (data ?? []).map((c) => ({
    ...c,
    course_rating: c.course_rating === null ? null : Number(c.course_rating),
  })) as CourseRating[];
}

// 결과 표 수정 중 하단 저장 줄의 실제 높이(px, 없거나 화면 밖이면 0). 표가 ResizeObserver·IntersectionObserver 로 재서 알려 준다.
// "읽던 곳으로" 알약을 그 위에 띄워 저장 버튼을 가리지 않게 한다 (문구 줄바꿈·글자 확대에도 맞는다).
const saveBarHeight = ref(0);
/** 결과 표가 알려 주는 확정(2026-12-05) 뒤 인간미 수정 요약. 제목 아래 한 줄에 쓴다. */
const confirmEdits = ref<{ count: number; latest: string | null }>({ count: 0, latest: null });

// 참조 버튼으로 다른 섹션에 간 뒤 읽던 자리로 돌아올 수단. 누른 버튼을 기억해 두었다가 되돌린다.
// 사용자가 손으로 스크롤해 그 자리로 돌아오면(복귀 지점이 화면 밖으로 나갔다가 다시 보이면) 버튼을 스스로 거둔다.
const returnEl = ref<HTMLElement | null>(null);
let returnObserver: IntersectionObserver | null = null;
/** 결과 표 상세 창에서 왔을 때 복귀하며 그 창을 같은 단계 위치로 다시 여는 함수. */
let returnReopen: (() => void) | null = null;

function clearReturn(): void {
  returnObserver?.disconnect();
  returnObserver = null;
  returnEl.value = null;
  returnReopen = null;
}

function setReturn(el: HTMLElement | null, reopen: (() => void) | null = null): void {
  clearReturn();
  if (!el) return;
  returnEl.value = el;
  returnReopen = reopen;
  if (typeof IntersectionObserver === 'undefined') return;
  let left = false;
  returnObserver = new IntersectionObserver(([entry]) => {
    if (!entry) return;
    if (!entry.isIntersecting) left = true;
    else if (left) clearReturn();
  });
  returnObserver.observe(el);
}

// 이동(부드러운 스크롤 포함)이 끝났다고 보는 시간. 이때 출발 버튼이 아직 화면 안이면 복귀할 곳이 없다.
const REF_SETTLE_MS = 900;
let refSettleTimer: ReturnType<typeof setTimeout> | undefined;
function goRef(targetId: string, e: Event): void {
  const from = e.currentTarget as HTMLElement;
  setReturn(from);
  openPolicySection(targetId);
  // 같은 섹션 몇 줄 아래처럼 가까운 참조는 출발 버튼이 계속 보여 알약이 남는다. 이동이 끝난 뒤에도 보이면 거둔다.
  clearTimeout(refSettleTimer);
  refSettleTimer = setTimeout(() => {
    if (returnEl.value !== from || !from.isConnected) return;
    const r = from.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) clearReturn();
  }, REF_SETTLE_MS);
}

// 목차에서의 이동은 읽던 자리가 없으므로 복귀 버튼을 남기지 않는다.
function goToc(targetId: string): void {
  clearReturn();
  openPolicySection(targetId);
}

// 결과 표 상세 창의 참조(산식 단계·휴면 안내문). 복귀 지점은 표가 넘겨 준 그 회원의 성명 버튼이고,
// 복귀할 때 상세 창을 보던 단계 위치로 다시 연다 (값과 산식 대조를 이어서 하게).
function onTableRefJump(targetId: string, returnTo: HTMLElement | null, reopen: (() => void) | null): void {
  setReturn(returnTo, reopen);
  openPolicySection(targetId);
}

/** "읽던 곳으로" 등장 안내 (상시 live 영역). 버튼이 문서 끝에 있어 Esc 단축을 함께 알린다. */
const RETURN_HINT = '읽던 곳으로 버튼 표시 · Esc 키로 복귀';

// 복귀 단축키 : 복귀 지점이 있을 때 Esc. 열린 모달·입력 칸·다른 처리가 Esc 를 먼저 쓰면 건드리지 않는다.
function onReturnKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.defaultPrevented || !returnEl.value) return;
  if (document.querySelector('[aria-modal="true"]')) return;
  const t = e.target as HTMLElement | null;
  if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
  e.preventDefault();
  goBack();
}
onMounted(() => document.addEventListener('keydown', onReturnKey));
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onReturnKey);
  clearTimeout(refSettleTimer);
});

function goBack(): void {
  const el = returnEl.value;
  const reopen = returnReopen;
  clearReturn();
  if (!el?.isConnected) return;
  // 창을 다시 여는 경우는 곧바로 창이 덮으므로 부드러운 스크롤 없이 바로 옮긴다 (스크롤 잠금과 겹치지 않게).
  const reduce = reopen !== null || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  // 성명 버튼에 먼저 포커스를 두면 다시 연 창을 닫을 때 포커스가 그 버튼으로 돌아간다.
  el.focus({ preventScroll: true });
  reopen?.();
}
</script>

<template>
  <div class="policy-page" :style="{ '--save-bar-h': `${saveBarHeight}px` }">
    <div class="container mx-auto px-4 max-w-5xl py-2 space-y-3">
      <header class="space-y-2">
        <h1 class="text-lg font-bold">27년 기준핸디 (확정)</h1>
        <p class="text-sm text-muted-foreground m-0">2026-12-05(토) 연말모임을 통해 확정된 핸디 · 2027년 1월 모임부터 적용</p>
        <!-- 확정 뒤 인간미를 고친 회원이 있으면 제목의 "(확정)"만 보고 확정 시점 값으로 읽지 않게 밝힌다. 값은 결과 표가 알려 준다.
             21차 : 머리말은 인원·최근 날짜 한 줄만. 1월 월간 핸디 안내는 표 아래 범례 한 곳에만 둔다(반복하면 주의 신호가 흐려진다). -->
        <p v-if="confirmEdits.count > 0" class="text-sm m-0">
          <strong>확정 후 수정</strong> : {{ confirmEdits.count }}명<template v-if="confirmEdits.latest"> (최근 {{ confirmEdits.latest }})</template>
        </p>
      </header>

      <!-- 목차 : 9개 섹션이 접혀 있어 어디에 무엇이 있는지 한 번에 보이지 않는다. 접어 두고 필요할 때 연다. -->
      <details class="policy-details policy-toc">
        <summary>목차 · 섹션 9개</summary>
        <nav aria-label="핸디 정책 목차">
          <ol class="policy-toc-list" role="list">
            <li v-for="t in TOC" :key="t.id">
              <button type="button" class="policy-toc-link" @click="goToc(t.id)">
                <span class="policy-toc-no" aria-hidden="true">{{ t.no }}</span>
                <span><span class="sr-only">{{ t.no }}번 </span>{{ t.title }}</span>
              </button>
            </li>
          </ol>
        </nav>
      </details>

      <PolicySection id="sec-results" no="1" title="회원별 산정결과" default-open>
        <HandicapResultsTable :formulas="FORMULA_TEXTS" :detail-formulas="DETAIL_FORMULA_TEXTS" @ref-jump="onTableRefJump" @save-bar-resize="saveBarHeight = $event" @confirm-edits="confirmEdits = $event" @capped-members="liveCapped = $event" />
      </PolicySection>

      <!-- 2번은 접어 둔다. 1번 표를 본 뒤 3~9번까지 스크롤이 길고, 표 상세 창의 산식 번호를 누르면 이 섹션이 열린다. -->
      <PolicySection id="sec-formula" no="2" title="산정 산식">
        <p class="policy-lead">기준핸디 산출 9단계. ①~⑧은 27년 제안, ⑨는 인간미를 더한 27년 기준(확정). 순서대로 대입하면 본인 결과 직접 확인 가능</p>
        <ol class="space-y-2 list-none p-0 m-0" role="list">
          <li v-for="(step, i) in FORMULA_STEPS" :id="`formula-step-${i + 1}`" :key="step.no" class="policy-card">
            <h3 class="policy-card-title"><span class="policy-step-no" aria-hidden="true">{{ step.no }}</span><span class="sr-only">{{ i + 1 }}단계 : </span>{{ step.name }}</h3>
            <pre class="policy-formula">{{ step.formula }}</pre>
            <p class="policy-note">
              <template v-if="step.ref">
                {{ step.note.split('{ref}')[0] }}<button type="button" class="policy-ref" @click="goRef(step.ref.id, $event)">{{ step.ref.label }}</button>{{ step.note.split('{ref}')[1] }}
              </template>
              <template v-else>{{ step.note }}</template>
            </p>
          </li>
        </ol>
      </PolicySection>

      <PolicySection id="sec-weights" no="3" title="구간 가중">
        <p class="policy-lead">최근 라운드일수록 가중을 높이고, 오래된 라운드일수록 가중을 낮춤</p>
        <div v-scroll-region class="policy-table-wrap">
          <table class="policy-table pp-fixed pp-center-all">
            <caption class="sr-only">구간별 기간과 가중</caption>
            <colgroup><col class="pp-w10" /><col class="pp-w28" /><col class="pp-w22" /><col class="pp-w40" /></colgroup>
            <thead>
              <tr>
                <th scope="col">구간</th>
                <th scope="col">기간</th>
                <th scope="col" class="num">가중</th>
                <th scope="col" class="pp-left">설명</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in WEIGHT_BANDS" :key="b.band + b.period">
                <th scope="row">{{ b.band }}</th>
                <td>{{ b.period }}</td>
                <td class="num">{{ padPct(b.weight) }}</td>
                <td class="pp-left">{{ b.desc }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <!-- 21차 : 회원 이름·수치는 정적 스냅샷이라 1번 표(DB 현재값)와 어긋나 보이지 않게 기준 시점을 먼저 밝힌다. -->
        <ul class="policy-list policy-list-note">
          <li><strong>기준 시점</strong> : 2026-12-05 확정 시점 기록</li>
          <li><strong>가중 라운드 3.00 이상</strong> : A구간(최근 7개월) 비중 모두 60.0% 이상, 최근 기량 중심 결과</li>
          <li><strong>3.00 미만</strong> : 손동현·이성남·신승민은 A구간 라운드 0~1회라 위 60.0% 비중 기준 적용 대상 아님</li>
          <li><strong>예시</strong> : 정기혁 가중 라운드 10.50 중 7.00(66.7%)이 A구간분</li>
        </ul>
      </PolicySection>

      <PolicySection id="sec-awards" no="4" title="시상 가중치">
        <div v-scroll-region class="policy-table-wrap">
          <table class="policy-table pp-fixed pp-center-all">
            <caption class="sr-only">시상별 계수와 의미</caption>
            <colgroup><col class="pp-w34" /><col class="pp-w33" /><col class="pp-w33" /></colgroup>
            <thead>
              <tr>
                <th scope="col">시상</th>
                <th scope="col" class="num">계수</th>
                <th scope="col" class="pp-left">의미</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in AWARDS" :key="a.name">
                <th scope="row">{{ a.name }}</th>
                <!-- 아래 예시 표의 계수 칸과 같은 부호색(+ 인상 빨강 · − 인하 파랑) -->
                <td class="num" :class="signClass(a.weight)">{{ a.weight }}</td>
                <td class="pp-left">{{ a.meaning }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="policy-note mt-2">
          <strong>부호 설명</strong> : 시상 횟수는 양수로 집계하고 위 계수가 핸디 증감 방향을 결정.
          성명을 눌러 여는 상세 창 ④의 「가중 시상 W · M · H」 값이 모두 양수인 것은 정상
        </p>
        <p class="policy-note">
          <strong>시상 원점수 계산</strong> : 시상 1건마다 <span class="font-mono">계수 × 그 날의 구간가중</span>을
          구해 전부 합산. 같은 Medalist라도 A구간(가중 1.00)이 C구간(가중 0.25)보다 4배 높게 반영
        </p>

        <details class="policy-details mt-3">
          <summary>예시 : 박영진 (시상 {{ AWARD_EXAMPLE.length }}건, 원점수 {{ AWARD_EXAMPLE_TOTAL }})</summary>
          <div v-scroll-region class="policy-table-wrap mt-2">
            <table class="policy-table pp-whs">
              <caption class="sr-only">박영진 시상 원점수 계산 예시</caption>
              <!-- 좁은 화면은 4열 : 계수는 시상 아래 캡션으로, 구간·가중은 한 칸으로 합친다. -->
              <thead>
                <tr>
                  <th scope="col">일자</th>
                  <th scope="col">시상</th>
                  <th scope="col" class="num pw-hide">계수</th>
                  <th scope="col" class="num pw-hide">구간</th>
                  <th scope="col" class="num pw-hide">가중</th>
                  <th scope="col" class="num pw-only-cell">구간 · 가중</th>
                  <th scope="col" class="num">계수 × 가중</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="e in AWARD_EXAMPLE" :key="e.date">
                  <th scope="row">{{ e.date }}</th>
                  <td>
                    {{ e.award }}
                    <small class="pw-only">계수 {{ e.coef }}</small>
                  </td>
                  <td class="num pw-hide" :class="signClass(e.coef)">{{ e.coef }}</td>
                  <td class="num pw-hide">{{ e.band }}</td>
                  <td class="num pw-hide">{{ e.wgt }}</td>
                  <td class="num pw-only-cell">{{ e.band }} · {{ e.wgt }}</td>
                  <td class="num" :class="signClass(e.prod)">{{ e.prod }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colspan="5" class="pw-hide">합계</th>
                  <th scope="row" colspan="3" class="pw-only-cell">합계</th>
                  <td class="num" :class="signClass(AWARD_EXAMPLE_TOTAL)">{{ AWARD_EXAMPLE_TOTAL }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </details>

        <div class="policy-card mt-3">
          <h3 class="policy-card-title">계수 6을 곱하는 이유</h3>
          <p class="policy-note m-0">
            원점수는 횟수 합계라 라운드가 많을수록 커짐. 가중 라운드로 나눠 1라운드당 값으로 바꾸면
            라운드 수와 무관해지나(박영진 −0.118) 값이 작아 핸디 영향 미미. 여기에 6을 곱해 타수 크기로
            환원(−0.71). 상수 6은 ±1.0타 한도에 과도하게 몰리지 않도록 조정한 값이며 기간을 뜻하지 않음
          </p>
          <div v-scroll-region class="policy-table-wrap mt-2">
            <table class="policy-table pp-whs">
              <caption class="sr-only">시상보정 상수별 한도 초과 인원과 판단</caption>
              <thead>
                <tr>
                  <th scope="col">상수</th>
                  <th scope="col" class="num">±1.0 한도 초과</th>
                  <th scope="col">판단</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in AWARD_CONSTANTS" :key="c.k">
                  <th scope="row">{{ c.k }}<span v-if="c.chosen" class="policy-flag policy-flag-ok">채택</span></th>
                  <td class="num num-ko">{{ c.over }}</td>
                  <td>{{ c.verdict }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </PolicySection>

      <PolicySection id="sec-attend" no="5" title="참석률 반영률">
        <p class="policy-note mt-0">
          <strong>참석률 분모</strong> : 2026년 중 해당 회원이 모임 명부에 등재된 횟수. 휴면 개시 이후 모임과
          명부 미등재 모임은 분모에서 제외
        </p>
        <ul class="policy-list">
          <li><strong>기준 시점</strong> : 2026-12-05 확정 시점 기록</li>
          <li>기본 : 분모 12 (13명)</li>
          <li>예외 : 이성남 분모 3 (2026-04 휴면)</li>
          <li>예외 : 박재현 분모 11 (2026-06-06 모임 명부 미등재)</li>
        </ul>
        <p class="policy-lead mt-3">
          <strong>변동폭의 반영률</strong> 방식 적용. 참석이 적으면 표본 부족으로 평균값을 그대로
          신뢰하기 어려움
        </p>
        <div v-scroll-region class="policy-table-wrap">
          <table class="policy-table pp-fixed pp-center-all">
            <caption class="sr-only">연간 참석률별 반영률</caption>
            <colgroup><col class="pp-w50" /><col class="pp-w50" /></colgroup>
            <thead>
              <tr>
                <th scope="col">연간 참석률</th>
                <th scope="col" class="num">반영률</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in ATTEND_RATES" :key="r.range">
                <th scope="row">{{ r.range }}</th>
                <td class="num">{{ padPct(r.rate) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="policy-note mt-2"><strong>참석률과 가중 라운드는 다른 값</strong></p>
        <ul class="policy-list policy-list-note">
          <li><strong>참석률</strong> : 2026년 중 명부 등재 모임 대비 비율</li>
          <li><strong>가중 라운드</strong> : 2025-07 ~ 2026-12 의 18개 모임에 구간가중을 적용한 값</li>
          <li><strong>예시</strong> : 남정곤 참석률 91.7%, 가중 라운드 9.00 (2025년 하반기 전부 불참)</li>
        </ul>
        <div class="policy-card mt-3">
          <h3 class="policy-card-title">표본 부족 보완 규칙</h3>
          <p class="policy-note m-0">
            가중 라운드 3.00 미만은 실질 3라운드 미달로 변동 한도를 ±1타로 축소. WHS 최소 산정 요건과 동일 기준.
            동결하지 않는 이유는 실제 기량과 핸디 차이가 큰 신규·복귀 회원 방치 방지
          </p>
        </div>
      </PolicySection>

      <PolicySection id="sec-limits" no="6" title="증감 한도">
        <div v-scroll-region class="policy-table-wrap">
          <table class="policy-table pp-fixed pp-center-all pp-limits">
            <caption class="sr-only">증감 한도</caption>
            <colgroup><col class="pp-w33" /><col class="pp-w33" /><col class="pp-w34" /></colgroup>
            <thead>
              <tr>
                <th scope="col">구분</th>
                <th scope="col" class="num">한도</th>
                <th scope="col" class="pp-left">사유</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in LIMITS" :key="l.kind">
                <th scope="row">{{ l.kind }}</th>
                <td class="num num-ko">{{ l.limit }}</td>
                <td class="pp-left">{{ l.reason }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="policy-note mt-2">
          한도 초과분은 2028년 산정에 이월. 2027년 한도 적용자 {{ cappedList.length }}명
        </p>
        <!-- 목록 값은 1번 표가 읽은 DB capped 행(cappedList). 표를 읽기 전·실패 때만 CAPPED_MEMBERS 스냅샷. -->
        <ul class="policy-list">
          <li v-for="m in cappedList" :key="m.name">
            <strong>{{ m.name }}</strong>
            <span class="policy-flag">한도 적용</span>
            산정 증감 <span class="font-mono" :class="signClass(m.before)">{{ m.before }}</span>
            → <span class="font-mono" :class="signClass(m.after)">{{ m.after }}</span>
            <span class="text-muted-foreground">({{ m.rule }})</span>
          </li>
        </ul>
        <!-- 계산 순서 : ⑦ 산정 증감 → ⑧ 한도 적용(27년 제안) → ⑨ 인간미 더함(27년 기준). 1번 표 "26년 대비"는 ⑨ 뒤 값이다. -->
        <p class="policy-note">
          <strong>인간미는 한도 적용 후 더함</strong> : 한도는 ⑦ → ⑧ 산정 증감에만 적용 · 1번 표 「26년 대비」는 인간미 포함 값이라 한도를 넘을 수 있음
        </p>

        <!-- 접힌 제목은 섹션 주제(한도)의 사례로 부른다. 확정(인간미 반영) 결과는 본문 첫 줄 한 곳에만 적는다. 값은 RAISE_CASES 에서 계산. -->
        <details class="policy-details mt-3">
          <summary>사례 : 산정상 {{ RAISE_SUMMARY.proposals }}타 인상 {{ RAISE_CASES.length }}명 설명 ({{ RAISE_SUMMARY.names }})</summary>
          <!-- 사례 수치 출처는 2026-12-05 확정 시점 스냅샷 하나 : 산정 수치 CASE_RAISE_2027, 26년 기준·27년 제안 WHS_ROWS,
               27년 기준 CONFIRMED_FINAL_2027 (마이그레이션 p17 검증 블록, 남정곤 18 → 16, 정재욱 21 → 17). DB 현재값(cappedList)은 읽지 않는다.
               결론 한 줄을 먼저 두고 세부 수치는 확정 줄·근거 표·목록으로 나눈다. 인간미 사유는 적지 않고 반영 사실만 적는다. -->
          <p class="policy-note">
            <strong>결론(2026-12-05 확정 시점 값)</strong> : {{ RAISE_SUMMARY.verdict }}
          </p>
          <p class="policy-note">
            <strong>27년 기준(2026-12-05 확정 시점)</strong> :
            <template v-for="(c, i) in RAISE_CASES" :key="c.name">{{ i > 0 ? ' · ' : '' }}{{ c.name }} <span class="font-mono">{{ c.final }}</span>
              (인간미 <span class="font-mono">{{ fmtSignedInt(c.humanity) }}</span>, 26년 대비 <span class="font-mono" :class="signClass(fmtSignedInt(c.change))">{{ fmtSignedInt(c.change) }}</span> {{ changeWord(c.change) }})</template>
            · 이후 수정분 포함 현재값은 1번 산정결과 표 기준
          </p>
          <div class="policy-card mt-3">
            <h3 class="policy-card-title">산정(27년 제안) 근거 · 인간미 반영 전</h3>
            <p class="policy-note">
              <strong>핸디 인상은 불이익이 아니라 혜택</strong> : 핸디가 커질수록 받는 타수 증가
            </p>
            <p class="policy-note">두 회원 모두 26년 기준핸디가 실제 기량보다 낮게 묶인 상태</p>
            <div v-scroll-region class="policy-table-wrap mt-2">
              <table class="policy-table pp-whs">
                <caption class="sr-only">{{ RAISE_SUMMARY.names }} 26년 기준과 실질 Net</caption>
                <thead>
                  <tr>
                    <th scope="col">성명</th>
                    <th scope="col" class="num">26년 기준</th>
                    <th scope="col" class="num">가중평균 오버파</th>
                    <th scope="col" class="num">실질 Net</th>
                    <th scope="col" class="num">목표 {{ CASE_RAISE_2027.targetNet }} 대비</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="c in RAISE_CASES" :key="c.name">
                    <th scope="row">{{ c.name }}</th>
                    <td class="num">{{ c.std2026 }}</td>
                    <td class="num">{{ c.over.toFixed(1) }}</td>
                    <td class="num">{{ c.net.toFixed(1) }}</td>
                    <td class="num num-ko" :class="{ 'pp-disadv': c.vsTarget > 0 }">{{ Math.abs(c.vsTarget).toFixed(1) }}타 {{ c.vsTarget > 0 ? '불리' : '유리' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ul class="policy-list policy-list-note">
              <li>
                <strong>한도 적용</strong> : {{ RAISE_SUMMARY.limits }}
              </li>
              <li>
                <strong>Host(최하위) 가중 횟수</strong> : 각각 {{ RAISE_SUMMARY.hosts }} 로 {{ CASE_RAISE_2027.hostTop.name }}({{ CASE_RAISE_2027.hostTop.host.toFixed(2) }}) 다음으로 많음 · 핸디 대비 고전했다는 뜻
              </li>
              <li>
                <strong>시상보정</strong> : 각각 {{ RAISE_SUMMARY.awards }} · 인상 방향으로 작용
              </li>
            </ul>
          </div>
        </details>
      </PolicySection>

      <PolicySection id="sec-course" no="7" title="코스 난이도 지수">
        <p class="policy-lead">
          동일 회원·동일 핸디 조건에서 특정 골프장 Net이 높으면 난이도 높은 골프장으로 판단.
          WHS의 PCC(당일 코스 상태 보정)와 동일 원리
        </p>
        <pre class="policy-formula">난이도지수 = 해당 골프장 평균 Net − 전체 평균 Net
가중적용치 = 난이도지수 × (모임 수 ÷ 4, 최대 1.0)   ※ 표본 적은 골프장은 영향 축소</pre>
        <p class="policy-note">산출 창 : 2025-07 ~ 2026-12</p>
        <div v-scroll-region class="policy-table-wrap mt-2">
          <table class="policy-table pp-fixed pp-center-all pp-course">
            <caption class="sr-only">골프장별 코스 난이도 지수</caption>
            <thead>
              <tr>
                <th scope="col" class="pc-name">골프장</th>
                <th scope="col" class="num pw-hide pc-par">Par</th>
                <th scope="col" class="num pc-mtg">모임</th>
                <th scope="col" class="num pc-rnd">라운드</th>
                <th scope="col" class="num pw-hide pc-over">스코어<wbr />(오버파)</th>
                <th scope="col" class="num pw-hide pc-net">평균 Net</th>
                <th scope="col" class="num pc-idx">난이도<wbr />지수</th>
                <th scope="col" class="num pc-app">가중<wbr />적용치</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in COURSE_DIFFICULTY" :key="c.name">
                <th scope="row">
                  {{ c.name }}
                  <small class="pw-only">Par {{ c.par }} · 오버파 {{ c.over }} · Net {{ c.net }}</small>
                </th>
                <td class="num pw-hide">{{ c.par }}</td>
                <td class="num">{{ c.meetings }}</td>
                <td class="num">{{ c.rounds }}</td>
                <td class="num pw-hide">{{ c.over }}</td>
                <td class="num pw-hide">{{ c.net }}</td>
                <td class="num">{{ c.index }}</td>
                <td class="num">{{ c.applied }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="policy-note mt-2">
          구눙굴리스 위주 회원과 리버사이드 위주 회원의 점수를 그대로 비교하면 2.1타 차이 발생. 이를 상쇄하는 장치
        </p>

        <details class="policy-details mt-3" @toggle="onCourseRatingsToggle">
          <summary>참고: 골프장별 Course Rating · Slope</summary>
          <p class="policy-note">
            2027년 산정 미사용. 2028년 WHS 전환 대비 수집값
          </p>
          <!-- 조회 중·실패 안내는 늘 있는 live 영역 안에서 문구만 바꾼다 (새로 생긴 live 영역 첫 문구를 놓치는 낭독기 대비).
               다시 시도 버튼은 영역 밖에 두고, 다시 불러오는 동안에도 자리를 지켜 초점을 잃지 않게 한다. -->
          <div role="status" aria-live="polite">
            <p v-if="courseRatingsLoading" class="policy-note">
              <span class="print:hidden">불러오는 중</span>
              <span class="hidden print:inline">참고 표 불러오기 전 인쇄됨 · 화면에서 표를 연 뒤 다시 인쇄</span>
            </p>
            <p v-else-if="courseRatingsError" class="policy-note">불러오기 실패 : {{ courseRatingsError }}</p>
          </div>
          <p v-if="courseRatingsError || courseRatingsRetrying" class="policy-note print:hidden">
            <button
              type="button"
              class="policy-link"
              :aria-disabled="courseRatingsRetrying || undefined"
              @click="retryCourseRatings"
            >{{ courseRatingsRetrying ? '다시 불러오는 중…' : '다시 시도' }}</button>
          </p>
          <template v-if="!courseRatingsLoading && !courseRatingsError">
            <p v-if="courseRatings.length === 0" class="policy-note">등록된 Course Rating 없음 · 2028년 WHS 전환 전 수집 예정</p>
            <div v-else v-scroll-region class="policy-table-wrap">
              <table ref="courseTableEl" tabindex="-1" class="policy-table pp-fixed pp-center-all pp-rating">
                <caption class="sr-only">골프장별 Course Rating · Slope</caption>
                <thead>
                  <tr>
                    <th scope="col" class="pr-name">골프장</th>
                    <th scope="col" class="num pr-tee">Tee</th>
                    <th scope="col" class="num pr-par">Par</th>
                    <th scope="col" class="num pr-cr">CR</th>
                    <th scope="col" class="num pr-slope">Slope</th>
                    <th scope="col" class="pw-hide pr-var">코스 구분</th>
                    <th scope="col" class="pw-hide pr-note">비고</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="c in courseRatings" :key="c.id">
                    <th scope="row">
                      {{ c.name }}
                      <small v-if="c.course_variant || c.rating_note" class="pw-only">
                        {{ [c.course_variant, c.rating_note].filter(Boolean).join(' · ') }}
                      </small>
                    </th>
                    <td class="num">{{ c.tee_box ?? '—' }}</td>
                    <td class="num">{{ c.par ?? '—' }}</td>
                    <td class="num">{{ c.course_rating?.toFixed(1) ?? '—' }}</td>
                    <td class="num">{{ c.slope_rating ?? '—' }}</td>
                    <td class="pw-hide pp-left">{{ c.course_variant ?? '—' }}</td>
                    <td class="pw-hide pp-left">{{ c.rating_note ?? '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </details>
      </PolicySection>

      <PolicySection id="sec-whs" no="8" title="참고: WHS Handicap Index 대조">
        <p class="policy-lead">외부 표준(WHS) 산출 결과와 기준핸디 비교 자료 · 2026-12-05 확정 시점 기록</p>
        <div v-scroll-region class="policy-table-wrap">
          <table class="policy-table pp-whs">
            <caption class="sr-only">WHS Handicap Index 와 기준핸디 대조</caption>
            <thead>
              <tr>
                <th scope="col">성명</th>
                <th scope="col" class="num">Handicap Index</th>
                <th scope="col" class="num">26년 기준</th>
                <th scope="col" class="num">27년 제안</th>
                <th scope="col" class="num pw-hide">차이 (26년 기준)</th>
                <th scope="col" class="num pw-hide">차이 (27년 제안)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="w in WHS_ROWS" :key="w.name">
                <th scope="row">{{ w.name }}</th>
                <td class="num">{{ w.index.toFixed(1) }}</td>
                <td class="num">
                  {{ w.std2026 }}
                  <small class="pw-only"><span class="pw-cap-base">Index 차</span> <span class="pw-cap-val">{{ fmtDiff(whsDiff(w.index, w.std2026)) }}</span></small>
                </td>
                <td class="num">
                  {{ w.std2027 }}
                  <small class="pw-only"><span class="pw-cap-base">Index 차</span> <span class="pw-cap-val">{{ fmtDiff(whsDiff(w.index, w.std2027)) }}</span></small>
                </td>
                <td class="num pw-hide">{{ fmtDiff(whsDiff(w.index, w.std2026)) }}</td>
                <td class="num pw-hide">{{ fmtDiff(whsDiff(w.index, w.std2027)) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">평균</th>
                <td class="num">{{ WHS_AVG.index.toFixed(1) }}</td>
                <td class="num">
                  {{ WHS_AVG.std2026.toFixed(1) }}
                  <small class="pw-only"><span class="pw-cap-base">Index 차</span> <span class="pw-cap-val">{{ fmtDiff(WHS_AVG.diff2026) }}</span></small>
                </td>
                <td class="num">
                  {{ WHS_AVG.std2027.toFixed(1) }}
                  <small class="pw-only"><span class="pw-cap-base">Index 차</span> <span class="pw-cap-val">{{ fmtDiff(WHS_AVG.diff2027) }}</span></small>
                </td>
                <td class="num pw-hide">{{ fmtDiff(WHS_AVG.diff2026) }}</td>
                <td class="num pw-hide">{{ fmtDiff(WHS_AVG.diff2027) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <ul class="policy-list policy-list-note">
          <li><strong>산출</strong> : 최근 20라운드 Score Differential(라운드별 핸디 환산 점수) 중 최저 8개 평균 (2026-12 모임까지)</li>
          <li>
            <strong>차이</strong> : Handicap Index − 기준핸디 · + 는 기준핸디가 Index 보다 낮게 잡힌 것(받는 타수 적음),
            − 는 높게 잡힌 것 · 1번 표 「26년 대비」의 빨강·파랑과 뜻이 달라 색 없이 부호만 표시
          </li>
          <li><strong>20라운드 미만</strong> : WHS 규칙 5.2a 표 적용 (남정곤 13라운드 최저 4개, 신승민 3라운드 최저 1개 − 2.0)</li>
          <li>
            <strong>평균 절대차</strong> : 26년 기준 {{ meanAbsDiff('std2026') }}타, 27년 제안 {{ meanAbsDiff('std2027') }}타
            (활동회원 {{ WHS_ROWS.length }}명 기준 · 27년 제안은 인간미 반영 전 산정값)
          </li>
          <li>휴면 {{ DORMANT_NAMES.length }}명({{ DORMANT_NAMES.join(' · ') }}) 포함 시 26년 기준 평균 절대차 {{ DORMANT_MEAN_ABS_DIFF_2026 }}타</li>
        </ul>
      </PolicySection>

      <PolicySection id="sec-schedule" no="9" title="적용 일정 · 유의사항">
        <ul class="policy-list policy-list-first">
          <li>2027년 1월 모임부터 적용</li>
          <li>
            조별 당월 핸디 ±1 규칙 현행 유지 (1등조 −1 / 2등조 +1). 본 기준은 연 1회 기준핸디 산정에만 적용
          </li>
          <li>손동현 · 신승민 : 2027년 상반기 성적 기준 7월 중간 재산정 검토</li>
          <li>이성남 : 휴면 중. 복귀 후 3회 참석 시 재산정 (<button type="button" class="policy-ref" @click="goRef('sec-dormant-note', $event)">아래 안내문</button> 참조)</li>
          <li>
            2028년부터 정식 WHS Handicap Index 전환 목표. 2027년 1월 모임부터 홀별 스코어 기록 필요
          </li>
        </ul>

        <div id="sec-dormant-note" class="policy-card mt-3">
          <h3 class="policy-card-title">이성남 회원 안내</h3>
          <ul class="policy-list policy-list-note m-0">
            <li><strong>현황</strong> : 2026년 4월부터 휴면 · 2026년 참석은 1 ~ 3월 중 2회, 가중 라운드 2.00</li>
            <li>
              <strong>산정</strong> : 산출상 인상폭 <strong>{{ fmtSigned2(DORMANT_RAISE_2027.raise) }}</strong> → 가중 라운드 3.00 미만이라 표본 부족 규칙으로
              <strong>{{ fmtSigned2(DORMANT_RAISE_2027.applied) }}</strong> 만 적용해 27년 제안 {{ DORMANT_PROPOSAL_2027 }} · 2회 기록만으로 6타 인상은 근거 부족
            </li>
            <li>
              <strong>적용</strong> : <strong>복귀 전까지 적용되지 않는 참고값</strong> · 복귀한 라운드부터 적용,
              복귀 후 3회 참석 시점에 그간 성적으로 재산정
            </li>
            <li>
              <strong>복귀 시 시작 핸디</strong> : 1번 표 27년 기준 값 (2026-12-05 확정 시점 <strong class="font-mono">{{ DORMANT_FINAL_2027 }}</strong> = 제안 {{ DORMANT_PROPOSAL_2027 }} + 인간미 <span class="font-mono">{{ fmtSignedInt(DORMANT_HUMANITY_2027) }}</span>) ·
              표에 남긴 이유는 이 값을 미리 알 수 있게
            </li>
          </ul>
        </div>
      </PolicySection>
      <!-- 참조로 이동한 뒤에만 보인다. 스크롤 영역 아래에 붙어 따라온다.
           래퍼는 화면 폭 전체 띠라 pointer-events 를 끄고 버튼만 켠다 (띠 아래 본문·표 행 탭을 가로채지 않게).
           DOM 끝이라 키보드로 닿기 멀어 Esc 단축을 두고, 등장 사실은 아래 상시 live 영역이 읽는다. -->
      <div v-if="returnEl" class="policy-return pointer-events-none sticky z-30 flex justify-end">
        <button
          type="button"
          class="pointer-events-auto min-h-11 rounded-full border border-primary bg-card px-4 text-sm font-medium hover:bg-muted"
          aria-keyshortcuts="Escape"
          @click="goBack"
        >읽던 곳으로</button>
      </div>
      <p class="sr-only" role="status" aria-live="polite">{{ returnEl ? RETURN_HINT : '' }}</p>
    </div>
  </div>
</template>

<style scoped>
/* 이 화면 전용 규칙. 결과 표와 함께 쓰는 표·배지·참조 버튼은 components/handicap/policy.css,
   섹션 상자·토글은 PolicySection.vue 가 가진다. 모두 @layer components 안에 두어
   mt-2·m-0 같은 Tailwind 유틸리티(@layer utilities)가 이 규칙보다 우선한다. */
@layer components {
  .policy-page {
    min-height: 100%;
    background: var(--background);
    color: var(--foreground);
    /* 한글을 단어 중간에서 끊지 않는다. 긴 덩어리는 overflow-wrap 이 마지막 방어선이다. */
    word-break: keep-all;
    overflow-wrap: break-word;
  }

  /* "읽던 곳으로" 알약. 결과 표 수정 중에는 하단 저장 줄(sticky bottom 0) 위로 올려 저장 버튼을 가리지 않는다.
     --save-bar-h 는 표가 잰 저장 줄 실제 높이(수정 중이 아니거나 저장 줄이 화면 밖이면 0px). */
  .policy-return {
    bottom: calc(var(--save-bar-h, 0px) + 0.75rem);
  }

  .policy-lead {
    margin: 0 0 0.75rem;
  }
  .policy-card {
    padding: 0.625rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--card);
    /* 상세 창의 단계 번호에서 건너왔을 때 카드 윗변이 화면 끝에 붙지 않게 한다. */
    scroll-margin-top: 0.75rem;
  }
  .policy-card-title {
    margin: 0 0 0.375rem;
    font-weight: 700;
  }
  .policy-step-no {
    margin-right: 0.375rem;
  }
  /* 산식은 한글이 대부분이라 고정폭(JetBrains Mono, 한글 글리프 없음) 대신 본문 글꼴에 고정폭 숫자를 쓴다.
     가로 스크롤 대신 줄바꿈을 허용한다 (모바일 우선). */
  .policy-formula {
    margin: 0;
    padding: 0.5rem 0.625rem;
    border-radius: calc(var(--radius) - 2px);
    background: var(--muted);
    font-family: var(--font-sans);
    font-variant-numeric: tabular-nums;
    font-size: 0.875rem;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  /* 표·수식 바로 아래의 설명은 각주로 보고 들여쓴다. */
  .policy-table-wrap ~ .policy-note,
  .policy-formula ~ .policy-note {
    padding-left: 0.625rem;
  }

  /* 좁은 화면에서 폭을 넘는 참고 표는 잘리지 않고 가로로 밀리게 한다 (화면 전용).
     실제로 넘칠 때만 v-scroll-region 이 tabindex·role·이름을 붙여 키보드로 밀 수 있게 한다(초점 링은 전역 :focus-visible). */
  @media (max-width: 639px) {
    .policy-table-wrap {
      overflow-x: auto;
    }
  }

  .policy-table.pp-whs th,
  .policy-table.pp-whs td {
    padding-left: 0.4rem;
    padding-right: 0.4rem;
  }
  /* 합계·평균 줄 바탕은 머리글과 같은 --muted. 차이 값은 본문 잉크라 대비 걱정 없음. */
  .policy-table.pp-whs tfoot th,
  .policy-table.pp-whs tfoot td {
    background: var(--muted);
    border-top: 1px solid var(--border);
    font-weight: 700;
  }
  .policy-table.pp-whs thead th.num {
    white-space: normal;
  }
  /* 375px 표 보정. 가로 스크롤 대신 넘치는 열은 숨기고 값은 캡션으로 합친다. */
  /* 좁은 화면 보조 줄은 캡션 규격(13px·400·흐린 잉크)으로 본 값보다 한 단계 낮춘다. 결과 표 .pp-sm-cap 과 같은 크기·색.
     WHS 차이 값은 증감과 뜻이 달라 부호색을 쓰지 않고 본문 잉크 600 으로만 올린다. */
  .pw-only {
    display: block;
    margin-top: 0.125rem;
    font-family: var(--font-sans);
    font-size: 0.8125rem;
    font-weight: 400;
    line-height: 1.25;
    color: var(--muted-foreground);
  }
  /* WHS 표 보조 줄 : 숨은 차이 열의 비교 기준(Index − 기준핸디)을 값 앞에 붙인다. 결과 표 .pp-sm-cap 과 같은 구조로
     기준은 흐린 400, 값은 본문 잉크 600. 각자 한 덩어리로 줄바꿈한다. 기준 없는 ±값은 핸디 증감으로 읽힌다. */
  .pw-cap-base,
  .pw-cap-val {
    white-space: nowrap;
  }
  .pw-cap-val {
    color: var(--foreground);
    font-weight: 600;
  }
  .pw-only-cell {
    display: table-cell;
  }
  .pw-hide {
    display: none;
  }
  @media (min-width: 640px) {
    .pw-only,
    .pw-only-cell {
      display: none;
    }
    .pw-hide {
      display: table-cell;
    }
  }
  @media (max-width: 639px) {
    .policy-table.pp-whs th,
    .policy-table.pp-whs td {
      padding: 0.3rem 0.2rem;
    }
    .policy-table.pp-whs thead th {
      white-space: normal;
      line-height: 1.25;
    }
    .policy-table.pp-whs .policy-flag {
      margin: 0 0 0 0.25rem;
      padding: 0 0.25rem;
    }
    /* 성명·날짜처럼 줄바꿈하면 읽기 어려운 첫 열은 한 줄로 유지한다. */
    .policy-table.pp-whs tbody th,
    .policy-table.pp-whs tfoot th {
      min-width: 4.5rem;
      white-space: nowrap;
    }
    .policy-table.pp-fixed td,
    .policy-table.pp-fixed th {
      padding-left: 0.375rem;
      padding-right: 0.375rem;
    }
    /* 증감 한도 : 사유 문장이 세로로 쪼개지지 않게 좁은 화면에서만 사유 열을 넓힌다 (아래 열 폭 규칙과 같은 선택자 세기). */
    .policy-table.pp-limits col:nth-child(1) {
      width: 28%;
    }
    .policy-table.pp-limits col:nth-child(2) {
      width: 17%;
    }
    .policy-table.pp-limits col:nth-child(3) {
      width: 55%;
    }
  }
  /* 열 폭을 colgroup 비율로 고정한다 (내용 길이에 따라 열이 쏠리지 않게). 폭은 인라인 style 대신 아래 클래스 한 곳에서 정한다. */
  .policy-table.pp-fixed {
    table-layout: fixed;
  }
  .pp-w10 { width: 10%; }
  .pp-w22 { width: 22%; }
  .pp-w28 { width: 28%; }
  .pp-w33 { width: 33%; }
  .pp-w34 { width: 34%; }
  .pp-w40 { width: 40%; }
  .pp-w50 { width: 50%; }
  /* 숫자·짧은 코드 열은 가운데 정렬한다. 두세 줄로 접히는 문장 열(설명·의미·사유)은 pp-left 로 왼쪽에 둔다.
     행 아래 설명(colspan 행)은 왼쪽 그대로 둔다. */
  .policy-table.pp-center-all th,
  .policy-table.pp-center-all td:not([colspan]) {
    text-align: center;
  }
  .policy-table.pp-center-all th.pp-left,
  .policy-table.pp-center-all td.pp-left {
    text-align: left;
  }
  .policy-table.pp-course th,
  .policy-table.pp-course td {
    padding-left: 0.25rem;
    padding-right: 0.25rem;
  }
  /* 열 폭 : 숨기는 열은 colgroup 으로 맞추면 열이 밀리므로 머리글 셀에 폭을 준다. 좁은 화면 6열 / 넓은 화면 8열. */
  .pp-course .pc-name { width: 31%; }
  .pp-course .pc-mtg { width: 14%; }
  .pp-course .pc-rnd { width: 14%; }
  .pp-course .pc-net { width: 14%; }
  .pp-course .pc-idx { width: 20%; }
  .pp-course .pc-app { width: 21%; }
  .pp-rating .pr-name { width: 30%; }
  .pp-rating .pr-tee { width: 22%; }
  .pp-rating .pr-par { width: 14%; }
  .pp-rating .pr-cr { width: 16%; }
  .pp-rating .pr-slope { width: 18%; }
  @media (min-width: 640px) {
    .pp-course .pc-name { width: 16%; }
    .pp-course .pc-par { width: 8%; }
    .pp-course .pc-mtg { width: 9%; }
    .pp-course .pc-rnd { width: 10%; }
    .pp-course .pc-over { width: 13%; }
    .pp-course .pc-net { width: 13%; }
    .pp-course .pc-idx { width: 15%; }
    .pp-course .pc-app { width: 16%; }
    .pp-rating .pr-name { width: 20%; }
    .pp-rating .pr-tee { width: 10%; }
    .pp-rating .pr-par { width: 8%; }
    .pp-rating .pr-cr { width: 9%; }
    .pp-rating .pr-slope { width: 9%; }
    .pp-rating .pr-var { width: 16%; }
    .pp-rating .pr-note { width: 28%; }
  }

  .policy-list {
    margin: 0.5rem 0 0;
    padding-left: 1.1rem;
    list-style: disc;
    font-size: 0.875rem;
  }
  .policy-list-first {
    margin-top: 0;
  }
  /* 표 아래 각주 목록 : 본문 목록보다 한 단계 흐리게 둔다. */
  .policy-list-note {
    color: var(--muted-foreground);
  }
  .policy-list-note strong {
    color: var(--foreground);
  }
  .policy-list li + li {
    margin-top: 0.25rem;
  }
  /* 채택 배지는 긍정 의미라 한도(빨강)와 구분해 기본 초록으로 둔다. */
  .policy-flag.policy-flag-ok {
    border-color: var(--primary);
    color: var(--primary);
  }
  /* "N타 불리" 칸은 인상(유리, 빨강)과 뜻이 달라 색 없이 굵은 글자로만 둔다. */
  .pp-disadv {
    font-weight: 700;
  }
  .policy-details {
    border: 1px solid var(--border);
    border-radius: calc(var(--radius) - 2px);
    padding: 0 0.75rem;
    background: var(--card);
  }
  .policy-details[open] {
    padding-bottom: 0.625rem;
  }
  .policy-details summary {
    /* list-item 을 유지해 펼침 마커(▶)를 살리고, 세로 여백으로 44px 를 채운다. */
    padding-block: 0.75rem;
    cursor: pointer;
    font-weight: 700;
  }
  .policy-link {
    position: relative;
    margin-left: 0.375rem;
    text-decoration: underline;
    cursor: pointer;
  }
  /* 줄 높이를 키우지 않고 눌리는 범위만 세로 44px 로 넓힌다. */
  .policy-link::after {
    content: '';
    position: absolute;
    inset: -0.75rem -0.25rem;
  }

  /* 목차 : 좁은 화면 한 줄에 하나, 640px 이상 두 칸. 항목마다 44px 높이. */
  .policy-toc-list {
    display: grid;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  @media (min-width: 640px) {
    .policy-toc-list {
      grid-template-columns: 1fr 1fr;
      column-gap: 1rem;
    }
  }
  .policy-toc-link {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    min-height: 2.75rem;
    padding: 0 0.25rem;
    border-radius: calc(var(--radius) - 4px);
    font-size: 0.875rem;
    text-align: left;
    cursor: pointer;
  }
  .policy-toc-link:hover {
    background: var(--muted);
  }
  /* hover 바탕(--muted) 위 --primary 번호는 4.48:1 이라 AA 미달. 상세 창 번호(.hds-no:hover)처럼 진한 초록으로 바꾼다. */
  .policy-toc-link:hover .policy-toc-no {
    border-color: var(--primary-strong);
    color: var(--primary-strong);
  }
  .policy-toc-link:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: -2px;
  }
  .policy-toc-no {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border: 1px solid var(--primary);
    border-radius: 999px;
    color: var(--primary);
    font-size: 0.8125rem;
    font-weight: 700;
  }
}

/* 인쇄 : 접힌 참고 내용도 펼쳐 낸다. */
@media print {
  /* 종이는 흰색이다. 어두운 테마에서 인쇄해도 화면 바탕 토큰(--background)이 종이에 찍히지 않게 흰색을 고정한다(토큰 예외). */
  .policy-page {
    background: #fff;
  }
  .policy-details > :not(summary) {
    display: block;
  }
  .policy-toc,
  .policy-return {
    display: none;
  }
}
</style>
