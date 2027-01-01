// 세션 토큰 저장소.
//
// 토큰은 서버(verify_pin RPC)가 발급한 불투명 문자열이다. 프런트엔드는 토큰을
// 해석하지 않고 그대로 보관했다가 요청 헤더에 실어 보내기만 한다. 권한 판정과
// 만료 판정의 최종 권한은 전적으로 서버(RLS)에 있으며, 여기 저장된 expiresAt 은
// 만료가 뻔한 토큰을 미리 버리기 위한 UI 편의값일 뿐이다.
//
// 저장 위치는 두 곳이다.
//  - localStorage:   "이 기기에서 로그인 유지" 를 고른 경우. 브라우저를 닫아도 남는다.
//  - sessionStorage: 기본값. 탭을 닫으면 사라진다 (공용 기기 대비).
// 서버 토큰 자체는 어느 쪽이든 30일짜리다 — 여기서 정하는 건 이 브라우저가
// 얼마나 오래 들고 있느냐뿐이다.
//
// 그 30일과 별개로 "마지막 조작 이후 일정 시간" 이라는 유휴 한도가 있다(lastActiveAt).
// 회원은 3시간, 관리자는 30분이다 — 관리자는 결과 수정·PIN 초기화 권한이 있어
// 짧게 둔다. 로그인 유지를 켰든 껐든 똑같이 걸린다 — 켜 두고 자리를 뜬 기기가
// 그대로 열려 있지 않게 하려는 것이므로 예외를 두면 의미가 없다. 서버도 같은
// 규칙을 갱신 스로틀(5분)만큼 넉넉한 값으로 갖고 있다 (app.idle_timeout_for()).
//
// 이 모듈은 supabase 클라이언트를 import 하지 않는다. supabase.ts 가 요청마다
// getSessionToken() 을 호출하므로 순환 참조가 되기 때문이다. 서버에 활동을
// 알리는 일(touch_session RPC)은 useIdleLogout 이 맡는다.

/** 앱이 브라우저에 남기는 키는 전부 이 접두사를 쓴다. 로그아웃 때 한 번에 지운다. */
export const STORAGE_PREFIX = 'taman:';

const SESSION_KEY = `${STORAGE_PREFIX}session`;

/** 마지막 조작 이후 이만큼 지나면 세션을 버린다. 사용자에게 약속한 값. */
export const IDLE_TIMEOUT_MEMBER_MS = 3 * 60 * 60 * 1000;
export const IDLE_TIMEOUT_ADMIN_MS = 30 * 60 * 1000;

// lastActiveAt 을 storage 에 적는 간격. 조작마다 적으면 다른 탭의 storage
// 이벤트까지 그만큼 깨운다. 캐시는 매번 갱신되므로 이 탭의 판정은 정확하고,
// 새로고침 직후에만 최대 이만큼 손해를 본다.
const ACTIVITY_WRITE_INTERVAL_MS = 60 * 1000;

// 접두사 규칙 이전에 쓰던 키. 남겨 두면 로그아웃해도 지워지지 않아 다음
// 사용자에게 보인다. 지우기만 하고 새로 쓰지는 않는다.
const LEGACY_KEYS = ['golf_auth_member', 'golf_future_attendance'];

export type MemberRole = 'admin' | 'member';

/** 역할별 유휴 한도(ms). 서버 app.idle_timeout_for() 와 같이 바꾼다. */
export function idleTimeoutMs(role?: MemberRole): number {
  return role === 'admin' ? IDLE_TIMEOUT_ADMIN_MS : IDLE_TIMEOUT_MEMBER_MS;
}

/** 안내 문구용 표기. "3시간" / "30분". */
export function idleTimeoutLabel(role?: MemberRole): string {
  const min = Math.round(idleTimeoutMs(role) / 60000);
  return min % 60 === 0 ? `${min / 60}시간` : `${min}분`;
}

export interface SessionMember {
  id: string;
  name: string;
  role: MemberRole;
  /** 관리자가 정한 임시 PIN 상태. true 면 PIN 을 바꾸기 전까지 변경 창이 닫히지 않는다. */
  mustChange?: boolean;
}

