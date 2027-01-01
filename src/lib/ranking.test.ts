import { describe, expect, it } from 'vitest';
import type { YearlySummary } from '@/lib';
import { assignRanks, compareByRankingRule, countPlayedMeetings, minRoundsFor } from './ranking';

const row = (id: string, avg_score: number | null, avg_net_score: number, attended_count = 8): YearlySummary => ({
  member_id: id,
  member_name: id,
  avg_score,
  avg_net_score,
  attended_count,
  winner_count: 0,
  medalist_count: 0,
  host_count: 0,
  rank: 0,
});

describe('minRoundsFor', () => {
  it('치른 경기의 절반, 홀수면 올림', () => {
    expect(minRoundsFor(8)).toBe(4);
    expect(minRoundsFor(7)).toBe(4);
    expect(minRoundsFor(0)).toBe(0);
  });
});

describe('countPlayedMeetings', () => {
  it('그해 참석·스코어 기록이 있는 경기만 센다 (일정만 잡힌 경기 제외)', () => {
    const meetings = [
      { id: 'a', year_month: '2026-01' },
      { id: 'b', year_month: '2026-02' },
      { id: 'c', year_month: '2026-03' },
      { id: 'z', year_month: '2025-12' },
    ];
    const results = [
      { meeting_id: 'a', attended: true, score: 20 },
      { meeting_id: 'b', attended: true, score: null },
      { meeting_id: 'c', attended: false, score: 18 },
      { meeting_id: 'z', attended: true, score: 15 },
    ];
    expect(countPlayedMeetings('2026', meetings, results)).toBe(1);
  });
});

describe('assignRanks', () => {
  it('평균 스코어 기준, 같으면 평균 Net 으로 가리고, 둘 다 같으면 공동 순위', () => {
    const r = assignRanks(
      [row('a', 20, 1), row('b', 18, 3), row('c', 20, 1), row('d', 20, 0), row('e', 30, -5, 2)],
      4,
      'avg_score',
    );
    expect(r.ordered.map((x) => x.member_id)).toEqual(['b', 'd', 'a', 'c']);
    expect(r.ranks.get('b')).toBe(1);
    expect(r.ranks.get('d')).toBe(2);
    expect(r.ranks.get('a')).toBe(3);
    expect(r.ranks.get('c')).toBe(3);
    expect(r.tied.has('a') && r.tied.has('c')).toBe(true);
    expect(r.ranks.has('e')).toBe(false); // 기준 미달
  });

  it('평균 Net 기준으로 바꾸면 그 지표가 먼저', () => {
    const r = assignRanks([row('a', 18, 3), row('b', 22, -1)], 0, 'avg_net_score');
    expect(r.ordered.map((x) => x.member_id)).toEqual(['b', 'a']);
  });

  it('값 없는 회원은 항상 뒤로', () => {
    const cmp = compareByRankingRule('avg_score');
    expect(cmp(row('a', null, NaN), row('b', 30, 5))).toBeGreaterThan(0);
  });
});
