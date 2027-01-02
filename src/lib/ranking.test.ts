import { describe, expect, it } from 'vitest';
import type { YearlySummary } from '@/lib';
import { assignRanks, compareByRankingRule, countPlayedMeetings, lastPlayedMonthOf, minRoundsFor, ranksFromRounds } from './ranking';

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

describe('ranksFromRounds (월간 표·CSV 연간 순위, 2027-01-02 규칙 통일)', () => {
  const r = (member_id: string, score: number | null, app_hc: number | null = 10, attended = true) => ({ member_id, attended, score, app_hc });
  it('평균 스코어 낮은 순, 동점은 공동 순위', () => {
    const { ranks, tied } = ranksFromRounds([r('a', 20), r('a', 22), r('b', 21), r('b', 21), r('c', 25), r('c', 25)], 2);
    expect(ranks.get('a')).toBe(1);
    expect(ranks.get('b')).toBe(1);
    expect(ranks.get('c')).toBe(3);
    expect(tied.has('a') && tied.has('b')).toBe(true);
  });
  it('치른 경기 50% 미만 참석자는 순위 없음', () => {
    const { ranks } = ranksFromRounds([r('a', 20), r('a', 22), r('a', 21), r('b', 10)], 3);
    expect(ranks.get('a')).toBe(1);
    expect(ranks.has('b')).toBe(false);
  });
  it('불참·스코어 없음·적용 핸디 없는 라운드는 참석 횟수에서 뺀다', () => {
    const { ordered } = ranksFromRounds([r('a', 20), r('a', null), r('a', 30, 10, false), r('a', 24, null)], 1);
    expect(ordered[0].attended_count).toBe(1);
    expect(ordered[0].avg_score).toBe(22);
  });
  it('치른 경기 0회면 순위를 매기지 않는다', () => {
    expect(ranksFromRounds([r('a', 20)], 0).ranks.size).toBe(0);
  });
});

describe('lastPlayedMonthOf', () => {
  const meetings = [
    { id: 'a', year_month: '2026-03' },
    { id: 'b', year_month: '2026-05' },
    { id: 'c', year_month: '2026-06' },
    { id: 'd', year_month: '2027-01' },
  ];
  it('스코어 있는 마지막 경기의 월, 일정만 잡힌 달·다른 해는 제외', () => {
    const results = [
      { meeting_id: 'a', attended: true, score: 20 },
      { meeting_id: 'b', attended: true, score: 18 },
      { meeting_id: 'c', attended: true, score: null },
      { meeting_id: 'd', attended: true, score: 15 },
    ];
    expect(lastPlayedMonthOf('2026', meetings, results)).toBe(5);
    expect(lastPlayedMonthOf('2027', meetings, results)).toBe(1);
  });
  it('치른 경기 없음·연도 없음은 null', () => {
    expect(lastPlayedMonthOf('2026', meetings, [])).toBeNull();
    expect(lastPlayedMonthOf('', meetings, [{ meeting_id: 'a', attended: true, score: 20 }])).toBeNull();
  });
});
