import { describe, expect, it } from 'vitest';
import { PIN_RESET_ADMINS, pinResetContactLabel } from './contacts';

describe('pinResetContactLabel', () => {
  it('관리자 이름을 가운뎃점으로 잇는다', () => {
    expect(pinResetContactLabel(['가', '나'])).toBe('관리자(가·나)');
  });
  it('목록이 비면 "관리자" 만', () => {
    expect(pinResetContactLabel([])).toBe('관리자');
  });
  it('기본 목록은 비어 있지 않다', () => {
    expect(PIN_RESET_ADMINS.length).toBeGreaterThan(0);
  });
});
