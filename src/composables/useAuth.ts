import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { supabase } from '@/lib/supabase';
import {
  clearSession,
  invalidateSessionCache,
  loadSession,
  saveSession,
  setSessionEndReason,
  type SessionMember,
} from '@/lib/session';
import { clearAttendance } from '@/composables/useAttendance';

// 모듈 전역 reactive 상태 — 모든 컴포넌트가 공유
const currentMember: Ref<SessionMember | null> = ref(loadSession()?.member ?? null);

if (typeof window !== 'undefined') {
  // 다른 탭에서 로그인/로그아웃한 경우를 따라간다. localStorage 로 세션을
  // 유지하는 경우 이 이벤트가 실제로 뜬다.
  window.addEventListener('storage', () => {
    invalidateSessionCache();
    currentMember.value = loadSession()?.member ?? null;
    // 세션이 사라졌을 때만 참석 사본을 버린다. 다른 탭의 참석 저장에도
    // 반응하면 방금 누른 값이 화면에서 지워진다.
    if (!currentMember.value) clearAttendance();
  });
}

/** 서버 인증 이력에 남길 로그아웃 사유. 'idle' 은 무활동 자동 로그아웃. */
export type LogoutReason = 'idle';

export type LoginResult =
  | { ok: true }
  | { ok: false; reason: 'invalid'; remainingAttempts: number | null }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number }
  | { ok: false; reason: 'network' }
  | { ok: false; reason: 'error'; message: string };

export type ChangePinResult =
  | { ok: true }
  | { ok: false; reason: ChangePinFailure }
  | { ok: false; reason: 'network' }
  | { ok: false; reason: 'error'; message: string };

/** fetch 가 서버에 닿지 못했을 때 브라우저마다 다른 문구 (Chrome·Firefox·Safari·Node). */
const NETWORK_ERROR = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i;

export function isNetworkError(e: unknown): boolean {
  const message = e instanceof Error ? e.message : (e as { message?: unknown } | null)?.message;
  return typeof message === 'string' && NETWORK_ERROR.test(message);
}

/** RPC 호출. 던져진 예외와 error 응답 중 연결 실패를 'network' 로 가른다. */
async function callRpc(
  fn: string,
  args: Record<string, unknown>,
): Promise<{ data: unknown; failure: null } | { data: null; failure: { reason: 'network' } | { reason: 'error'; message: string } }> {
  try {
    const { data, error } = await supabase.rpc(fn, args);
    if (!error) return { data, failure: null };
    if (isNetworkError(error)) return { data: null, failure: { reason: 'network' } };
    return { data: null, failure: { reason: 'error', message: error.message } };
  } catch (e) {
    if (isNetworkError(e)) return { data: null, failure: { reason: 'network' } };
    return { data: null, failure: { reason: 'error', message: e instanceof Error ? e.message : String(e) } };
  }
}

type ChangePinFailure = 'invalid' | 'same' | 'weak' | 'invalid_format' | 'locked' | 'unauthenticated';

interface SessionMemberResponse {
  id: number;
  name: string;
  role: 'admin' | 'member';
  must_change?: boolean;
}

interface VerifyPinResponse {
  ok: boolean;
  reason?: 'invalid' | 'locked';
  token?: string;
  expires_at?: string;
  remaining_attempts?: number;
  retry_after_seconds?: number;
  must_change?: boolean;
  member?: { id: number; name: string; role: 'admin' | 'member' };
}

function toSessionMember(m: SessionMemberResponse, mustChange = m.must_change): SessionMember {
  return { id: String(m.id), name: m.name, role: m.role, mustChange: mustChange === true };
}

