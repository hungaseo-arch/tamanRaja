import { beforeEach, describe, expect, it, vi } from 'vitest';

// 월간 CSV(연도 전체 기록)는 연간 평균·순위 열을 서버 연간 랭킹에서 채운다.
// 연간 랭킹 받기에 실패하면 그 열이 모두 빈 칸이 되므로, 파일을 내리지 않고 실패를 알린다.
const state = vi.hoisted(() => ({
  error: null as string | null,
  toasts: [] as { title?: string; description?: string; variant?: string }[],
  downloads: [] as string[],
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
  toCsv: () => 'csv',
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
