import { describe, expect, it } from 'vitest';
import { EDIT_GRACE_DAYS, editDeadlineLabel, editDeadlineOf, isAwaitingResults, isPastEditDeadline } from './editDeadline';

describe('editDeadline', () => {
  it('기한은 모임일 + 3일 23:59:59.999', () => {
    expect(EDIT_GRACE_DAYS).toBe(3);
    const d = editDeadlineOf('2027-01-09')!;
    expect([d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()]).toEqual([1, 12, 23, 59]);
    expect(editDeadlineLabel('2027-01-30')).toBe('2월 2일');
  });

  it('날짜가 없거나 잘못되면 기한 없음(지난 것으로 봄)', () => {
    expect(editDeadlineOf('')).toBeNull();
    expect(editDeadlineOf('abc')).toBeNull();
    expect(editDeadlineLabel(null)).toBe('');
    expect(isPastEditDeadline('', new Date(2027, 0, 1))).toBe(true);
  });

  it('기한 마지막 날 밤까지는 지나지 않음', () => {
    expect(isPastEditDeadline('2027-01-09', new Date(2027, 0, 12, 23, 59))).toBe(false);
    expect(isPastEditDeadline('2027-01-09', new Date(2027, 0, 13, 0, 0))).toBe(true);
  });

  it('결과 입력 전: 모임일 다음 날부터, 결과가 없을 때만', () => {
    expect(isAwaitingResults('2027-01-09', false, new Date(2027, 0, 9, 18))).toBe(false);
    expect(isAwaitingResults('2027-01-09', false, new Date(2027, 0, 10, 8))).toBe(true);
    expect(isAwaitingResults('2027-01-09', true, new Date(2027, 0, 10, 8))).toBe(false);
    expect(isAwaitingResults(undefined, false, new Date(2027, 0, 10))).toBe(false);
  });
});