/** 로그인 실패 사유를 사용자 문구로 옮긴다. PIN 값 자체는 어디에도 노출하지 않는다. */
export function describeLoginError(result: Exclude<LoginResult, { ok: true }>): string {
  switch (result.reason) {
    case 'locked': {
      const minutes = Math.max(1, Math.ceil(result.retryAfterSeconds / 60));
      return `PIN 5회 오입력으로 로그인 잠김 · 약 ${minutes}분 후 다시 시도`;
    }
    case 'invalid':
      return result.remainingAttempts !== null
        ? `PIN 불일치 (남은 시도 ${result.remainingAttempts}회)`
        : 'PIN 불일치';
    case 'network':
      // 요청이 서버에 닿은 뒤 응답만 끊겼을 수도 있어 시도 횟수 차감 여부는 단정하지 않는다.
      return '서버 연결 실패 · 인터넷 연결 확인 후 다시 시도';
    default:
      // 서버 원문(영문)은 화면에 내지 않는다. 사용자가 할 수 있는 일만 알린다.
      return '서버 오류로 로그인 실패 · 잠시 후 다시 시도 · 계속되면 관리자에게 문의';
  }
}

/** PIN 변경 통신 실패 문구. 폼의 예외 처리와 함께 쓰는 한 벌. */
export const CHANGE_PIN_NETWORK_MESSAGE = '서버 연결 실패 · PIN은 바뀌지 않음 · 인터넷 연결 확인 후 다시 시도';

/**
 * PIN 변경 폼의 쓰임. temporary : 임시 PIN 으로 들어온 회원의 강제 변경 창.
 * 칸 이름·오류 문구가 이 값 하나로 정해진다 (문자열 비교 대신).
 */
export type PinChangeMode = 'normal' | 'temporary';

/** 기존 PIN 칸의 이름 */
export function oldPinLabel(mode: PinChangeMode): string {
  return mode === 'temporary' ? '임시 PIN' : '기존 PIN';
}

/** PIN 변경 실패 사유를 사용자 문구로 옮긴다. */
export function describeChangePinError(
  result: Exclude<ChangePinResult, { ok: true }>,
  mode: PinChangeMode = 'normal'
): string {
  switch (result.reason) {
    case 'invalid':
      return mode === 'temporary'
        ? '임시 PIN 불일치 · 관리자에게 받은 4자리 확인'
        : '기존 PIN 불일치';
    case 'same':
      return '새 PIN이 기존 PIN과 같음';
    case 'weak':
      return '같은 숫자 반복(1111)·연속 숫자(1234) 같은 쉬운 PIN 사용 불가';
    case 'invalid_format':
      return 'PIN은 4자리 숫자만 가능';
    case 'locked':
      return '로그인 일시 잠김 · 잠시 후 다시 시도';
    case 'unauthenticated':
      return '로그인 만료 · 다시 로그인 필요';
    case 'network':
      return CHANGE_PIN_NETWORK_MESSAGE;
    default:
      return '서버 오류로 저장 실패 · PIN은 바뀌지 않음 · 잠시 후 다시 시도';
  }
}

export interface UseAuthReturn {
  isLoggedIn: ComputedRef<boolean>;
  isAdmin: ComputedRef<boolean>;
  currentMember: Ref<SessionMember | null>;
  login: (memberId: string, pin: string, remember?: boolean) => Promise<LoginResult>;
  logout: (reason?: LogoutReason) => Promise<void>;
  changePin: (oldPin: string, newPin: string) => Promise<ChangePinResult>;
  revalidate: () => Promise<boolean>;
}

