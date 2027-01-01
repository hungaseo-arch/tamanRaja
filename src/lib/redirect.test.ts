import { describe, expect, it } from 'vitest';
import { safeRedirect } from './redirect';

const ALLOWED = new Set(['/monthly', '/ranking', '/attendance']);

describe('safeRedirect', () => {
  it('앱 안의 로그인 필요 화면은 쿼리까지 그대로 돌려준다', () => {
    expect(safeRedirect('/ranking', ALLOWED)).toBe('/ranking');
    expect(safeRedirect('/attendance?month=2027-01', ALLOWED)).toBe('/attendance?month=2027-01');
  });

  it('바깥 주소·없는 경로·문자열 아닌 값은 거절한다', () => {
    expect(safeRedirect('//evil.example/ranking', ALLOWED)).toBeNull();
    expect(safeRedirect('https://evil.example', ALLOWED)).toBeNull();
    expect(safeRedirect('/\\evil.example', ALLOWED)).toBeNull();
    expect(safeRedirect('/', ALLOWED)).toBeNull();
    expect(safeRedirect('/nope', ALLOWED)).toBeNull();
    expect(safeRedirect(['/ranking'], ALLOWED)).toBeNull();
    expect(safeRedirect(undefined, ALLOWED)).toBeNull();
  });
});
