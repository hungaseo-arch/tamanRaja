import { describe, expect, it, vi } from 'vitest';

// 테스트는 DB 에 접속하지 않는다. rpc 응답 시점을 테스트가 직접 정한다.
const rpc = vi.fn();
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));

import { getYearlySummary, loadYearlySummary } from '@/data';

const row = { member_id: 1, member_name: '가', avg_net_score: '70.5', avg_score: '80', attended_count: 3, winner_count: 0, medalist_count: 0, host_count: 0, rank: 1 };

describe('loadYearlySummary 진행 중 요청 공유', () => {
  it('같은 해 두 번째 호출은 첫 요청이 끝날 때까지 기다리고 값을 읽을 수 있다', async () => {
    let resolve!: (v: unknown) => void;
    rpc.mockReturnValueOnce(new Promise((r) => (resolve = r)));

    const first = loadYearlySummary('2030');
    const second = loadYearlySummary('2030');
    expect(rpc).toHaveBeenCalledTimes(1);

    let secondDone = false;
    void second.then(() => (secondDone = true));
    await Promise.resolve();
    expect(secondDone).toBe(false);

    resolve({ data: [row], error: null });
    await second;
    expect(getYearlySummary('2030')).toHaveLength(1);
    await first;
  });

  it('받아 둔 해는 다시 요청하지 않고, reload 면 새로 요청한다', async () => {
    rpc.mockClear();
    await loadYearlySummary('2030');
    expect(rpc).not.toHaveBeenCalled();

    rpc.mockResolvedValueOnce({ data: [], error: null });
    await loadYearlySummary('2030', true);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(getYearlySummary('2030')).toHaveLength(0);
  });
});
