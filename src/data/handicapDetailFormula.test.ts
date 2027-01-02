// 상세 창 산식 문구의 단일 출처 검증.
// 정책 화면(HandicapPolicy.vue)의 FORMULA_STEPS 가 본문 2번 섹션 카드와 결과 표 상세 창 문구를 함께 정의한다.
// 창 전용 문구(detailFormula)는 원문 산식을 그대로 인용해야 하고, 결과 표 컴포넌트에 산식 문구를 하드코딩하지 않는다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const table = readFileSync('src/components/HandicapResultsTable.vue', 'utf-8');
const policy = readFileSync('src/pages/HandicapPolicy.vue', 'utf-8');

const STEP1_ORIGINAL = '스코어(오버파) − 해당 골프장 난이도 가중적용치';

describe('상세 창 산식 문구 (FORMULA_STEPS 단일 출처)', () => {
  it('① 원문은 한 상수에만 있고 본문 카드와 창 문구가 그 상수를 쓴다', () => {
    expect(policy).toContain(`const STEP1_FORMULA = '${STEP1_ORIGINAL}';`);
    expect(policy.split(STEP1_ORIGINAL)).toHaveLength(2);
    expect(policy).toMatch(/no: '①',\s+name: '보정 오버파',\s+formula: STEP1_FORMULA,/);
  });

  it('① 창 문구는 "보정 오버파 = 원문" 한 줄이고 줄 이름("구간 평균")과 겹치지 않는다', () => {
    const m = policy.match(/detailFormula: `([^`]*)`/);
    expect(m?.[1].replace('${STEP1_FORMULA}', STEP1_ORIGINAL)).toBe(
      '보정 오버파 = 스코어(오버파) − 해당 골프장 난이도 가중적용치',
    );
    expect(m?.[1]).not.toContain('평균');
    expect(table).toContain('label="보정 오버파 구간 평균"');
  });

  it('정책 화면이 원문과 창 전용 문구를 같은 정의에서 넘긴다', () => {
    expect(policy).toContain("const DETAIL_FORMULA_TEXTS = FORMULA_STEPS.map((s) => s.detailFormula ?? '');");
    expect(policy).toContain(':detail-formulas="DETAIL_FORMULA_TEXTS"');
  });

  it('결과 표는 산식 문구를 하드코딩하지 않고 넘겨받은 값에서 고르기만 한다', () => {
    expect(table).not.toContain('DETAIL_FORMULA_OVERRIDES');
    expect(table).not.toContain('가중적용치');
    expect(table).toMatch(/function formulaOf[\s\S]*?props\.detailFormulas\[n - 1\] \|\| props\.formulas\[n - 1\]/);
  });
});
