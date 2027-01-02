import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import AsyncState from './AsyncState.vue';

// 문자열 고정 테스트만으로는 분기 사슬이 끊겨 본문이 사라지는 회귀(20차 배포)를 못 잡는다.
// 실제로 렌더해 본문·오류·빈 상태·로딩이 각각 나오는지 본다.
async function render(props: Record<string, unknown>) {
  const app = createSSRApp({
    render: () => h(AsyncState, props, { default: () => h('p', { id: 'body' }, '본문 내용') }),
  });
  return renderToString(app);
}

describe('AsyncState 실제 렌더', () => {
  it('정상 상태에서 본문 슬롯이 나온다', async () => {
    const html = await render({ loading: false, error: null, label: '기록' });
    expect(html).toContain('본문 내용');
  });
  it('로딩 중에는 본문 대신 불러오는 중', async () => {
    const html = await render({ loading: true, error: null, label: '기록' });
    expect(html).not.toContain('본문 내용');
    expect(html).toContain('기록 불러오는 중');
  });
  it('오류 시 다시 시도와 원인, 본문 없음', async () => {
    const html = await render({ loading: false, error: '네트워크 끊김', label: '기록' });
    expect(html).not.toContain('본문 내용');
    expect(html).toContain('다시 시도');
    expect(html).toContain('기록 불러오기 실패');
  });
  it('빈 상태 문구', async () => {
    const html = await render({ loading: false, error: null, empty: true, emptyTitle: '기록 없음' });
    expect(html).not.toContain('본문 내용');
    expect(html).toContain('기록 없음');
  });
});
