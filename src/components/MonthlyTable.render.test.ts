// 월간 표 setup 이 실제로 끝까지 도는지 본다. 감시자·즉시 실행 watch 가 아래쪽에 선언된 computed·ref 를
// 선언 전에 읽으면(TDZ) setup 이 멈춰 월간 화면 본문이 통째로 비는데, 정적 테스트로는 잡히지 않았다(21차 배포 회귀).
import { describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

// node 환경에는 브라우저 전역이 없다. 세션 모듈이 읽는 저장소와 setup 이 쓰는 window 최소 기능만 채운다.
vi.hoisted(() => {
  const mem = (): Storage => {
    const m = new Map<string, string>();
    return {
      get length() { return m.size; },
      clear: () => m.clear(),
      getItem: (k) => m.get(k) ?? null,
      key: (i) => [...m.keys()][i] ?? null,
      removeItem: (k) => { m.delete(k); },
      setItem: (k, v) => { m.set(k, String(v)); },
    };
  };
  const noop = () => {};
  const matchMedia = (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop, dispatchEvent: () => false,
  });
  Object.assign(globalThis, {
    localStorage: mem(), sessionStorage: mem(),
    window: Object.assign(globalThis, { matchMedia, addEventListener: noop, removeEventListener: noop, innerWidth: 375, innerHeight: 812 }),
  });
});

import MonthlyTable from './MonthlyTable.vue';


const baseProps: TableProps = {
  yearMonth: '2026-12',
  monthlyData: [],
  meetingDate: '2026-12-20',
  courseName: '',
  selectedMonth: '12',
  monthOptions: [{ value: '12', label: '12월' }],
  selectedYear: '2026',
  yearOptions: [{ value: '2026', label: '2026년' }],
  manualDate: '',
  manualCourse: '',
};

type TableProps = InstanceType<typeof MonthlyTable>['$props'];

async function render(props: TableProps) {
  const errors: unknown[] = [];
  const app = createSSRApp({ render: () => h(MonthlyTable, props) });
  app.config.errorHandler = (e) => { errors.push(e); };
  app.config.warnHandler = () => {};
  const html = await renderToString(app);
  return { html, errors };
}

describe('MonthlyTable setup', () => {
  it('결과 달: setup 오류 없이 표를 그린다', async () => {
    const { html, errors } = await render(baseProps);
    expect(errors).toEqual([]);
    expect(html.length).toBeGreaterThan(500);
  });

  it('미래 달·저장 실패 상태에서도 setup 오류가 없다', async () => {
    const { errors } = await render({ ...baseProps, isFutureMonth: true, saveState: 'error' as const, saveError: '네트워크 끊김' });
    expect(errors).toEqual([]);
  });
});
