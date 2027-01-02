import { describe, expect, it } from 'vitest';
import { describeError, errorCause } from './errors';

describe('describeError : 조회 서버 문장 → 앱 문구', () => {
  // supabase/migrations 의 raise exception 실제 문장
  it.each([
    ['접속 기록은 관리자만 조회할 수 있습니다.', '관리자 전용 · 관리자 계정으로 다시 로그인 후 시도'],
    ['회원 관리는 관리자만 사용할 수 있습니다.', '관리자 전용 · 관리자 계정으로 다시 로그인 후 시도'],
    ['연도가 올바르지 않습니다.', '연도 값 오류 · 새로고침 후 다시 시도'],
  ])('%s', (raw, expected) => {
    expect(describeError({ message: raw }, '접속 기록 불러오기 실패')).toBe(expected);
  });

  it('저장 거절 문장은 원문 그대로 (monthly/saveErrors.ts 가 다시 바꾼다)', () => {
    const raw = 'Host 는 한 명만 지정할 수 있습니다.';
    expect(describeError({ message: raw }, '저장 실패')).toBe(raw);
  });

  it('영문 원문은 내지 않는다', () => {
    expect(describeError(new Error('relation "x" does not exist'), '집계 불러오기 실패'))
      .toBe('집계 불러오기 실패 · 서버 오류 · 잠시 후 다시 시도 · 계속되면 관리자에게 문의');
  });
});

describe('errorCause : 제목과 겹치는 접두 떼기', () => {
  it.each([
    ['연간 랭킹 불러오기 실패 · 서버 오류 · 잠시 후 다시 시도 · 계속되면 관리자에게 문의', '서버 오류 · 잠시 후 다시 시도 · 계속되면 관리자에게 문의'],
    ['산정결과를 불러오지 못했음 · 서버 응답 지연 · 잠시 후 다시 시도', '서버 응답 지연 · 잠시 후 다시 시도'],
    ['서버 연결 실패 · 네트워크 상태 확인 후 다시 시도', '서버 연결 실패 · 네트워크 상태 확인 후 다시 시도'],
    ['관리자 전용 · 관리자 계정으로 다시 로그인 후 시도', '관리자 전용 · 관리자 계정으로 다시 로그인 후 시도'],
    ['연간 랭킹 불러오기 실패', '잠시 후 다시 시도'],
  ])('%s', (text, expected) => {
    expect(errorCause(text)).toBe(expected);
  });
});
