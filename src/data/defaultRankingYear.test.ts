import { beforeEach, describe, expect, it, vi } from 'vitest';

// 테스트는 DB 에 접속하지 않는다
vi.mock('@/lib/supabase', () => ({ supabase: {} }));

import { MEETINGS, MEETING_RESULTS, getDefaultRankingYear } from '@/data';
import type { Meeting, MeetingResult } from '@/lib';

const meeting = (id: string, year_month: string): Meeting => ({ id, year_month } as Meeting);
const result = (meeting_id: string, score: number | null): MeetingResult =>
  ({ meeting_id, member_id: '1', attended: true, score } as MeetingResult);

describe('getDefaultRankingYear (스코어가 있는 가장 최근 해)', () => {
  beforeEach(() => {
    MEETINGS.splice(0);
    MEETING_RESULTS.splice(0);
    MEETINGS.push(meeting('m12', '2026-12'));
    MEETING_RESULTS.push(result('m12', 85));
  });

  it('새해 1월 모임만 등록되고 스코어가 없으면 지난해', () => {
    MEETINGS.push(meeting('m1', '2027-01'));
    MEETING_RESULTS.push(result('m1', null));
    expect(getDefaultRankingYear(new Date(2027, 0, 3))).toBe('2026');
  });

  it('1월 스코어가 저장되면 새해', () => {
    MEETINGS.push(meeting('m1', '2027-01'));
    MEETING_RESULTS.push(result('m1', 82));
    expect(getDefaultRankingYear(new Date(2027, 0, 10))).toBe('2027');
  });

  it('올해보다 뒤의 해는 스코어가 있어도 고르지 않는다', () => {
    MEETINGS.push(meeting('m1', '2027-01'));
    MEETING_RESULTS.push(result('m1', 82));
    expect(getDefaultRankingYear(new Date(2026, 11, 20))).toBe('2026');
  });
});

describe('isRankingBasisAvailable (참석 기준을 셀 수 있는 해)', () => {
  it('조회 창(최근 2년) 안의 해는 순위를 매긴다', async () => {
    const { isRankingBasisAvailable } = await import('@/data');
    const now = new Date(2027, 0, 1);
    expect(isRankingBasisAvailable('2027', now)).toBe(true);
    expect(isRankingBasisAvailable('2025', now)).toBe(true);
  });

  it('조회 창 밖의 해는 분모가 0 이라 순위를 막는다', async () => {
    const { isRankingBasisAvailable } = await import('@/data');
    const now = new Date(2027, 0, 1);
    expect(isRankingBasisAvailable('2024', now)).toBe(false);
    expect(isRankingBasisAvailable('2022', now)).toBe(false);
  });
});
