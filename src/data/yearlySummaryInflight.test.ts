import { describe, expect, it, vi } from 'vitest';

// 테스트는 DB 에 접속하지 않는다. rpc 응답 시점을 테스트가 직접 정한다.
const rpc = vi.fn();
// from() 은 기록 재조회(loadData)용. 어떤 메서드를 이어 불러도 빈 결과로 끝나는 사슬이다.
const chain: unknown = new Proxy(() => undefined, {
  get: (_t, prop) =>
    prop === 'then' ? (ok: (v: unknown) => void) => ok({ data: [], error: null }) : () => chain,
});
vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args), from: () => chain },
}));

import { clearData, getYearlySummary, getYearlySummaryError, hasYearlySummary, loadData, loadYearlySummary } from '@/data';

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

describe('진행 중 요청이 버려질 때 (reload·캐시 초기화가 끼어듦)', () => {
  function deferred() {
    let resolve!: (v: unknown) => void;
    const promise = new Promise((r) => (resolve = r));
    return { promise, resolve };
  }

  it('기다리는 사이 다시 받기가 돌면 새 요청을 이어서 기다려 값을 읽는다', async () => {
    rpc.mockReset();
    const d1 = deferred();
    const d2 = deferred();
    rpc.mockReturnValueOnce(d1.promise).mockReturnValueOnce(d2.promise);

    const csv = loadYearlySummary('2031');
    const retry = loadYearlySummary('2031', true);
    expect(rpc).toHaveBeenCalledTimes(2);

    let csvDone = false;
    void csv.then(() => (csvDone = true));
    d1.resolve({ data: [row], error: null }); // 옛 응답이라 버려진다
    await new Promise((r) => setTimeout(r, 0));
    expect(csvDone).toBe(false);
    expect(hasYearlySummary('2031')).toBe(false);

    d2.resolve({ data: [row, { ...row, member_id: 2 }], error: null });
    await csv;
    await retry;
    expect(getYearlySummary('2031')).toHaveLength(2);
  });

  it('기다리는 사이 기록 저장 뒤 재조회(_fetchAll)가 캐시를 비우면 한 번 새로 받는다', async () => {
    rpc.mockReset();
    await loadData(); // dataInitialized = true
    const d1 = deferred();
    rpc.mockReturnValueOnce(d1.promise).mockResolvedValueOnce({ data: [row], error: null });

    const csv = loadYearlySummary('2032');
    const refetch = loadData(); // markYearlyRankingStale 이 동기로 돈다
    d1.resolve({ data: [row], error: null }); // 초기화 전 요청이라 버려진다
    await csv;
    await refetch;
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(getYearlySummary('2032')).toHaveLength(1);
  });

  it('로그아웃으로 비운 경우는 다시 받지 않는다', async () => {
    rpc.mockReset();
    const d1 = deferred();
    rpc.mockReturnValueOnce(d1.promise);

    const csv = loadYearlySummary('2033');
    clearData();
    d1.resolve({ data: [row], error: null });
    await csv;
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(hasYearlySummary('2033')).toBe(false);
  });

  it('받기 실패는 기다리던 쪽도 오류로 끝나고 반복 요청하지 않는다', async () => {
    rpc.mockReset();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await loadYearlySummary('2034');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(getYearlySummaryError('2034')).not.toBeNull();
  });

  it('기록 재조회 뒤에도 받아 둔 표는 남아 있고(깜빡임 없음), 다음 요청은 새로 받는다', async () => {
    rpc.mockReset();
    rpc.mockResolvedValueOnce({ data: [row], error: null });
    await loadYearlySummary('2035');
    expect(getYearlySummary('2035')).toHaveLength(1);

    await loadData(); // 오래된 값으로 표시만 하고 지우지 않는다
    expect(hasYearlySummary('2035')).toBe(true);
    expect(getYearlySummary('2035')).toHaveLength(1);

    rpc.mockResolvedValueOnce({ data: [row, { ...row, member_id: 2, rank: 2 }], error: null });
    await loadYearlySummary('2035');
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(getYearlySummary('2035')).toHaveLength(2);
  });
});

