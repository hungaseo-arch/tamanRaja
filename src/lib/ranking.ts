import type { YearlySummary } from '@/lib';

// 연간 순위 규칙. 연간 랭킹 화면과 나의 기록이 각자 구현하던 것을 한 곳에 모았다.
// 한쪽만 고치면 두 화면의 순위가 어긋난다.
//
// - 순위 대상 : 그해 치른 경기의 50% 이상(홀수면 올림) 참석한 회원
// - 순위 기준 : 기준 지표 낮은 순. 같으면 다른 지표로 가린다. 둘 다 같으면 공동 순위(1, 1, 3)
// - 값이 없는 회원은 항상 뒤로

/** 순위를 매기는 지표. 기본은 서버 yearly_ranking 과 같은 평균 스코어. */
export type RankBasis = 'avg_score' | 'avg_net_score';

export const DEFAULT_RANK_BASIS: RankBasis = 'avg_score';

export const RANK_BASIS_LABEL: Record<RankBasis, string> = {
  avg_score: '평균 스코어',
  avg_net_score: '평균 Net',
};

/** 서버가 평균 Net 을 못 내려 주면 NaN 이 들어온다. 0 으로 보이지 않게 "값 없음"으로 되돌린다. */
export function finiteOrNull(v: number | null): number | null {
  return v !== null && Number.isFinite(v) ? v : null;
}

export function rankMetric(row: YearlySummary, key: RankBasis): number | null {
  return finiteOrNull(key === 'avg_score' ? row.avg_score : row.avg_net_score);
}

/** 기준 지표 → 나머지 지표 순으로 비교. 0 이면 동순위. */
export function compareByRankingRule(basis: RankBasis) {
  const secondary: RankBasis = basis === 'avg_score' ? 'avg_net_score' : 'avg_score';
  return (a: YearlySummary, b: YearlySummary): number => {
    for (const key of [basis, secondary]) {
      const av = rankMetric(a, key);
      const bv = rankMetric(b, key);
      if (av === null && bv === null) continue;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av !== bv) return av - bv;
    }
    return 0;
  };
}

/** 순위를 받는 최소 참석 횟수. 치른 경기의 절반, 홀수면 올림. */
export function minRoundsFor(playedCount: number): number {
  return Math.ceil(playedCount / 2);
}

interface MeetingLike {
  id: string;
  year_month: string;
}
interface ResultLike {
  meeting_id: string;
  attended: boolean;
  score: number | null;
}

/**
 * 그해 "이미 치른" 경기 수. 일정만 잡힌 다음 달 경기를 세면 기준이 한 단계 올라
 * 한 번도 빠지지 않은 회원이 미달로 밀린다. 서버 yearly_ranking 의 집계 대상과 같이
 * 참석했고 스코어가 0 보다 큰 기록이 하나라도 있는 경기만 센다.
 */
export function countPlayedMeetings(
  year: string,
  meetings: readonly MeetingLike[],
  results: readonly ResultLike[],
): number {
  const played = new Set<string>();
  for (const r of results) {
    if (r.attended && r.score !== null && r.score > 0) played.add(r.meeting_id);
  }
  return meetings.filter((m) => m.year_month.startsWith(year) && played.has(m.id)).length;
}

/**
 * 그해 마지막으로 "치른" 경기의 월(1~12). 없으면 null.
 * 판정은 countPlayedMeetings 를 경기 하나씩 넣어 그대로 쓴다 (연간 랭킹·나의 기록 공용).
 */
export function lastPlayedMonthOf(
  year: string,
  meetings: readonly MeetingLike[],
  results: readonly ResultLike[],
): number | null {
  if (!year) return null;
  let last = '';
  for (const m of meetings) {
    if (!m.year_month.startsWith(year) || m.year_month <= last) continue;
    if (countPlayedMeetings(year, [m], results) > 0) last = m.year_month;
  }
  return last ? parseInt(last.slice(5), 10) : null;
}

export interface RankResult {
  /** 순위 대상자, 순위 순 */
  ordered: YearlySummary[];
  /** member_id → 순위 */
  ranks: Map<string, number>;
  /** 공동 순위인 member_id */
  tied: Set<string>;
}

/** 기준 참석 이상 회원에게 순위를 매긴다. 동순위는 같은 등수, 다음 등수는 건너뛴다. */
export function assignRanks(rows: readonly YearlySummary[], minRounds: number, basis: RankBasis): RankResult {
  const cmp = compareByRankingRule(basis);
  const ordered = rows.filter((r) => r.attended_count >= minRounds).sort(cmp);
  const ranks = new Map<string, number>();
  const tied = new Set<string>();
  ordered.forEach((r, i) => {
    const prev = ordered[i - 1];
    if (prev && cmp(prev, r) === 0) {
      ranks.set(String(r.member_id), ranks.get(String(prev.member_id))!);
      tied.add(String(r.member_id));
      tied.add(String(prev.member_id));
    } else {
      ranks.set(String(r.member_id), i + 1);
    }
  });
  return { ordered, ranks, tied };
}

/** 순위 집계에 넣는 한 라운드. 서버 yearly_ranking 의 rounds 와 같은 뜻이다. */
export interface MemberRound {
  member_id: string;
  attended: boolean;
  score: number | null;
  /** 그 달 적용 핸디. 없으면 Net·참석 횟수에서 빠진다 */
  app_hc: number | null;
}

/**
 * 라운드 목록으로 연간 순위를 낸다. 월간 표(그달까지 누적)와 월간 CSV 가 연간 랭킹 화면과
 * 같은 규칙을 쓰게 하려고 둔다(2027-01-02 결정).
 * - 집계 : 참석·스코어 0 초과 라운드의 평균 스코어, 그중 적용 핸디가 있는 라운드의 평균 Net·참석 횟수
 * - 순위 : 치른 경기의 50% 이상 참석자만, 평균 스코어 낮은 순, 동점은 공동 순위
 * 치른 경기가 0회면 순위를 매기지 않는다(빈 Map).
 */
export function ranksFromRounds(rounds: readonly MemberRound[], playedCount: number): RankResult {
  const empty: RankResult = { ordered: [], ranks: new Map(), tied: new Set() };
  if (playedCount <= 0) return empty;
  const acc = new Map<string, { sum: number; n: number; netSum: number; netN: number }>();
  for (const r of rounds) {
    if (!r.attended || r.score === null || r.score <= 0) continue;
    const a = acc.get(r.member_id) ?? { sum: 0, n: 0, netSum: 0, netN: 0 };
    a.sum += r.score;
    a.n += 1;
    if (r.app_hc !== null) {
      a.netSum += r.score - r.app_hc;
      a.netN += 1;
    }
    acc.set(r.member_id, a);
  }
  const rows: YearlySummary[] = [];
  for (const [id, a] of acc) {
    if (a.netN === 0) continue;
    rows.push({
      member_id: id,
      member_name: id,
      avg_score: a.sum / a.n,
      avg_net_score: a.netSum / a.netN,
      attended_count: a.netN,
      winner_count: 0,
      medalist_count: 0,
      host_count: 0,
      rank: 0,
    });
  }
  return assignRanks(rows, minRoundsFor(playedCount), DEFAULT_RANK_BASIS);
}
