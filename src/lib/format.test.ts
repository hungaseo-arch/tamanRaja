import { describe, expect, it } from 'vitest';
import { formatDate, formatLastLogin, formatMeetingHeading, formatSigned, formatValue } from './format';

describe('format', () => {
  it('formatSigned: 0 이상은 + 를 붙이고 없는 값은 -', () => {
    expect(formatSigned(3)).toBe('+3');
    expect(formatSigned(0)).toBe('+0');
    expect(formatSigned(-2)).toBe('-2');
    expect(formatSigned(null)).toBe('-');
  });

  it('formatValue: 0 은 값으로, null·빈 문자열은 없는 값으로', () => {
    expect(formatValue(0)).toBe('0');
    expect(formatValue(null)).toBe('-');
    expect(formatValue('  ')).toBe('-');
  });

  it('formatDate·formatMeetingHeading: 구분자가 홀로 남지 않음', () => {
    expect(formatDate('2026-08-01')).toBe('2026년 8월 1일');
    expect(formatDate('잘못된 값')).toBe('');
    expect(formatMeetingHeading('2026-08')).toBe('2026년 8월');
    expect(formatMeetingHeading('2026-08', '2026-08-01')).toBe('2026년 8월 1일');
    expect(formatMeetingHeading('2026-08', '2026-08-01', '레이크')).toBe('2026년 8월 1일 - 레이크');
  });
});

describe('formatLastLogin', () => {
  const now = new Date(2027, 0, 2, 15, 0);
  it('오늘·어제는 상대 표기 + 시:분', () => {
    expect(formatLastLogin(new Date(2027, 0, 2, 14, 5).toISOString(), { now })).toBe('오늘 14:05');
    expect(formatLastLogin(new Date(2027, 0, 1, 9, 10).toISOString(), { now })).toBe('어제 09:10');
  });
  it('그 전은 날짜, 상세(full)는 시:분까지', () => {
    const iso = new Date(2026, 11, 30, 8, 3).toISOString();
    expect(formatLastLogin(iso, { now })).toBe('2026-12-30');
    expect(formatLastLogin(iso, { now, full: true })).toBe('2026-12-30 08:03');
  });
  it('값 없음·잘못된 값은 대시', () => {
    expect(formatLastLogin(null, { now })).toBe('-');
    expect(formatLastLogin('x', { now })).toBe('-');
  });
});
