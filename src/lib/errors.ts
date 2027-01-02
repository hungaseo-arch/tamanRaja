/**
 * 실패 객체에서 사람이 읽을 문장만 뽑아낸다.
 *
 * supabase-js 가 돌려주는 오류(PostgrestError)는 Error 인스턴스가 아니라 그냥
 * 객체다. String() 을 씌우면 "[object Object]" 가 되어 사용자에게 그대로
 * 나가므로, message 필드를 가진 객체도 Error 와 똑같이 다룬다.
 */
function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    const { message, error_description, error } = err as Record<string, unknown>;
    for (const cand of [message, error_description, error]) {
      if (typeof cand === 'string' && cand) return cand;
    }
    return '';
  }
  return String(err ?? '');
}

/** PostgrestError·AuthError 의 code·status 필드. 문장보다 먼저 본다. */
function codeOf(err: unknown): { code: string; status: number | null } {
  if (!err || typeof err !== 'object') return { code: '', status: null };
  const { code, status } = err as Record<string, unknown>;
  return {
    code: typeof code === 'string' ? code : '',
    status: typeof status === 'number' ? status : null,
  };
}

/**
 * 권한·세션 만료로 볼 실패인지. 숫자 401·403 은 단어 경계가 있을 때만 본다 —
 * "row 1403", "code 40123" 같은 원문을 권한 오류로 오인하면 불필요한 재로그인을 부른다.
 * 42501 은 Postgres insufficient_privilege, PGRST30x 는 PostgREST JWT 오류.
 */
function isAuthFailure(err: unknown, raw: string): boolean {
  const { code, status } = codeOf(err);
  if (status === 401 || status === 403) return true;
  if (code === '42501' || /^PGRST30\d$/.test(code)) return true;
  return /\bjwt\b|permission denied|not authorized|unauthorized|\b40[13]\b/i.test(raw);
}

/**
 * 서버 RPC 가 직접 내는 한국어 거절 문장(존댓말 완결문) → 앱 문구(개조식 + 다음 행동).
 * 조회 RPC(관리자 조회)뿐 아니라 회원 관리 RPC("관리자만 사용할 수 있습니다")와
 * 인간미 저장 RPC("연도가 올바르지 않습니다")의 문장도 여기서 바꾼다.
 * 서버 문장은 supabase/migrations 의 raise exception 그대로이며, 실제 문장으로 테스트를 고정했다(errors.test.ts).
 * 월간 기록 저장 RPC 문장은 monthly/saveErrors.ts 가 따로 맡는다.
 */
export const READ_ERROR_RULES: { pattern: RegExp; text: string }[] = [
  { pattern: /관리자만 (?:조회|사용)할 수 있습니다/, text: '관리자 전용 · 관리자 계정으로 다시 로그인 후 시도' },
  { pattern: /연도가 올바르지 않습니다/, text: '연도 값 오류 · 새로고침 후 다시 시도' },
];

/** 실패 안내를 읽는 사람. 관리 화면은 관리자 본인이 읽으므로 "관리자에게 문의"가 막다른 길이다. */
export interface DescribeOptions {
  audience?: 'member' | 'admin';
}

/** 서버 오류 꼬리. 회원은 관리자에게 묻고, 관리자는 새로고침으로 앱·세션을 다시 받는다.
 *  앞 마디가 이미 '잠시 후 다시 시도'라 '재시도'를 또 붙이지 않는다. */
function serverErrorTail(opts?: DescribeOptions): string {
  return opts?.audience === 'admin' ? '계속되면 화면 새로고침' : '계속되면 관리자에게 문의';
}

/**
 * 사용자에게 보여줄 실패 사유 한 줄.
 *
 * 브라우저가 주는 연결 실패 문구는 "Failed to fetch" 한 줄뿐이라 그대로 띄우면
 * 기다려야 할지 다시 눌러야 할지 알 수가 없다. 연결 문제로 보이면 우리말
 * 안내로 바꾸고, 그 외에는 서버가 준 메시지를 감추지 않고 그대로 전한다.
 */
export function describeError(err: unknown, fallback = '오류 발생', opts?: DescribeOptions): string {
  const raw = messageOf(err);
  if (/failed to fetch|load failed|networkerror|network request failed/i.test(raw)) {
    return '서버 연결 실패 · 네트워크 상태 확인 후 다시 시도';
  }
  if (/timeout|timed out|statement_timeout/i.test(raw)) {
    return `${fallback} · 서버 응답 지연 · 잠시 후 다시 시도`;
  }
  // 서버 거절 문장(존댓말 완결문)은 앱 문구 규칙(개조식 + 다음 행동)으로 바꾼다.
  // 권한 판정보다 먼저 본다. "관리자만 …" 문장은 errcode 42501 로 오므로 순서가 바뀌면
  // 더 구체적인 "관리자 전용" 안내를 잃는다.
  for (const rule of READ_ERROR_RULES) {
    if (rule.pattern.test(raw)) return rule.text;
  }
  if (isAuthFailure(err, raw)) {
    return `${fallback} · 접근 권한 없음 · 다시 로그인 후 시도`;
  }
  // 그 밖의 한국어 서버 안내는 원문 그대로 둔다. 저장 거절 사유는 부르는 쪽
  // (monthly/saveErrors.ts)이 이 원문을 규칙으로 다시 바꾸므로 여기서 손대면 안 된다.
  // 영문 DB·라이브러리 원문은 회원이 할 수 있는 일을 알려 주지 못하므로 내지 않는다.
  if (raw && /[가-힣]/.test(raw)) return raw;
  return raw ? `${fallback} · 서버 오류 · 잠시 후 다시 시도 · ${serverErrorTail(opts)}` : fallback;
}

/**
 * 제목이 이미 "○○ 불러오기 실패"라고 말하는 자리(AsyncState·순위 카드)에 붙일 원인 줄.
 * describeError 결과 앞의 fallback 접두("○○ 불러오기 실패 · ", "○○ 못했음 · ")를 떼고 원인·조치만 남긴다. 원인이 따로
 * 없으면(접두만 있던 경우) 할 일만 알린다.
 */
export function errorCause(text: string): string {
  const head = text.split(' · ')[0] ?? '';
  const rest = /(불러오기 실패|못했음)$/.test(head.trim()) ? text.slice(head.length).replace(/^\s*·\s*/, '') : text;
  return rest.trim() || '잠시 후 다시 시도';
}

/**
 * 제목(subject, 예: "회원 추가 실패")을 따로 보이는 자리의 원인·조치 줄.
 * describeError 결과에서 subject 접두를 떼고, 원인이 없으면 할 일만 알린다.
 * subject 는 명사형 주어만 넘긴다. "네트워크 상태 확인 후 다시 시도" 같은 행동 문구를
 * 넘기면 원인 분기(권한·시간 초과)와 겹쳐 안내가 둘로 갈린다.
 */
export function describeFailure(err: unknown, subject: string, opts?: DescribeOptions): string {
  const text = describeError(err, subject, opts);
  const prefix = `${subject} · `;
  const rest = text.startsWith(prefix) ? text.slice(prefix.length) : text === subject ? '' : text;
  return rest.trim() || '잠시 후 다시 시도';
}
