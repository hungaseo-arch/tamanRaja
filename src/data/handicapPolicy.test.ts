// 「27년 기준핸디 (안)」 데이터·문구 정합성 검증.
//
// 산식의 정본은 작업지시서(2026-11-08, 개정판)다. 값은 그 산식을 2026-12 모임까지 넓혀 다시 산출한
// p15 마이그레이션 값이다 (작업지시서 표는 2026-11 까지). 이 파일은 그 값을 픽스처로 들고,
//  1) DB 에 적재하는 마이그레이션 SQL(시드 + p12 갱신 + p15 재산정)이 픽스처와 일치하는지,
//  2) 픽스처의 값끼리 산식 관계가 맞는지,
//  3) 페이지에 하드코딩된 표·문구가 픽스처와 일치하는지,
//  4) 화면에 금지 용어가 없고 섹션 번호 참조가 실제 번호와 맞는지
// 를 확인한다. 산정값을 바꿀 때는 픽스처와 마이그레이션을 함께 고치고 이 테스트를 돌린다.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Page from '@/pages/HandicapPolicy.vue';

// 이 테스트는 화면 문구만 본다. 실제 클라이언트는 .env(VITE_SUPABASE_*) 없이는 만들어지지 않으므로
// (.env 없는 새 클론·CI 에서 실패) 가짜로 대체한다.
vi.mock('@/lib/supabase', () => ({ supabase: {} }));

// 페이지가 결과표(useAuth → session.ts)를 통해 localStorage/sessionStorage 를 모듈 로드 시점에 읽는다.
// Node 테스트 환경의 localStorage 는 getItem 이 없는 껍데기라, import 보다 먼저(vi.hoisted) 메모리 구현으로 대체한다.
vi.hoisted(() => {
  const memory = (): Storage => {
    const m = new Map<string, string>();
    return {
      get length() { return m.size; },
      clear: () => m.clear(),
      getItem: (k) => m.get(k) ?? null,
      key: (i) => [...m.keys()][i] ?? null,
      removeItem: (k) => void m.delete(k),
      setItem: (k, v) => void m.set(k, String(v)),
    };
  };
  globalThis.localStorage = memory();
  globalThis.sessionStorage = memory();
});

const ROOT = resolve(__dirname, '../..');
const read = (p: string): string => readFileSync(resolve(ROOT, p), 'utf8');
const MINUS = '−';

interface Row {
  prev: number; std: number; wSum: number; wAvg: number;
  a: number | null; b: number | null; c: number | null;
  award: number; calc: number; rate: number; apply: number;
  raw: number; final: number; capped: boolean; low: boolean;
}

