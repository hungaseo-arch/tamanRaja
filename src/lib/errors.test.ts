import { describe, expect, it } from 'vitest';
import { describeError, describeFailure, errorCause } from './errors';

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

describe('describeError : 권한 판정 경계', () => {
  it.each([
    [{ message: 'JWT expired' }],
    [{ message: 'permission denied for function add_member' }],
    [{ message: 'Request failed with status 401' }],
    [{ message: 'something', code: 'PGRST301' }],
    [{ message: 'denied', code: '42501' }],
    [{ message: 'Forbidden', status: 403 }],
  ])('%o → 권한 없음', (err) => {
    expect(describeError(err, '회원 추가 실패')).toBe('회원 추가 실패 · 접근 권한 없음 · 다시 로그인 후 시도');
  });

  it.each([
    [{ message: 'duplicate key at row 1403' }],
    [{ message: 'unexpected code 40123' }],
    [{ message: 'value 4030 out of range' }],
  ])('%o → 권한 오류로 보지 않음', (err) => {
    expect(describeError(err, '회원 추가 실패'))
      .toBe('회원 추가 실패 · 서버 오류 · 잠시 후 다시 시도 · 계속되면 관리자에게 문의');
  });

  it('관리자 전용 문장은 errcode 42501 이어도 구체 안내 우선', () => {
    expect(describeError({ message: '회원 관리는 관리자만 사용할 수 있습니다.', code: '42501' }, '회원 추가 실패'))
      .toBe('관리자 전용 · 관리자 계정으로 다시 로그인 후 시도');
  });
});

describe('describeFailure : 제목 따로 보이는 자리의 원인 줄', () => {
  it.each([
    [{ message: 'canceling statement due to statement timeout' }, '서버 응답 지연 · 잠시 후 다시 시도'],
    [{ message: 'JWT expired' }, '접근 권한 없음 · 다시 로그인 후 시도'],
    [new TypeError('Failed to fetch'), '서버 연결 실패 · 네트워크 상태 확인 후 다시 시도'],
    [{ message: '회원 관리는 관리자만 사용할 수 있습니다.', code: '42501' }, '관리자 전용 · 관리자 계정으로 다시 로그인 후 시도'],
    [{}, '잠시 후 다시 시도'],
  ])('%o', (err, expected) => {
    const text = describeFailure(err, '회원 추가 실패');
    expect(text).toBe(expected);
    // 행동 문구가 둘로 갈리지 않는다 (네트워크 확인 + 재로그인 같은 모순 금지)
    expect(text.includes('네트워크') && text.includes('로그인')).toBe(false);
  });
});

describe('관리 화면 안내 꼬리', () => {
  it('관리자에게는 "관리자에게 문의" 대신 스스로 할 일을 안내한다', () => {
    const err = { message: 'duplicate key at row 1403' };
    expect(describeError(err, '회원 목록 불러오기 실패', { audience: 'admin' }))
      .toBe('회원 목록 불러오기 실패 · 서버 오류 · 잠시 후 다시 시도 · 계속되면 화면 새로고침 후 재시도');
    expect(describeFailure(err, '회원 추가 실패', { audience: 'admin' })).not.toContain('관리자에게 문의');
  });
});
