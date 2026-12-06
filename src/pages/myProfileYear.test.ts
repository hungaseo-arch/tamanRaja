import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 12월 핸디가 다음 해 1월로 이월되면 그 해가 연도 목록에 먼저 생긴다.
// 나의 기록은 경기가 없는 미래 해를 기본으로 열면 안 된다.
const vue = readFileSync('src/pages/MyProfile.vue', 'utf-8');

describe('나의 기록 기본 연도', () => {
  it('올해 이하에서 가장 최근 해를 기본으로 고른다', () => {
    expect(vue).toMatch(/years\.find\(\(y\) => y <= nowYM\.slice\(0, 4\)\)/);
    expect(vue).not.toMatch(/historyYear\.value = years\[0\]/);
  });
  it('연간 랭킹은 올해 이하에서 스코어가 있는 해를 고른다 (getDefaultRankingYear)', () => {
    const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
    const data = readFileSync('src/data/index.ts', 'utf-8');
    expect(ranking).toMatch(/getDefaultRankingYear\(\)/);
    expect(data).toMatch(/y <= thisYear && playedYears\.has\(y\)/);
  });
});