// p15 재산정값 (2025-07 ~ 2026-12, 증감은 소수 둘째 자리).
const EXPECTED: Record<string, Row> = {
  박영진: { prev: 10, std: 8, wSum: 9.5, wAvg: 15.4, a: 15.0, b: 14.7, c: 18.0, award: -0.71, calc: 8.5, rate: 83.3, apply: 1.0, raw: -1.51, final: -1.51, capped: false, low: false },
  정인원: { prev: 12, std: 10, wSum: 7.5, wAvg: 17.0, a: 16.3, b: 24.2, c: 17.4, award: -1.0, calc: 9.8, rate: 58.3, apply: 0.7, raw: -1.54, final: -1.54, capped: false, low: false },
  박재현: { prev: 11, std: 10, wSum: 8.0, wAvg: 16.7, a: 16.3, b: 19.0, c: 15.8, award: -0.28, calc: 10.2, rate: 90.9, apply: 1.0, raw: -0.78, final: -0.78, capped: false, low: false },
  서종환: { prev: 13, std: 11, wSum: 10.0, wAvg: 17.4, a: 17.2, b: 15.7, c: 20.8, award: -0.6, calc: 10.6, rate: 91.7, apply: 1.0, raw: -2.4, final: -2.0, capped: true, low: false },
  김재헌: { prev: 14, std: 13, wSum: 9.0, wAvg: 19.8, a: 19.4, b: 21.5, c: 18.9, award: -0.46, calc: 13.1, rate: 83.3, apply: 1.0, raw: -0.86, final: -0.86, capped: false, low: false },
  유영보: { prev: 15, std: 13, wSum: 10.5, wAvg: 19.6, a: 19.9, b: 18.1, c: 20.9, award: -0.29, calc: 13.1, rate: 100.0, apply: 1.0, raw: -1.89, final: -1.89, capped: false, low: false },
  장효익: { prev: 14, std: 16, wSum: 9.75, wAvg: 21.7, a: 21.6, b: 22.5, c: 21.3, award: 0.0, calc: 15.5, rate: 83.3, apply: 1.0, raw: 1.5, final: 1.5, capped: false, low: false },
  고영춘: { prev: 17, std: 17, wSum: 9.75, wAvg: 23.3, a: 24.6, b: 19.3, c: 21.7, award: 0.38, calc: 17.5, rate: 91.7, apply: 1.0, raw: 0.48, final: 0.48, capped: false, low: false },
  남정곤: { prev: 15, std: 18, wSum: 9.0, wAvg: 23.7, a: 23.5, b: 24.2, c: null, award: 0.5, calc: 18.0, rate: 91.7, apply: 1.0, raw: 3.0, final: 3.0, capped: false, low: false },
  조학영: { prev: 19, std: 19, wSum: 9.5, wAvg: 25.2, a: 25.5, b: 23.6, c: 26.1, award: -0.16, calc: 18.8, rate: 83.3, apply: 1.0, raw: -0.16, final: -0.16, capped: false, low: false },
  정기혁: { prev: 20, std: 20, wSum: 10.5, wAvg: 26.1, a: 25.5, b: 27.2, c: 27.1, award: -0.07, calc: 19.8, rate: 91.7, apply: 1.0, raw: -0.17, final: -0.17, capped: false, low: false },
  정재욱: { prev: 18, std: 21, wSum: 10.75, wAvg: 27.6, a: 28.3, b: 24.9, c: 28.9, award: 0.49, calc: 21.9, rate: 100.0, apply: 1.0, raw: 3.89, final: 3.0, capped: true, low: false },
  손동현: { prev: 24, std: 24, wSum: 2.5, wAvg: 29.7, a: null, b: 29.0, c: 32.5, award: 0.0, calc: 23.5, rate: 41.7, apply: 0.5, raw: -0.25, final: -0.25, capped: false, low: true },
  신승민: { prev: 24, std: 25, wSum: 2.0, wAvg: 34.6, a: 36.2, b: 33.0, c: null, award: 0.0, calc: 28.4, rate: 25.0, apply: 0.5, raw: 2.2, final: 1.0, capped: true, low: true },
  이성남: { prev: 26, std: 27, wSum: 2.0, wAvg: 40.2, a: null, b: 44.0, c: 36.5, award: 0.75, calc: 34.8, rate: 66.7, apply: 0.7, raw: 6.12, final: 1.0, capped: true, low: true },
};
const NAMES = Object.keys(EXPECTED);

const num = (s: string): number | null => (s.startsWith('null') ? null : Number(s));

