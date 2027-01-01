import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSession,
  consumeSessionEndReason,
  describeSessionEnd,
  idleTimeoutLabel,
  idleTimeoutMs,
  setSessionEndReason,
} from '@/lib/session';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe('역할별 유휴 한도', () => {
  it('회원은 3시간, 관리자는 30분', () => {
    expect(idleTimeoutMs('member')).toBe(3 * 60 * 60 * 1000);
    expect(idleTimeoutMs('admin')).toBe(30 * 60 * 1000);
  });
  it('역할을 모르면 회원 기준', () => {
    expect(idleTimeoutMs(undefined)).toBe(3 * 60 * 60 * 1000);
  });
  it('안내 문구', () => {
    expect(idleTimeoutLabel('member')).toBe('3시간');
    expect(idleTimeoutLabel('admin')).toBe('30분');
  });
});

describe('로그아웃 사유 안내', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('sessionStorage', memoryStorage());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('관리자 유휴 로그아웃은 30분으로 안내', () => {
    setSessionEndReason('idle', 'admin');
    const end = consumeSessionEndReason();
    expect(end).toEqual({ reason: 'idle', role: 'admin' });
    expect(describeSessionEnd(end!.reason, end!.role)).toContain('30분 동안 사용이 없어');
  });

  it('한 번 읽으면 지워짐', () => {
    setSessionEndReason('revoked');
    expect(consumeSessionEndReason()?.reason).toBe('revoked');
    expect(consumeSessionEndReason()).toBeNull();
  });

  it('로그아웃 정리(clearSession)가 사유를 지우지 않음', () => {
    setSessionEndReason('idle', 'member');
    sessionStorage.setItem('taman:session', '{}');
    clearSession();
    expect(sessionStorage.getItem('taman:session')).toBeNull();
    expect(consumeSessionEndReason()).toEqual({ reason: 'idle', role: 'member' });
  });
});