export interface StoredSession {
  token: string;
  expiresAt: string;
  member: SessionMember;
  /** 마지막 조작 시각(ISO). 유휴 자동 로그아웃의 기준. */
  lastActiveAt?: string;
}

// ── 로그아웃 사유 ─────────────────────────────────────────────────────────────
// 앱을 다시 열었을 때 말없이 로그인 화면만 보이면 회원은 왜 풀렸는지 모른다.
// 세션을 버린 이유를 이 탭의 sessionStorage 에 한 번만 남기고, 로그인 화면이
// 읽으면서 지운다. 유휴 시간이 역할마다 달라(회원 3시간·관리자 30분) 역할도
// 함께 남긴다. clearSession 은 이 키를 지우지 않는다 — 로그아웃과 사유 기록의
// 순서에 상관없이 안내가 남도록.
export type SessionEndReason = 'idle' | 'expired' | 'revoked';
export interface SessionEnd {
  reason: SessionEndReason;
  role?: MemberRole;
}
const END_REASON_KEY = `${STORAGE_PREFIX}end-reason`;

export function setSessionEndReason(reason: SessionEndReason, role?: MemberRole): void {
  try {
    sessionStorage.setItem(END_REASON_KEY, JSON.stringify({ reason, role }));
  } catch {
    /* 저장소 접근이 막힌 브라우저에서는 안내만 생략 */
  }
}

/** 마지막으로 세션이 끝난 이유. 읽으면 지운다. */
export function consumeSessionEndReason(): SessionEnd | null {
  try {
    const raw = sessionStorage.getItem(END_REASON_KEY);
    sessionStorage.removeItem(END_REASON_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SessionEnd>;
    if (v.reason !== 'idle' && v.reason !== 'expired' && v.reason !== 'revoked') return null;
    return { reason: v.reason, role: v.role };
  } catch {
    return null;
  }
}

/** 로그인 화면에 보일 문구. 역할을 모르면 회원 기준(3시간)으로 적는다. */
export function describeSessionEnd(reason: SessionEndReason, role?: MemberRole): string {
  switch (reason) {
    case 'idle':
      return `${idleTimeoutLabel(role)} 동안 사용이 없어 로그아웃됨 · 다시 로그인 필요`;
    case 'expired':
      return '로그인 유지 기간(30일) 만료 · 다시 로그인 필요';
    case 'revoked':
      return '서버에서 로그인 해제됨 (다른 기기에서 PIN 변경·관리자 PIN 초기화·장기 미사용) · 다시 로그인 필요';
  }
}

// 저장된 세션이 왜 못 쓰게 됐는지. 쓸 수 있거나 깨진 값이면 null.
function staleReason(raw: string | null): SessionEnd | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token) return null;
    const role = parsed.member?.role;
    if (parsed.expiresAt && new Date(parsed.expiresAt) <= new Date()) return { reason: 'expired', role };
    if (Date.now() >= idleDeadline(parsed)) return { reason: 'idle', role };
  } catch {
    /* 깨진 값은 사유 없이 버린다 */
  }
  return null;
}

// 요청 헤더에 실을 토큰을 동기적으로 얻기 위한 캐시.
// storage 접근은 느리고, supabase 의 fetch 래퍼는 매 요청마다 호출된다.
let cached: StoredSession | null | undefined;
let lastWriteAt = 0;

/**
 * 이 세션이 유휴로 버려지는 시각(ms). lastActiveAt 이 없는 세션은 이 기능
 * 이전에 저장된 것이라 마지막 조작을 알 수 없다 — 한 번은 살려 두고 첫
 * 조작에서 값을 채운다 (서버 쪽 유휴 판정이 뒷단속을 한다).
 */
function idleDeadline(session: StoredSession): number {
  if (!session.lastActiveAt) return Infinity;
  const at = new Date(session.lastActiveAt).getTime();
  return Number.isNaN(at) ? Infinity : at + idleTimeoutMs(session.member?.role);
}