/** 시드 SQL 의 2027 행을 읽고, p12 의 증감 갱신값(둘째 자리)과 p15 재산정값을 차례로 덮어쓴다. */
function loadMigrationRows(): Record<string, Row> {
  const seed = read('supabase/migrations/20261108000200_p10_handicap_annual_seed.sql');
  const re =
    /\('(\S+?)', (\d+), (\d+), ([\d.]+), (null::numeric|[\d.]+), (null::numeric|[\d.]+), (null::numeric|[\d.]+), (null::numeric|[\d.]+), (-?[\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), (-?[\d.]+), (-?[\d.]+), (true|false), (true|false),/g;
  const toRow = (m: RegExpMatchArray): Row => ({
    prev: Number(m[2]), std: Number(m[3]), wSum: Number(m[4]), wAvg: num(m[5]) as number,
    a: num(m[6]), b: num(m[7]), c: num(m[8]), award: Number(m[9]), calc: Number(m[10]),
    rate: Number(m[11]), apply: Number(m[12]), raw: Number(m[13]), final: Number(m[14]),
    capped: m[15] === 'true', low: m[16] === 'true',
  });
  const rows: Record<string, Row> = {};
  for (const m of seed.matchAll(re)) rows[m[1]] = toRow(m);
  const p12 = read('supabase/migrations/20261108000600_p12_handicap_delta_2dp_and_2025_year_end.sql');
  const upd = p12.split('as v(name, raw, final)')[0];
  for (const m of upd.matchAll(/\('(\S+)',\s+(-?[\d.]+),\s+(-?[\d.]+)\)/g)) {
    rows[m[1]].raw = Number(m[2]);
    rows[m[1]].final = Number(m[3]);
  }
  const p15 = read('supabase/migrations/20261205000100_p15_handicap_2027_with_december.sql');
  let n15 = 0;
  for (const m of p15.matchAll(re)) {
    rows[m[1]] = toRow(m);
    n15 += 1;
  }
  if (n15 !== 15) throw new Error(`p15 행 수 ${n15}`);
  return rows;
}

describe('마이그레이션 SQL 과 작업지시서 표', () => {
  const rows = loadMigrationRows();

  it('15명 전원이 적재된다', () => {
    expect(Object.keys(rows).sort()).toEqual([...NAMES].sort());
  });

  it.each(NAMES)('%s: 시드(+p12 증감 갱신, p15 재산정)가 픽스처와 전 항목 일치', (name) => {
    expect(rows[name]).toEqual(EXPECTED[name]);
  });

  it('핸디 총합은 2026·2027 모두 252 (중립)', () => {
    const vals = Object.values(rows);
    expect(vals.reduce((s, r) => s + r.prev, 0)).toBe(252);
    expect(vals.reduce((s, r) => s + r.std, 0)).toBe(252);
  });

  it('2025 기준(연말) 기대값 13명이 p12 검증 블록과 같다', () => {
    const p12 = read('supabase/migrations/20261108000600_p12_handicap_delta_2dp_and_2025_year_end.sql');
    const expected2025: Record<string, number> = {
      이성남: 22, 정재욱: 12, 박영진: 9, 정인원: 10, 박재현: 9, 손동현: 21,
      정기혁: 15, 유영보: 12, 김재헌: 15, 고영춘: 16, 조학영: 14, 장효익: 13, 서종환: 14,
    };
    const block = p12.slice(p12.indexOf("('이성남', 22)"));
    const found: Record<string, number> = {};
    for (const m of block.matchAll(/\('(\S+)', (\d+)\)/g)) found[m[1]] = Number(m[2]);
    expect(found).toEqual(expected2025);
    expect(p12).toContain("mh.year_month = '2025-12'");
  });
});

describe('산정값끼리의 산식 관계', () => {
  it.each(NAMES)('%s', (name) => {
    const r = EXPECTED[name];
    // ⑥ 산출핸디 = 가중평균 오버파 − 6.2 + 시상보정
    expect(Math.abs(r.wAvg - 6.2 + r.award - r.calc)).toBeLessThanOrEqual(0.06);
    // ⑦ 증감 = (산출핸디 − 전년 기준) × 참석률 반영률
    expect(Math.abs((r.calc - r.prev) * r.apply - r.raw)).toBeLessThanOrEqual(0.06);
    // 참석률 반영률 구간: 80 이상 1.00 / 50~80 0.70 / 50 미만 0.50
    expect(r.apply).toBe(r.rate >= 80 ? 1 : r.rate >= 50 ? 0.7 : 0.5);
    // 표본 부족: 가중 라운드 3.00 미만
    expect(r.low).toBe(r.wSum < 3);
    // 한도: 표본 부족 ±1, 그 외 인하 −2 / 인상 +3
    const [lo, hi] = r.low ? [-1, 1] : [-2, 3];
    expect(r.final).toBeCloseTo(Math.max(lo, Math.min(hi, r.raw)), 2);
    expect(r.capped).toBe(r.raw < lo || r.raw > hi);
    // ⑧ 2027 기준 = 전년 기준 + 증감 (0.5 는 올림). 증감을 둘째 자리로 두는 이유 (고영춘 16.49 → 16)
    expect(Math.floor(r.prev + r.final + 0.5 + 1e-9)).toBe(r.std);
    // 가중 라운드는 전 모임 참석 시 11.00 이 상한 (A 7 + B 2.5 + C 1.5)
    expect(r.wSum).toBeLessThanOrEqual(11);
    // 시상보정은 ±1.0 한도
    expect(Math.abs(r.award)).toBeLessThanOrEqual(1);
  });

  it('남정곤 +3.00 은 한도와 같아 한도 적용자가 아니고 18 이 된다 (가중평균 23.65 → 23.7)', () => {
    expect(EXPECTED.남정곤.capped).toBe(false);
    expect(EXPECTED.남정곤.raw).toBe(3);
    expect(Math.floor(15 + EXPECTED.남정곤.final + 0.5)).toBe(18);
  });
});

// ── 페이지 소스의 하드코딩 값 ────────────────────────────────────────────────
const pageSrc = read('src/pages/HandicapPolicy.vue');
function block(name: string): string {
  const m = pageSrc.match(new RegExp(`const ${name} = \\[(.*?)\\n\\];`, 's'));
  if (!m) throw new Error(`${name} 상수를 찾지 못함`);
  return m[1];
}

describe('페이지 상수와 작업지시서', () => {
  it('구간 가중 A100 / B50 / C25 / 미반영 0', () => {
    const got = [...block('WEIGHT_BANDS').matchAll(/band: '(.+?)', period: '(.+?)', weight: '(.+?)'/g)].map((m) => [m[1], m[2], m[3]]);
    expect(got).toEqual([
      ['A', '2026-06 ~ 2026-12', '100.0%'],
      ['B', '2026-01 ~ 2026-05', '50.0%'],
      ['C', '2025-07 ~ 2025-12', '25.0%'],
      ['—', '2025-06 이전', '0.0%'],
    ]);
  });

  it('시상 계수 Winner −0.50 / Medalist −0.25 / Host +0.50', () => {
    const got = [...block('AWARDS').matchAll(/name: '(.+?)', weight: '(.+?)'/g)].map((m) => [m[1], m[2]]);
    expect(got).toEqual([['Winner', `${MINUS}0.50`], ['Medalist', `${MINUS}0.25`], ['Host', '+0.50']]);
  });

  it('참석률 반영률 3구간', () => {
    const got = [...block('ATTEND_RATES').matchAll(/range: '(.+?)', rate: '(.+?)'/g)].map((m) => [m[1], m[2]]);
    expect(got).toEqual([['80.0% 이상', '100.0%'], ['50.0 ~ 80.0%', '70.0%'], ['50.0% 미만', '50.0%']]);
  });

  it('증감 한도 인하 2타 / 인상 3타 / 표본 부족 ±1타', () => {
    const got = [...block('LIMITS').matchAll(/kind: '(.+?)', limit: '(.+?)'/g)].map((m) => [m[1], m[2]]);
    expect(got).toEqual([['인하 (핸디↓, 불리)', '연 2타'], ['인상 (핸디↑, 유리)', '연 3타'], ['표본 부족 시', '±1타']]);
  });

  it('한도 적용자 4명이 픽스처의 capped 행과 같다 (둘째 자리)', () => {
    const fmt = (v: number): string => (v > 0 ? '+' : v < 0 ? MINUS : '') + Math.abs(v).toFixed(2);
    const got = [...block('CAPPED_MEMBERS').matchAll(/name: '(.+?)', before: '(.+?)', after: '(.+?)'/g)].map((m) => [m[1], m[2], m[3]]);
    const want = NAMES.filter((n) => EXPECTED[n].capped).map((n) => [n, fmt(EXPECTED[n].raw), fmt(EXPECTED[n].final)]);
    expect(got.sort()).toEqual(want.sort());
    expect(got).toHaveLength(4);
  });

  it('코스 난이도 8행: p15 산출값, 전체 평균 Net 일정, 가중적용치 = 지수 × min(모임÷4, 1)', () => {
    const rows = [...block('COURSE_DIFFICULTY').matchAll(/name: '(.+?)', par: (\d+), meetings: (\d+), rounds: (\d+), over: '(.+?)', net: '(.+?)', index: '(.+?)', applied: '(.+?)'/g)];
    expect(rows.map((m) => [m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]])).toEqual([
      ['리버사이드', '72', '1', '12', '24.4', '11.0', '+3.7', '+0.9'],
      ['센툴하일랜드', '72', '2', '22', '23.8', '8.5', '+1.2', '+0.6'],
      ['자고라위', '72', '5', '57', '22.4', '7.8', '+0.5', '+0.5'],
      ['레인보우', '72', '3', '25', '23.2', '7.5', '+0.2', '+0.2'],
      ['로얄 자카르타', '72', '1', '12', '21.7', '6.8', `${MINUS}0.4`, `${MINUS}0.1`],
      ['구눙굴리스', '72', '4', '47', '21.8', '6.0', `${MINUS}1.2`, `${MINUS}1.2`],
      ['끄다똔', '72', '1', '8', '18.1', '5.1', `${MINUS}2.1`, `${MINUS}0.5`],
      ['보고라야', '71', '1', '10', '20.1', '4.4', `${MINUS}2.9`, `${MINUS}0.7`],
    ]);
    const parse = (s: string): number => Number(s.replace(MINUS, '-'));
    const overall = rows.map((m) => Number(m[6]) - parse(m[7]));
    // Net·지수가 각각 첫째 자리 반올림이라 차는 최대 0.1 (실제 전체 평균 Net 7.26)
    expect(Math.max(...overall) - Math.min(...overall)).toBeLessThan(0.11);
    for (const m of rows) {
      expect(Math.abs(parse(m[7]) * Math.min(Number(m[3]) / 4, 1) - parse(m[8]))).toBeLessThanOrEqual(0.051);
    }
  });

  it('WHS 대조 14명: 2026 기준·2027 제안(산정값)이 픽스처와 같다', () => {
    const got = [...block('WHS_ROWS').matchAll(/name: '(.+?)', index: ([\d.]+), std2026: (\d+), std2027: (\d+)/g)];
    expect(got).toHaveLength(14);
    for (const m of got) {
      expect(EXPECTED[m[1]], m[1]).toBeDefined();
      expect(Number(m[3]), `${m[1]} 2026`).toBe(EXPECTED[m[1]].prev);
      expect(Number(m[4]), `${m[1]} 2027`).toBe(EXPECTED[m[1]].std);
    }
    // 2027 열은 인간미 반영 전 산정값이라 이름이 '27년 제안'이다 (결과 표의 이름 규칙과 같음)
    expect(pageSrc).toContain('<th scope="col" class="num">27년 제안</th>');
    expect(pageSrc).not.toContain('<th scope="col" class="num">27년 기준</th>');
    // 이성남은 휴면이라 WHS 표에 없다
    expect(got.map((m) => m[1])).not.toContain('이성남');
    // Handicap Index (2026-12 모임까지 재산출). 표는 Index 오름차순이다.
    expect(Object.fromEntries(got.map((m) => [m[1], Number(m[2])]))).toEqual({
      박영진: 11.4, 박재현: 11.9, 정인원: 12.3, 서종환: 12.8, 김재헌: 13.8, 유영보: 14.6, 장효익: 15.8,
      고영춘: 16.7, 남정곤: 17.3, 조학영: 19.3, 정재욱: 19.9, 정기혁: 20.2, 손동현: 23.2, 신승민: 24.2,
    });
    const idx = got.map((m) => Number(m[2]));
    expect(idx).toEqual([...idx].sort((x, y) => x - y));
  });

  it('박영진 시상 예시: 행별 계수 × 가중, 합계 −1.125, 1라운드당 −0.118, ×6 = −0.71', () => {
    const rows = [...block('AWARD_EXAMPLE').matchAll(/coef: '(.+?)', band: '(.+?)', wgt: '(.+?)', prod: '(.+?)'/g)];
    expect(rows).toHaveLength(8);
    const parse = (s: string): number => Number(s.replace(MINUS, '-'));
    let sum = 0;
    for (const m of rows) {
      sum += parse(m[1]) * Number(m[3]);
      expect(Math.abs(parse(m[1]) * Number(m[3]) - parse(m[4]))).toBeLessThan(0.0006);
    }
    expect(sum).toBeCloseTo(-1.125, 9);
    expect(-1.125 / EXPECTED.박영진.wSum).toBeCloseTo(-0.118, 3);
    expect((-1.125 / EXPECTED.박영진.wSum) * 6).toBeCloseTo(EXPECTED.박영진.award, 2);
  });

  it('정기혁: 가중 라운드 10.50 중 A구간 7.00 = 66.7%', () => {
    expect(EXPECTED.정기혁.wSum).toBe(10.5);
    expect(Math.round((7 / 10.5) * 1000) / 10).toBe(66.7);
  });
});

// ── 화면 문구 ───────────────────────────────────────────────────────────────
describe('화면 문구', () => {
  let text = '';
  let sections: Record<string, string> = {};
  let rawHtml = '';

  it('렌더링', async () => {
    const html = await renderToString(createSSRApp(Page));
    rawHtml = html;
    text = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    sections = {};
    for (const m of html.matchAll(/sr-only">\s*(\d)번\s*<\/span>\s*([^<]+?)\s*<\/span>/g)) sections[m[1]] = m[2];
    expect(text.length).toBeGreaterThan(1000);
  });

  it('금지 용어가 없다 (가중합 / 참석률 가중치 / 6라운드)', () => {
    expect(text).not.toMatch(/가중합|참석률 가중치|6라운드/);
  });

  it('제목은 확정이고 확정 근거(2026-12-05 연말모임)를 밝힌다', () => {
    expect(text).toContain('27년 기준핸디 (확정)');
    expect(text).toContain('2026-12-05(토) 연말모임을 통해 확정된 핸디');
    // 날짜는 한 형식(YYYY-MM-DD), 값 이름은 "26년 기준핸디 / 26년 대비" 형식
    expect(text).not.toMatch(/2026\.12\.5|2026년 기준핸디|2026년 대비/);
    expect(text).not.toContain('27년 기준핸디 (안)');
  });

  it('필수 문구가 모두 있다', () => {
    for (const phrase of [
      '부호 설명',
      '시상 원점수 계산',
      '계수 6을 곱하는 이유',
      '참석률 분모',
      '참석률과 가중 라운드는 다른 값',
      '3타 인상 2명 설명',
      '핸디 인상은 불이익이 아니라 혜택',
      '이성남 회원 안내',
      '복귀 전까지 적용되지 않는 참고값',
      '표본 부족 보완 규칙',
    ]) {
      expect(text, phrase).toContain(phrase);
    }
  });

  it('"N번 섹션" 참조가 문맥에 맞는 섹션을 가리킨다', () => {
    // 문구 → 가리켜야 할 섹션 제목. 번호가 실재하는 것만으로는 부족하다 (엉뚱한 섹션을 가리킬 수 있다).
    const contexts: [RegExp, string][] = [
      [/구간별 가중은 (\d)번 섹션/, '구간 가중'],
      [/시상 계수와 계산 예시는 (\d)번 섹션/, '시상 가중치'],
      [/계수 6의 의미는 (\d)번 섹션/, '시상 가중치'],
      [/반영률은 (\d)번 섹션/, '참석률 반영률'],
    ];
    for (const [re, title] of contexts) {
      const m = text.match(re);
      expect(m, `${re} 문구가 없음`).not.toBeNull();
      expect(sections[m![1]], `${re} → ${m![1]}번`).toContain(title);
    }
    // 위 네 문맥 밖의 "N번 섹션" 참조가 새로 생기면 여기서 알려 준다.
    expect([...text.matchAll(/(\d)번 섹션/g)]).toHaveLength(contexts.length);
  });

  it('섹션 토글 버튼 이름에 번호가 들어 있고 참조는 버튼이다', () => {
    for (const [no, title] of Object.entries(sections)) {
      expect(rawHtml, `${no}번`).toContain(`<span class="sr-only">${no}번 </span>${title}`);
    }
    // "N번 섹션" 참조 4건은 모두 버튼이고, 참조 대상 섹션 id 가 실재한다.
    const refs = [...rawHtml.matchAll(/class="policy-ref"[^>]*>(\d)번 섹션</g)];
    expect(refs).toHaveLength(4);
    for (const id of ['sec-weights', 'sec-awards', 'sec-attend', 'sec-schedule', 'sec-dormant-note']) {
      expect(rawHtml, id).toContain(`id="${id}"`);
    }
  });

  it('섹션 1~9 가 모두 있고 1번이 산정결과다', () => {
    expect(Object.keys(sections).sort()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(sections['1']).toContain('회원별 산정결과');
  });
});
