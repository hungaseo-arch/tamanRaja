import { beforeEach, describe, expect, it, vi } from 'vitest';

// 월간 CSV(연도 전체 기록)는 연간 평균·순위 열을 서버 연간 랭킹에서 채운다.
// 연간 랭킹 받기에 실패하면 그 열이 모두 빈 칸이 되므로, 파일을 내리지 않고 실패를 알린다.
const state = vi.hoisted(() => ({
  error: null as string | null,
  toasts: [] as { title?: string; description?: string; variant?: string }[],
  downloads: [] as string[],
  bodies: [] as unknown[][][],
}));

vi.mock('@/data', () => ({
  getYearlyExportRows: vi.fn(async () => [
    {
      year_month: '2026-05', meeting_date: '2026-05-10', course_name: 'A', member_name: '홍길동',
      attended: true, std_hc: 20, app_hc: 20, next_hc: 20, score: 18, net_score: -2,
      monthly_rank: 1, result_group: null, result_rank: null,
      yearly_avg_net: null, yearly_avg_score: null, yearly_rank: null,
    },
  ]),
  getYearlySummaryError: vi.fn(() => state.error),
}));
vi.mock('@/lib/csv', () => ({
  toCsv: (_headers: string[], body: unknown[][]) => {
    state.bodies.push(body);
    return 'csv';
  },
  downloadCsv: (name: string) => state.downloads.push(name),
}));
vi.mock('@/composables/useToast', () => ({
  useToast: () => ({ toast: (t: { title?: string }) => state.toasts.push(t) }),
}));

import { useRecordExport } from './useRecordExport';

describe('월간 CSV : 연간 랭킹 받기 실패', () => {
  beforeEach(() => {
    state.error = null;
    state.toasts = [];
    state.downloads = [];
  });

  it('실패한 해는 파일을 내리지 않고 연간 랭킹 화면과 같은 문구로 알린다', async () => {
    state.error = '연간 랭킹 불러오기 실패: 네트워크';
    const n = await useRecordExport().exportYearlyRecords('2026-05');
    expect(n).toBe(0);
    expect(state.downloads).toEqual([]);
    expect(state.toasts).toHaveLength(1);
    expect(state.toasts[0].title).toBe('연간 랭킹 불러오기 실패 · CSV 불가');
    expect(state.toasts[0].variant).toBe('destructive');
  });

  it('받았으면 그대로 내려받는다', async () => {
    const n = await useRecordExport().exportYearlyRecords('2026-05');
    expect(n).toBe(1);
    expect(state.downloads).toEqual(['따만라자_기록_2026.csv']);
  });
});

describe('연간 랭킹 CSV : 순위 기준 표기 (re11)', () => {
  const row = {
    rank: 1, member_name: '홍길동', attended_count: 6, std_hc: 20,
    avg_net_score: -1.234, avg_score: 95.25, winner_count: 1, medalist_count: 0, host_count: 0,
  };
  beforeEach(() => {
    state.toasts = [];
    state.downloads = [];
    state.bodies = [];
  });

  it('기본 기준(평균 스코어)은 파일 이름·비고에 기준을 붙이지 않는다', () => {
    useRecordExport().exportYearlyRanking('2026', [row], 3);
    expect(state.downloads).toEqual(['따만라자_연간랭킹_2026.csv']);
    expect(state.bodies[0][0].at(-1)).toBe('');
  });

  it('평균 Net 기준이면 파일 이름과 순위 줄 비고에 기준을 남긴다', () => {
    useRecordExport().exportYearlyRanking('2026', [row, { ...row, rank: null, member_name: '김철수' }], 3, '평균 Net');
    expect(state.downloads).toEqual(['따만라자_연간랭킹_2026_평균Net기준.csv']);
    expect(state.bodies[0][0].at(-1)).toBe('평균 Net 기준 순위');
    expect(state.bodies[0][1].at(-1)).toBe('50% 미만 참석(3회 미만)');
  });

  it('순위 미산정 해는 기준을 붙이지 않는다', () => {
    useRecordExport().exportYearlyRanking('2023', [{ ...row, rank: null }], null, '평균 Net');
    expect(state.downloads).toEqual(['따만라자_연간랭킹_2023.csv']);
    expect(state.bodies[0][0].at(-1)).toBe('최근 2년 밖 연도 · 순위 미산정');
  });
});