function parse(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token || !parsed?.member?.id) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt) <= new Date()) return null;
    if (Date.now() >= idleDeadline(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// 기기에 남겨 둔 세션이 먼저다. 둘 다 있을 일은 없지만(저장할 때 반대쪽을
// 지운다) 만약 남아 있다면 오래가는 쪽을 따른다.
function stores(): Storage[] {
  return [localStorage, sessionStorage];
}

function read(): StoredSession | null {
  for (const store of stores()) {
    const raw = store.getItem(SESSION_KEY);
    const session = parse(raw);
    if (session) return session;
    // 만료됐거나 깨진 값은 그 자리에서 버리고, 이유가 있으면 로그인 화면에 넘긴다.
    if (raw !== null) {
      store.removeItem(SESSION_KEY);
      const end = staleReason(raw);
      if (end) setSessionEndReason(end.reason, end.role);
    }
  }
  return null;
}

export function loadSession(): StoredSession | null {
  if (cached === undefined) cached = read();
  // 캐시에 담긴 뒤로 유휴 시간이 지났을 수 있다. 이 값이 곧 요청 헤더에
  // 실리는 토큰이므로, 타이머와 별개로 여기서도 한 번 본다 — 절전에서
  // 깨어난 직후처럼 타이머가 늦게 도는 상황에서도 끝난 세션을 안 보낸다.
  if (cached && Date.now() >= idleDeadline(cached)) {
    const role = cached.member?.role;
    clearSession();
    setSessionEndReason('idle', role);
    return null;
  }
  return cached;
}

/**
 * @param remember true 면 브라우저를 닫아도 유지한다. 넘기지 않으면 지금 저장된
 *   위치를 그대로 따른다 — 세션 갱신(revalidate)이 사용자의 선택을 뒤집지 않도록.
 */
export function saveSession(session: StoredSession, remember?: boolean): void {
  const persist = remember ?? localStorage.getItem(SESSION_KEY) !== null;
  const target = persist ? localStorage : sessionStorage;
  const other = persist ? sessionStorage : localStorage;

  const next: StoredSession = { ...session, lastActiveAt: session.lastActiveAt ?? new Date().toISOString() };
  cached = next;
  lastWriteAt = Date.now();
  other.removeItem(SESSION_KEY);
  target.setItem(SESSION_KEY, JSON.stringify(next));
}

/** 로그아웃. 세션뿐 아니라 앱이 남긴 값을 전부 지운다. */
export function clearSession(): void {
  cached = null;
  for (const store of stores()) {
    // 순회 중 지우면 인덱스가 밀린다. 키를 먼저 모은 뒤 지운다.
    const keys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key === END_REASON_KEY) continue;
      if (key && (key.startsWith(STORAGE_PREFIX) || LEGACY_KEYS.includes(key))) keys.push(key);
    }
    keys.forEach((key) => store.removeItem(key));
  }
}

/** supabase.ts 의 fetch 래퍼가 매 요청마다 호출한다. */
export function getSessionToken(): string | null {
  return loadSession()?.token ?? null;
}

/** 다른 탭에서 로그인/로그아웃한 경우 캐시를 버린다. */
export function invalidateSessionCache(): void {
  cached = undefined;
}

/** 유휴 만료까지 남은 시간(ms). 세션이 없거나 이미 지났으면 0. */
export function idleRemainingMs(): number {
  const session = loadSession();
  if (!session) return 0;
  const deadline = idleDeadline(session);
  if (deadline === Infinity) return idleTimeoutMs(session.member.role);
  return Math.max(0, deadline - Date.now());
}

/**
 * 사용자가 무언가 조작했다고 알린다. 유휴 시계를 처음으로 되돌린다.
 * 서버(last_seen_at)에 알리는 것은 별개다 — useIdleLogout 이 더 긴 간격으로
 * 묶어 보낸다.
 */
export function touchSession(): void {
  const session = loadSession();
  if (!session) return;

  const now = Date.now();
  cached = { ...session, lastActiveAt: new Date(now).toISOString() };
  if (now - lastWriteAt < ACTIVITY_WRITE_INTERVAL_MS) return;
  saveSession(cached);
}