export function useAuth(): UseAuthReturn {
  // PIN 대조는 전적으로 서버에서 일어난다. 프런트엔드는 PIN 을 보관하지도,
  // 비교하지도 않고 그저 서버에 넘기고 결과만 받는다.
  //
  // remember 는 이 브라우저가 토큰을 얼마나 들고 있을지만 정한다. 토큰의 실제
  // 수명(30일)과 폐기 권한은 서버에 있다. 기본은 끔 — 공용 기기에서 무심코
  // 로그인한 사람이 로그인된 채로 남지 않도록 명시적으로 켜게 한다.
  const login = async (memberId: string, pin: string, remember = false): Promise<LoginResult> => {
    const { data, failure } = await callRpc('verify_pin', {
      p_member_id: Number(memberId),
      p_pin: pin,
    });

    if (failure) return { ok: false, ...failure };

    const res = data as VerifyPinResponse | null;
    if (!res) return { ok: false, reason: 'error', message: '서버 응답 없음' };

    if (!res.ok) {
      if (res.reason === 'locked') {
        return { ok: false, reason: 'locked', retryAfterSeconds: res.retry_after_seconds ?? 900 };
      }
      return { ok: false, reason: 'invalid', remainingAttempts: res.remaining_attempts ?? null };
    }

    if (!res.token || !res.member) {
      return { ok: false, reason: 'error', message: '세션 발급 실패' };
    }

    const member = toSessionMember(res.member, res.must_change);
    saveSession(
      { token: res.token, expiresAt: res.expires_at ?? '', member, lastActiveAt: new Date().toISOString() },
      remember,
    );
    currentMember.value = member;
    return { ok: true };
  };

  // reason 은 서버 기록에만 쓰인다 ('idle' → 자동 로그아웃). 값을 넘기지 않으면
  // 본인이 누른 로그아웃으로 남는다.
  const logout = async (reason?: LogoutReason): Promise<void> => {
    // 서버 세션을 먼저 지운다. 실패하더라도 로컬은 반드시 정리한다.
    try {
      await supabase.rpc('logout', reason ? { p_reason: reason } : {});
    } catch {
      /* 네트워크 실패 시에도 로컬 로그아웃은 진행 */
    }
    clearSession();
    clearAttendance();
    currentMember.value = null;
  };

  const changePin = async (oldPin: string, newPin: string): Promise<ChangePinResult> => {
    const { data, failure } = await callRpc('change_pin', {
      p_old_pin: oldPin,
      p_new_pin: newPin,
    });

    if (failure) return { ok: false, ...failure };

    const res = data as { ok: boolean; reason?: string } | null;
    if (!res) return { ok: false, reason: 'error', message: '서버 응답 없음' };
    if (res.ok) {
      // 서버가 must_change 를 내렸다. 변경 창이 바로 닫히도록 여기서도 맞춘다.
      if (currentMember.value?.mustChange) {
        const member = { ...currentMember.value, mustChange: false };
        const stored = loadSession();
        if (stored) saveSession({ ...stored, member });
        currentMember.value = member;
      }
      return { ok: true };
    }

    return { ok: false, reason: (res.reason ?? 'invalid') as ChangePinFailure };
  };

  // 저장된 토큰이 서버에서도 아직 유효한지 확인한다. 만료·폐기된 세션으로
  // 로그인된 것처럼 보이는 상태를 막는다.
  const revalidate = async (): Promise<boolean> => {
    if (!loadSession()) {
      currentMember.value = null;
      return false;
    }

    const { data, error } = await supabase.rpc('session_member');
    if (error) return currentMember.value !== null; // 네트워크 오류면 기존 상태 유지

    const res = data as SessionMemberResponse | null;
    if (!res) {
      // 브라우저에는 살아 있는 세션을 서버가 거절했다: 폐기(다른 기기 로그인·PIN 초기화)
      // 또는 서버 쪽 유휴 만료. 로그인 화면이 이유를 보여 주도록 남긴다.
      clearSession();
      setSessionEndReason('revoked');
      currentMember.value = null;
      return false;
    }

    // 서버가 알려준 역할·must_change 가 최종 권위 — 저장된 값이 낡았으면 갱신한다.
    const member = toSessionMember(res);
    const stored = loadSession();
    if (stored) saveSession({ ...stored, member });
    currentMember.value = member;
    return true;
  };

  return {
    isLoggedIn: computed(() => currentMember.value !== null),
    isAdmin: computed(() => currentMember.value?.role === 'admin'),
    currentMember,
    login,
    logout,
    changePin,
    revalidate,
  };
}
